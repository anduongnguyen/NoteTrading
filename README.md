# NoteTrading

> Nhật ký giao dịch có kỷ luật — bắt bạn trả lời 5 câu hỏi trước khi vào lệnh, học theo phong cách cá nhân qua AI.

## Tính năng

- ✅ Quy trình 5 bước trước khi vào lệnh (phong cách → xu hướng ngày → đa khung TG → quyết định → SL/TP)
- ✅ Upload ảnh chart TradingView, ghi lý do vào lệnh
- ✅ Quản lý vốn: nạp/rút, đường cong vốn tách biệt lãi/lỗ giao dịch
- ✅ Thống kê: win rate, R:R, theo phong cách
- 🚧 AI phân tích pattern cá nhân, học phong cách user
- 🚧 Mobile (iOS/Android) qua Tauri Mobile

## Stack

- Tauri 2.0 + React + TypeScript + Vite
- SQLite (local-first, không cần internet)
- Tailwind CSS + shadcn/ui
- Claude AI (user tự nhập API key)

## Bắt đầu phát triển

### Yêu cầu

- Node.js ≥ 20
- Rust ≥ 1.75 (cài qua [rustup](https://rustup.rs))
- Windows: Build Tools, WebView2
- macOS: Xcode CLI tools
- Linux: `libwebkit2gtk-4.1-dev`, `libssl-dev`, các dep khác (xem [Tauri prereq](https://tauri.app/start/prerequisites))

### Cài đặt

```bash
git clone <repo>
cd NoteTrading
npm install
npm run tauri dev
```

### Build production

```bash
npm run tauri build
# Output: src-tauri/target/release/bundle/
```

## Cấu trúc dự án

```
NoteTrading/
├── CLAUDE.md              ← Bộ não dự án (đọc trước khi code)
├── .claude/               ← Cấu hình Claude Code
│   ├── settings.json
│   ├── rules/             ← Quy tắc theo chủ đề
│   ├── skills/            ← Workflow tự động
│   ├── agents/            ← Sub-agents chuyên dụng
│   └── memory/            ← Lịch sử quyết định
├── src/                   ← React frontend
└── src-tauri/             ← Rust backend + Tauri config
```

## Dùng với Claude Code

```bash
# Cài Claude Code (nếu chưa có)
npm install -g @anthropic-ai/claude-code

# Mở project
cd NoteTrading
claude
```

Claude Code sẽ tự đọc `CLAUDE.md` + các file trong `.claude/` để hiểu context dự án.

Các lệnh hữu ích trong Claude Code:
- `/agents` — list sub-agents có sẵn (ui-builder, db-architect, ai-analyst, code-reviewer)
- `/skills` — list workflows (new-screen, new-trade-feature, weekly-review)
- `/memory` — xem context Claude đang load

## License

MIT
