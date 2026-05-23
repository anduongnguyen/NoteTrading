#!/usr/bin/env node
/**
 * UserPromptSubmit hook — cảnh báo khi context gần đầy.
 *
 * Ngưỡng (so với cửa sổ 1M token):
 *   - 75% (≥ 750K)   → warning vàng
 *   - 85% (≥ 850K)   → critical đỏ, yêu cầu checkpoint trước
 *   - dưới 75%       → exit silent (không inject gì)
 *
 * Cách đo:
 *   - Đọc transcript JSONL từ event.transcript_path (Claude Code cấp qua stdin).
 *   - Lấy `usage.input_tokens` ở message gần nhất (đã có sẵn từ API).
 *   - Fallback: ước lượng chars/4 nếu transcript không có usage.
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = process.cwd();
const LOGS_DIR = path.join(ROOT, '.claude', 'logs');
const ERROR_LOG = path.join(LOGS_DIR, 'hooks-error.log');

const CONTEXT_LIMIT = 1_000_000;
const WARN_THRESHOLD = 0.75;
const CRITICAL_THRESHOLD = 0.85;

function logError(err) {
  try {
    fs.mkdirSync(LOGS_DIR, { recursive: true });
    fs.appendFileSync(
      ERROR_LOG,
      `${new Date().toISOString()} user-prompt-check.js: ${err.stack || err.message || String(err)}\n`,
    );
  } catch {}
}

function readStdin() {
  return new Promise((resolve) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => (data += chunk));
    process.stdin.on('end', () => resolve(data));
    process.stdin.on('error', () => resolve(''));
  });
}

/**
 * Ước lượng số token đang chiếm trong context window. Trả về null nếu không đo được.
 */
function estimateContextTokens(transcriptPath) {
  try {
    if (!transcriptPath || !fs.existsSync(transcriptPath)) return null;
    const raw = fs.readFileSync(transcriptPath, 'utf8');
    const lines = raw.split('\n').filter((l) => l.trim().length > 0);

    // Quét ngược tìm message gần nhất có usage.
    for (let i = lines.length - 1; i >= 0; i--) {
      try {
        const entry = JSON.parse(lines[i]);
        const usage = entry && entry.message && entry.message.usage;
        if (usage && typeof usage.input_tokens === 'number') {
          // Tổng = input + cache_read + cache_creation = kích thước thật của request.
          return (
            (usage.input_tokens || 0) +
            (usage.cache_read_input_tokens || 0) +
            (usage.cache_creation_input_tokens || 0)
          );
        }
      } catch {
        // skip dòng JSON lỗi
      }
    }

    // Fallback: ước lượng thô từ kích thước file
    return Math.ceil(raw.length / 4);
  } catch (err) {
    logError(err);
    return null;
  }
}

async function main() {
  const stdinData = await readStdin();
  let event = {};
  try {
    event = stdinData ? JSON.parse(stdinData) : {};
  } catch {}

  const tokens = estimateContextTokens(event.transcript_path);
  if (tokens === null) {
    process.exit(0);
  }

  const ratio = tokens / CONTEXT_LIMIT;
  if (ratio < WARN_THRESHOLD) {
    process.exit(0);
  }

  const pct = Math.round(ratio * 100);
  const kTokens = Math.round(tokens / 1000);
  const message =
    ratio >= CRITICAL_THRESHOLD
      ? `🚨 CONTEXT CRITICAL: ${pct}% (${kTokens}K/1M tokens). PHẢI checkpoint NGAY trước khi làm task mới.`
      : `⚠️ CONTEXT WARNING: Đang dùng ${pct}% (${kTokens}K/1M tokens). Đề xuất chạy skill context-checkpoint sau task này.`;

  const output = {
    hookSpecificOutput: {
      hookEventName: 'UserPromptSubmit',
      additionalContext: message,
    },
  };

  process.stdout.write(JSON.stringify(output));
  process.exit(0);
}

main().catch((err) => {
  logError(err);
  process.exit(0);
});
