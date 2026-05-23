#!/usr/bin/env node
/**
 * PreCompact hook — chạy trước khi context bị compact (manual /compact hoặc auto).
 *
 * Việc luôn làm:
 *   1. Backup transcript JSON sang .claude/logs/transcript-{YYYY-MM-DD-HHmm}.json
 *   2. Tạo checkpoint markdown trong .claude/memory/checkpoint-{YYYY-MM-DD}.md
 *      (file template — Claude sẽ điền sau khi resume session)
 *   3. Báo cho user qua stderr
 *
 * Việc opt-in (chỉ chạy khi env NOTETRADING_AUTO_COMMIT_ON_COMPACT=1):
 *   - Auto `git add . && git commit -m "checkpoint: auto-commit before compact"`
 *
 * Mặc định KHÔNG auto-commit — user phải set env var thì mới enable, để tránh
 * commit không có review. Khi tắt, user nhận thông báo "có file dirty, nhớ commit".
 */
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');

const ROOT = process.cwd();
const LOGS_DIR = path.join(ROOT, '.claude', 'logs');
const MEMORY_DIR = path.join(ROOT, '.claude', 'memory');
const ERROR_LOG = path.join(LOGS_DIR, 'hooks-error.log');

const AUTO_COMMIT_ENABLED = process.env.NOTETRADING_AUTO_COMMIT_ON_COMPACT === '1';

function pad(n) {
  return String(n).padStart(2, '0');
}

function timestampSlug() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
}

function dateSlug() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function logError(err) {
  try {
    fs.mkdirSync(LOGS_DIR, { recursive: true });
    fs.appendFileSync(
      ERROR_LOG,
      `${new Date().toISOString()} pre-compact.js: ${err.stack || err.message || String(err)}\n`,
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

function safeExec(cmd, captureStdout = false) {
  try {
    return execSync(cmd, {
      encoding: 'utf8',
      stdio: captureStdout ? ['ignore', 'pipe', 'ignore'] : 'ignore',
    });
  } catch (err) {
    logError(err);
    return null;
  }
}

async function main() {
  fs.mkdirSync(LOGS_DIR, { recursive: true });
  fs.mkdirSync(MEMORY_DIR, { recursive: true });

  const stdinData = await readStdin();
  let event = {};
  try {
    event = stdinData ? JSON.parse(stdinData) : {};
  } catch {}

  // 1. Backup transcript
  if (event.transcript_path && fs.existsSync(event.transcript_path)) {
    const backupPath = path.join(LOGS_DIR, `transcript-${timestampSlug()}.json`);
    try {
      fs.copyFileSync(event.transcript_path, backupPath);
    } catch (err) {
      logError(err);
    }
  }

  // 2. Tạo checkpoint markdown (template)
  const gitStatus = safeExec('git status --short', true) || '(không lấy được git status)';
  const checkpointPath = path.join(MEMORY_DIR, `checkpoint-${dateSlug()}.md`);
  const checkpoint = `# Checkpoint ${dateSlug()}

**Giờ compact:** ${new Date().toLocaleString('vi-VN')}

## Files vừa thay đổi

\`\`\`
${gitStatus.trim() || '(không có thay đổi)'}
\`\`\`

## Phase đang làm

<!-- Claude điền sau: phase nào, file nào cần lưu ý, blocker gì -->

## TODO tiếp theo

<!-- Claude điền sau: việc cần làm tiếp khi mở session sau -->
`;

  try {
    fs.writeFileSync(checkpointPath, checkpoint);
  } catch (err) {
    logError(err);
  }

  // 3. Auto git commit — CHỈ khi user explicit opt-in qua env var.
  const dirty = safeExec('git status --porcelain', true);
  if (dirty && dirty.trim()) {
    if (AUTO_COMMIT_ENABLED) {
      safeExec('git add .');
      safeExec('git commit -m "checkpoint: auto-commit before compact"');
      process.stderr.write('✅ Checkpoint saved + auto-committed, ready to compact\n');
    } else {
      process.stderr.write(
        '✅ Checkpoint saved, ready to compact.\n' +
          '   ⚠️ Working tree còn dirty — nhớ git commit thủ công.\n' +
          '   (Để bật auto-commit: set NOTETRADING_AUTO_COMMIT_ON_COMPACT=1)\n',
      );
    }
  } else {
    process.stderr.write('✅ Checkpoint saved, ready to compact\n');
  }

  process.exit(0);
}

main().catch((err) => {
  logError(err);
  process.exit(0);
});
