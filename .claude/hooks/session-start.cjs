#!/usr/bin/env node
/**
 * SessionStart hook — chạy 1 lần khi Claude Code mở session.
 *
 * Inject vào context của session:
 *   1. Checkpoint mới nhất trong .claude/memory/checkpoint-*.md (nếu có)
 *   2. 3 quyết định gần nhất trong .claude/memory/decisions.md
 *
 * Output JSON shape: { hookSpecificOutput: { hookEventName, additionalContext } }
 * Nếu không có data → exit silent, không block session.
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = process.cwd();
const MEMORY_DIR = path.join(ROOT, '.claude', 'memory');
const LOGS_DIR = path.join(ROOT, '.claude', 'logs');
const ERROR_LOG = path.join(LOGS_DIR, 'hooks-error.log');

function logError(err) {
  try {
    fs.mkdirSync(LOGS_DIR, { recursive: true });
    const line = `${new Date().toISOString()} session-start.js: ${err.stack || err.message || String(err)}\n`;
    fs.appendFileSync(ERROR_LOG, line);
  } catch {
    // swallow — không bao giờ để hook làm crash session
  }
}

/** Lấy nội dung checkpoint file mới nhất theo tên (YYYY-MM-DD). */
function readLatestCheckpoint() {
  try {
    if (!fs.existsSync(MEMORY_DIR)) return '';
    const files = fs
      .readdirSync(MEMORY_DIR)
      .filter((f) => /^checkpoint-\d{4}-\d{2}-\d{2}\.md$/.test(f))
      .sort()
      .reverse();
    if (files.length === 0) return '';
    return fs.readFileSync(path.join(MEMORY_DIR, files[0]), 'utf8').trim();
  } catch (err) {
    logError(err);
    return '';
  }
}

/** Đọc decisions.md, trả về 3 entry gần nhất (chuỗi markdown). */
function readRecentDecisions() {
  try {
    const decisionsPath = path.join(MEMORY_DIR, 'decisions.md');
    if (!fs.existsSync(decisionsPath)) return '';
    const content = fs.readFileSync(decisionsPath, 'utf8');
    // Tách theo "## " (multiline), giữ các section bắt đầu bằng ngày YYYY-MM-DD.
    const sections = content.split(/^## /m).filter((s) => /^\d{4}-\d{2}-\d{2}/.test(s));
    if (sections.length === 0) return '';
    const lastThree = sections.slice(-3).reverse(); // mới nhất trước
    return lastThree.map((s) => `## ${s.trim()}`).join('\n\n---\n\n');
  } catch (err) {
    logError(err);
    return '';
  }
}

function main() {
  const checkpoint = readLatestCheckpoint();
  const decisions = readRecentDecisions();

  const parts = [];
  if (checkpoint) parts.push(`## Phase hiện tại\n\n${checkpoint}`);
  if (decisions) parts.push(`## Quyết định gần đây\n\n${decisions}`);

  if (parts.length === 0) {
    // Không có gì để inject — exit silent.
    process.exit(0);
  }

  const output = {
    hookSpecificOutput: {
      hookEventName: 'SessionStart',
      additionalContext: parts.join('\n\n'),
    },
  };

  process.stdout.write(JSON.stringify(output));
  process.exit(0);
}

try {
  main();
} catch (err) {
  logError(err);
  process.exit(0);
}
