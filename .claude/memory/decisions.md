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
