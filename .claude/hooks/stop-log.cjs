#!/usr/bin/env node
/**
 * Stop hook — chạy sau mỗi turn của Claude (async để không chặn UI).
 *
 * Append 1 dòng JSONL vào .claude/logs/usage-{YYYY-MM-DD}.jsonl:
 *   { timestamp, estimated_tokens, percentage_used }
 *
 * Dùng để theo dõi xu hướng token usage qua phiên — phân tích sau này
 * (vd: `cat usage-*.jsonl | jq` để xem chart).
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = process.cwd();
const LOGS_DIR = path.join(ROOT, '.claude', 'logs');
const ERROR_LOG = path.join(LOGS_DIR, 'hooks-error.log');
const CONTEXT_LIMIT = 1_000_000;

function logError(err) {
  try {
    fs.mkdirSync(LOGS_DIR, { recursive: true });
    fs.appendFileSync(
      ERROR_LOG,
      `${new Date().toISOString()} stop-log.js: ${err.stack || err.message || String(err)}\n`,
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

function dateSlug() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function estimateContextTokens(transcriptPath) {
  try {
    if (!transcriptPath || !fs.existsSync(transcriptPath)) return null;
    const raw = fs.readFileSync(transcriptPath, 'utf8');
    const lines = raw.split('\n').filter((l) => l.trim().length > 0);
    for (let i = lines.length - 1; i >= 0; i--) {
      try {
        const entry = JSON.parse(lines[i]);
        const usage = entry && entry.message && entry.message.usage;
        if (usage && typeof usage.input_tokens === 'number') {
          return (
            (usage.input_tokens || 0) +
            (usage.cache_read_input_tokens || 0) +
            (usage.cache_creation_input_tokens || 0)
          );
        }
      } catch {}
    }
    return Math.ceil(raw.length / 4);
  } catch (err) {
    logError(err);
    return null;
  }
}

async function main() {
  fs.mkdirSync(LOGS_DIR, { recursive: true });

  const stdinData = await readStdin();
  let event = {};
  try {
    event = stdinData ? JSON.parse(stdinData) : {};
  } catch {}

  const tokens = estimateContextTokens(event.transcript_path);
  if (tokens === null) {
    process.exit(0);
  }

  const entry = {
    timestamp: new Date().toISOString(),
    estimated_tokens: tokens,
    percentage_used: Math.round((tokens / CONTEXT_LIMIT) * 100),
  };

  const logFile = path.join(LOGS_DIR, `usage-${dateSlug()}.jsonl`);
  try {
    fs.appendFileSync(logFile, JSON.stringify(entry) + '\n');
  } catch (err) {
    logError(err);
  }

  process.exit(0);
}

main().catch((err) => {
  logError(err);
  process.exit(0);
});
