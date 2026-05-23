# NoteTrading — Bộ não dự án

> Ứng dụng nhật ký giao dịch có kỷ luật, giúp trader ghi lại quá trình ra quyết định trước khi vào lệnh, review lại sau, và dùng AI để học theo phong cách cá nhân.

## Tóm tắt dự án

**Tên:** NoteTrading
**Loại:** Desktop app (Windows trước → iOS/Android sau)
**Mục tiêu:** Bắt trader trả lời 5 câu hỏi kỷ luật trước khi vào lệnh, lưu ảnh chart + lý do, thống kê hiệu suất, AI phân tích pattern cá nhân.

## Stack công nghệ

- **Framework:** Tauri 2.0 (Rust backend + web frontend) — nhẹ, cross-platform sẵn sàng cho mobile
- **Frontend:** React 18 + TypeScript + Vite
- **UI:** Tailwind CSS + shadcn/ui
- **State:** Zustand (đơn giản, không cồng kềnh)
- **Database:** SQLite qua `tauri-plugin-sql` (local-first, offline)
- **Charts:** Recharts
- **AI:** Anthropic Claude API (Sonnet 4.6 cho phân tích, Haiku 4.5 cho task nhanh)
- **Build:** Tauri CLI → `.exe` cho Windows, sau này `tauri-mobile` cho iOS/Android

## Cấu trúc dự án

```
NoteTrading/
├── src/                    # React frontend
│   ├── screens/            # Onboarding, Home, Steps 1-5, History, Stats, Capital
│   ├── components/         # UI tái sử dụng
│   ├── stores/             # Zustand stores
│   ├── lib/                # Helpers (calc, db, ai)
│   └── types/              # TypeScript types
├── src-tauri/              # Rust backend
│   ├── src/                # Commands, DB migrations
│   └── tauri.conf.cjson     # Cấu hình app
├── .claude/                # Bộ não Claude Code
└── CLAUDE.md               # File này
```

## Quy tắc cốt lõi (luôn áp dụng)

1. **Tiếng Việt cho UI, tiếng Anh cho code** — comment và biến tiếng Anh, label/text hiển thị tiếng Việt
2. **Local-first** — mọi dữ liệu lưu SQLite local, không cần internet để dùng app cơ bản
3. **Privacy-first** — API key Claude do user tự nhập, lưu trong Tauri secure store, KHÔNG gửi lên server
4. **Type-safe** — TypeScript strict mode, không dùng `any` trừ khi có comment giải thích
5. **Mobile-ready từ đầu** — mọi UI phải responsive, dùng touch-friendly targets (≥44px)
6. **Test trước khi commit** — chạy `npm run lint` và `npm run typecheck`

## Tính năng chính (theo độ ưu tiên)

### MVP (tuần 1-3)
- [ ] Onboarding nhập vốn ban đầu
- [ ] Quy trình 5 bước vào lệnh (phong cách → xu hướng ngày → đa khung TG → quyết định → SL/TP)
- [ ] Upload ảnh chart TradingView (drag/drop, paste, file picker)
- [ ] Quản lý vốn: nạp/rút với lịch sử
- [ ] Lịch sử lệnh với filter
- [ ] Thống kê: đường cong vốn, win/loss, R:R, win rate theo phong cách

### V2 (tuần 4-6) — AI integration
- [ ] Tích hợp Claude API (user nhập API key)
- [ ] Phân tích pattern: "Bạn thắng nhiều nhất khi... bạn thua nhiều khi..."
- [ ] Gợi ý cải thiện dựa trên lịch sử 30 ngày
- [ ] AI review lệnh: phân tích ảnh chart + lý do user ghi, đánh giá chất lượng setup
- [ ] Học phong cách cá nhân: AI nhận diện setup user hay vào và cảnh báo khi vi phạm

