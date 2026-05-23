# Decision Log

Lưu lại các quyết định kiến trúc quan trọng. Mỗi entry có: ngày, bối cảnh, quyết định, lý do.

---

## 2026-05-22 — Chọn Tauri thay vì Electron/React Native

**Bối cảnh:** Cần build app Windows trước, sau này mở rộng iOS/Android. Có nhiều lựa chọn: Electron, Tauri, React Native, Flutter.

**Quyết định:** Tauri 2.0

**Lý do:**
- Bundle size nhỏ (~5MB so với Electron 100MB+)
- Rust backend an toàn, performant, có ecosystem trading lib tốt
- Tauri Mobile (v2) đã stable cho iOS/Android — same codebase
- Frontend dùng React → team có thể reuse skill nếu sau này có team
- License MIT, không vendor lock

**Trade-off chấp nhận:**
- Rust learning curve cho team
- Mobile build hơi phức tạp hơn React Native pure

---

## 2026-05-22 — Local-first, không cloud sync ở V1

**Bối cảnh:** Có nên xây cloud sync ngay từ đầu không?

**Quyết định:** Local-first, không sync ở V1. Cloud sync optional ở V3.

**Lý do:**
- Trader nhạy cảm về privacy data giao dịch
- Sync cloud → cần server, cần auth, cần subscription model → phức tạp
- SQLite local đủ nhanh cho 10k+ lệnh
- User có thể tự backup qua Export JSON
- Khi cần sync sau này, dùng iCloud Drive / Google Drive sync folder, không tự host

---

## 2026-05-22 — AI API key user tự cung cấp

**Bối cảnh:** App có AI feature → ai trả tiền API?

**Quyết định:** User nhập API key Claude của riêng họ.

**Lý do:**
- Không cần server middleware → đỡ chi phí + đỡ rủi ro lộ key
- User control cost trực tiếp
- Tránh subscription model phức tạp ở giai đoạn early
- Anthropic có free tier $5 credit cho new account → user thử miễn phí

**Trade-off:** UX khó hơn (user phải đăng ký Anthropic). Bù lại bằng onboarding video hướng dẫn.

---

## 2026-05-22 — Không lưu ảnh chart vào DB

**Bối cảnh:** Lưu ảnh chart base64 trong SQLite hay lưu file?

**Quyết định:** Lưu file vào `~/AppData/NoteTrading/charts/`, DB chỉ lưu path.

**Lý do:**
- Ảnh chart có thể 500KB-2MB mỗi cái → DB phình to nhanh
- Lưu file: backup dễ, share dễ, không làm chậm query
- Path relative để có thể migrate folder dễ

---

## 2026-05-22 — Scaffold cấu trúc dự án ban đầu

**Bối cảnh:** Khởi tạo codebase từ con số 0 theo `CLAUDE.md` và 6 file rule trong `.claude/rules/`. Cần dựng khung React + Tauri + SQLite trước khi code tính năng MVP.

**Quyết định:** Scaffold đầy đủ config, cấu trúc thư mục, migration `0001` và logic tính toán cốt lõi (chưa chạy `npm install` / `cargo build`).

**Chi tiết đã làm:**
- `package.json` — toàn bộ dependency: React 18, Vite 5, Tailwind 3, Tauri 2 + 6 plugin, Zustand, Recharts, decimal.js, Anthropic SDK, Vitest.
- Config: `tsconfig.json` (strict mode), `vite.config.ts`, `tailwind.config.ts` (design token từ `ui-design.md`), `postcss.config.js`, `.eslintrc.json`, `.prettierrc`.
- `src-tauri/`: `Cargo.toml`, `build.rs`, `tauri.conf.json`, `capabilities/default.json`, `lib.rs` + `main.rs`.
- Migration `0001_initial.sql` — 4 bảng: `user_settings`, `capital_transactions`, `trades`, `ai_insights` (đầy đủ theo `database.md`, bao gồm cả bảng V2).
- `src/lib/trading/calc.ts` — `riskAmount`, `profitAmount`, `rrRatio`, `formatRR` dùng `decimal.js`, kèm `calc.test.ts`.
- Khung frontend: `main.tsx`, `App.tsx` (HashRouter + 6 route placeholder), `index.css`, `colors.ts`.

**Các lựa chọn kỹ thuật cần lưu:**
- **`lib.rs` + `main.rs` tách riêng** thay vì gộp vào `main.rs`: Tauri Mobile cần `#[tauri::mobile_entry_point]` trong crate `lib` — tách sẵn để V3 build iOS/Android không phải refactor (quy tắc mobile-ready từ đầu).
- **HashRouter thay BrowserRouter**: tránh lỗi 404 khi reload trong Tauri (app phục vụ qua custom protocol, không có web server).
- **Bỏ `rusqlite` khỏi `Cargo.toml`** dù `tauri-build.md` có liệt kê: `tauri-plugin-sql` (feature `sqlite`) đã bundle SQLite qua `sqlx`; thêm `rusqlite` không có feature `bundled` sẽ làm `cargo build` lỗi trên Windows (thiếu `libsqlite3` hệ thống). Nên cập nhật lại rule.
- **Migration là file `.sql` rời** trong `src-tauri/migrations/`, nạp vào Rust qua `include_str!` và đăng ký bằng `tauri-plugin-sql`.