### V3 (tháng 2-3) — Mobile + nâng cao
- [ ] Build iOS/Android qua Tauri Mobile
- [ ] Đồng bộ qua iCloud/Google Drive (tùy chọn)
- [ ] Cảnh báo overtrade, drawdown
- [ ] Tag cảm xúc lúc vào lệnh
- [ ] Backtest tay với playback ảnh chart

## Tham chiếu chi tiết

Mỗi chủ đề có file rule riêng trong `.claude/rules/`:

- **UI/Design:** `.claude/rules/ui-design.md`
- **Database schema:** `.claude/rules/database.md`
- **AI integration:** `.claude/rules/ai-integration.md`
- **Trading logic:** `.claude/rules/trading-logic.md`
- **Tauri & build:** `.claude/rules/tauri-build.md`
- **Testing:** `.claude/rules/testing.md`

## Workflow Claude Code

Khi user yêu cầu tính năng mới:

1. Đọc rule liên quan trong `.claude/rules/`
2. Check schema DB hiện tại trước khi sửa
3. Implement → typecheck → lint → test
4. Cập nhật `.claude/memory/decisions.md` nếu có quyết định kiến trúc quan trọng
5. Đề xuất commit message theo format: `feat: ...`, `fix: ...`, `refactor: ...`

## Sub-agents có sẵn

- `ui-builder` — chuyên build React component theo design system
- `db-architect` — chuyên schema, migration, query optimization
- `ai-analyst` — chuyên prompt engineering cho phân tích trading
- `code-reviewer` — review PR trước khi merge

## Context Management

Dự án dài → cần kỷ luật giữ context Claude Code gọn và có checkpoint định kỳ.

### Hooks tự động

Dự án dùng 4 hooks trong `.claude/hooks/`:

- `session-start.cjs` — load checkpoint mới nhất + 3 quyết định gần nhất khi mở session.
- `user-prompt-check.cjs` — cảnh báo khi context ≥ 75% (vàng) / ≥ 85% (đỏ, yêu cầu checkpoint ngay).
- `pre-compact.cjs` — backup transcript JSON sang `.claude/logs/`, sinh checkpoint markdown template trong `.claude/memory/`. Auto git-commit là **opt-in**: set env `NOTETRADING_AUTO_COMMIT_ON_COMPACT=1` mới bật.
- `stop-log.cjs` (async) — append token usage vào `.claude/logs/usage-{YYYY-MM-DD}.cjsonl` mỗi turn.

Hooks được đăng ký trong `.claude/settings.cjson` section `hooks`. Toàn bộ Node.cjs vanilla (Node 24), không có dependency ngoài. Mọi hook catch error → log `.claude/logs/hooks-error.log` → exit 0 (không bao giờ block session).

### Quy ước

- Khi user nói **"đo context"** → đọc file `.claude/logs/usage-*.cjsonl` mới nhất, lấy dòng cuối cho % hiện tại.
- Khi user nói **"checkpoint"** → trigger PreCompact thủ công (hoặc `/compact`); sau khi script tạo template, Claude điền 2 section "Phase đang làm" và "TODO tiếp theo".
- File trong `.claude/logs/` và `checkpoint-*.md` được gitignore — mỗi máy có lịch sử riêng. Chỉ `decisions.md` và rule files được commit.

## Lệnh hữu ích

```bash
npm run dev              # Chạy dev mode (Vite + Tauri)
npm run build            # Build .exe Windows
npm run typecheck        # TypeScript check
npm run lint             # ESLint
npm run db:migrate       # Chạy migration SQLite
npm run test             # Vitest
```

## Lưu ý quan trọng

- **KHÔNG hardcode API key** — luôn lấy từ Tauri secure store
- **KHÔNG dùng localStorage** cho dữ liệu nhạy cảm — dùng SQLite
- **Mọi tính toán SL/TP/R:R** phải có unit test
- **Ảnh chart** lưu trong `~/AppData/NoteTrading/charts/` (Windows) — không lưu base64 vào DB
- **Khi build mobile** sau này: tránh dùng API Windows-specific