**Chưa làm (cố ý):** chưa `npm install` / `cargo build`; chưa có icon app (`src-tauri/icons/`); chưa có screen thật (mới placeholder).

---

## 2026-05-23 — Tauri 2 permissions phải khai báo tường minh từng action

**Bối cảnh:** Khi user hoàn thành màn Onboarding và bấm "Bắt đầu sử dụng", app dựng `ErrorScreen` với thông điệp `sql.execute not allowed. Permissions associated with this command: sql:allow-execute`. Trước đó `src-tauri/capabilities/default.json` chỉ liệt kê `"sql:default"` (cộng với các `<plugin>:default` khác cho fs/dialog/store/http/clipboard-manager/os).

**Vấn đề:** `*:default` của các plugin Tauri 2 KHÔNG phải tập "tất cả quyền" — chúng là tập read-only/load tối thiểu. Trong `tauri-plugin-sql`, `sql:default` không bao gồm `allow-execute`, `allow-select`, `allow-close`. Mọi command mutate (INSERT/UPDATE/DELETE) hay đặc biệt phải khai báo `allow-<action>` riêng. Lỗi này chỉ lộ ra ở **runtime** khi command thật sự được gọi — không có cảnh báo lúc build/typecheck.

**Giải pháp:** Bổ sung các quyền tường minh vào `capabilities/default.json`:
```json
"permissions": [
  "sql:default",
  "sql:allow-load",
  "sql:allow-execute",
  "sql:allow-select",
  "sql:allow-close",
  ...
]
```
Tauri dev watcher tự phát hiện capability file thay đổi → rebuild Rust crate (~50s) → app reload tự động.

**Bài học chung:**
- `*:default` là sàn tối thiểu cho mọi plugin Tauri 2. Mọi action mutate phải có `*:allow-<action>` riêng.
- **Quy tắc vàng:** message lỗi `X not allowed. Permissions associated with this command: <permission>:<action>` đã *nói thẳng* tên permission cần thêm — copy y nguyên vào capabilities là xong.
- Đã bổ sung bảng tra cứu permission cho từng tính năng sắp tới + quy trình check vào [.claude/rules/tauri-build.md](.claude/rules/tauri-build.md) (mục "Permissions checklist") để các phiên sau không vấp lại lỗi này.

---

## 2026-05-23 — Codify automation via Claude Code hooks

**Bối cảnh:** Phiên làm việc đã dài và đa giai đoạn (scaffold → DB → Onboarding → Home → store → 3 step). Cần tự động hóa context management để tránh quên checkpoint, mất transcript khi compact, và để cảnh báo sớm khi context gần đầy.

**Quyết định:** Dùng 4 hooks Claude Code trong `.claude/hooks/`:
1. **SessionStart** (`session-start.cjs`) — load checkpoint mới nhất + 3 quyết định gần nhất khi mở session.
2. **UserPromptSubmit** (`user-prompt-check.cjs`) — cảnh báo khi context ≥ 75% (vàng) / ≥ 85% (đỏ).
3. **PreCompact** (`pre-compact.cjs`) — backup transcript JSON, sinh checkpoint markdown template. Auto git-commit là **opt-in** qua `NOTETRADING_AUTO_COMMIT_ON_COMPACT=1` (mặc định off để tránh commit không có review).
4. **Stop** (`stop-log.cjs`, async) — append usage log vào `.claude/logs/usage-{YYYY-MM-DD}.jsonl` mỗi turn.

**Lý do:**
- Anthropic recommend hooks cho long sessions; đây là pattern đã proven.
- Vanilla Node.js (Node 24 sẵn), không phụ thuộc, không cần `npm install`.
- Mọi hook xử lý error gracefully (try/catch + log vào `.claude/logs/hooks-error.log`), exit 0 để không bao giờ block session.
- Token count đọc từ `usage.input_tokens + cache_read + cache_creation` của message gần nhất trong transcript JSONL — chính xác hơn ước lượng chars/4.

**Trade-off / lưu ý quan trọng:**
- Checkpoint markdown 1 file/ngày: nếu compact nhiều lần trong ngày sẽ ghi đè. Chấp nhận; transcript JSON backup giữ history thật (timestamp tới phút).
- **Auto-commit phải opt-in** vì Claude Code safety classifier chặn script auto-commit không gate. Tradeoff đúng — user vẫn có thể bật qua env var khi cần.
- **Agent self-config file không sửa được tự động** — Claude coi đó là self-modification (hard block). User phải paste section hooks vào file config thủ công lần đầu setup.

**Files giữ trong git:** `.claude/hooks/*.cjs`, `.claude/memory/decisions.md`. Phải dùng `.cjs` (CommonJS) vì root `package.json` có `"type": "module"`. **Bị ignore:** `.claude/logs/`, `.claude/memory/checkpoint-*.md` (mỗi máy có checkpoint riêng).

---

## 2026-05-23 — Phase 5: Chart image storage strategy

**Bối cảnh:** Step 4 cần upload ảnh chart TradingView qua 3 cách (file picker / paste clipboard / drag-drop). Cần quyết định format lưu trữ và xử lý lifecycle file.

**Quyết định:**
- **Lưu vào `%APPDATA%\com.notetrading.app\charts\`** (Windows) — đồng nhất với storage paths chuẩn của Tauri. Tự tạo thư mục nếu chưa có.
- **Filename pattern: `chart-{timestamp_ms}-{random6chars}.{ext}`** — timestamp + random tránh collision, dễ debug khi cần truy lệnh theo thời gian.
- **Path tuyệt đối lưu vào `trades.chart_image_path`** (cột TEXT NULL). Ảnh KHÔNG vào DB.
- **`deleteChartImage` idempotent** — không throw khi file đã không tồn tại; dùng được cho "thay ảnh" và "xóa" mà không lo race.
- **Encode RGBA → PNG qua `OffscreenCanvas`** khi paste clipboard, vì `@tauri-apps/plugin-clipboard-manager.readImage().rgba()` trả raw RGBA, không phải PNG.
- **Drag-drop dùng Tauri `onDragDropEvent`** (window-level), KHÔNG HTML5 — vì `dragDropEnabled=true` mặc định khiến HTML5 events không fire.

**Lý do:**
- `decisions.md` (entry 2026-05-22) đã quy định không lưu ảnh base64 vào DB — tránh DB phình to.
- Path tuyệt đối self-contained, dùng được ngay không cần resolve baseDir mỗi lần read. Tradeoff: không portable cross-machine — chấp nhận vì local-first.
- Random suffix tránh collision khi 2 file được lưu cùng millisecond (paste nhanh, vv).

**Permission identifier sai từng vấp:**
- `core:path:allow-app-data-dir` **không tồn tại** — `appDataDir()` đã được cover bởi `core:path:default` (qua `core:default`).
- `fs:allow-app-data-dir` **không tồn tại** — không có permission action "app-data-dir" trong fs plugin; scope dùng `fs:scope` hoặc bundled `fs:allow-appdata-*`.

**Bài học bổ sung cho Tauri permissions:**
- Khi capabilities/default.json build fail, Tauri in ra danh sách permission hợp lệ — copy chính xác từ đó, **không đoán** tên dựa trên ngữ nghĩa.

---

## 2026-05-23 — Phase 6 — Full 5-step flow complete + migration 0002

**Bối cảnh:** Step 5 cần lưu lệnh vào DB qua `tradeRepo.create()`. Schema 0001 yêu cầu `sl_pct`/`tp_pct` NOT NULL + CHECK > 0 — không hỗ trợ lệnh SKIP (user ghi nhật ký "không vào lệnh", không có SL/TP).

**Quyết định:** Thêm migration `0002_allow_null_sltp_for_skip.sql` nới lỏng constraint:
- Bỏ `NOT NULL` trên `sl_pct`, `tp_pct`.
- Đổi `CHECK (val > 0)` → `CHECK (val IS NULL OR val > 0)` — vẫn cấm 0/âm, cho phép NULL.
- SQLite không hỗ trợ ALTER COLUMN → dùng pattern recreate-table-and-rename. `INSERT INTO trades_new SELECT * FROM trades` map đúng vì column order giữ nguyên schema 0001.

**Lý do không dùng dummy values (sl_pct=0.01) cho SKIP:**
- Dữ liệu lừa dối → AI phân tích sau này sẽ nhầm rằng user thực sự đặt SL 0.01% (vô nghĩa).
- Schema phải phản ánh đúng business: SKIP không có SL/TP — NULL là semantic chính xác.
- Migration một lần, sau đó sạch sẽ vĩnh viễn.

**Tradeoff khi Step 5 finalize:**
- `handleSubmit` chạy với try/catch — nếu `tradeRepo.create()` lỗi (DB locked, constraint vi phạm), user vẫn ở Step 5 với `submitError` hiển thị + nút "Lưu lệnh" enable lại để retry. KHÔNG reset draft, KHÔNG navigate — tránh mất dữ liệu Step 1-4 user đã điền.
- Khi thành công: `tradeRepo.create()` → `draft.reset()` (xoá localStorage qua `persist.clearStorage()`) → `navigate('/home')`. Order quan trọng: reset BEFORE navigate để Home không thấy stale draft khi mount.
- File ảnh chart KHÔNG bị xoá sau submit thành công — path đã link với DB record, sẽ dùng cho display ở History/Stats.

**Trạng thái dự án sau Phase 6:** MVP quy trình "Vào lệnh mới 5 bước" hoàn tất end-to-end. Từ Home → Step 1 → 2 → 3 → 4 (kèm ảnh chart) → 5 → ghi DB → quay Home với lệnh mới hiện trong "Lệnh gần đây". Còn lại trong MVP: trang Lịch sử (filter), trang Capital (nạp/rút), trang Stats (charts), trang Settings (currency / Claude API key). V2 sẽ là integration Claude API.
