---
description: Tauri config, build cho Windows trước, mobile sau
paths: src-tauri/**/*, tauri.conf.json
---

# Tauri & Build Rules

## Tại sao Tauri?

- Bundle nhỏ (~3-10MB so với Electron ~100MB)
- Rust backend an toàn, performant
- **Tauri Mobile** ổn định cho iOS/Android — same codebase
- Bảo mật tốt hơn Electron (CSP mặc định strict)

## Cấu trúc

```
src-tauri/
├── src/
│   ├── main.rs              # Entry point
│   ├── commands/            # #[tauri::command] handlers
│   │   ├── trades.rs        # CRUD lệnh
│   │   ├── capital.rs       # CRUD vốn
│   │   ├── settings.rs      # User settings
│   │   └── ai.rs            # Proxy gọi Claude API (nếu cần)
│   ├── db/                  # SQLite layer
│   │   ├── mod.rs
│   │   ├── migrations.rs
│   │   └── schema.rs
│   └── utils/
├── migrations/              # SQL migration files
│   ├── 0001_initial.sql
│   └── 0002_add_emotion.sql
├── icons/                   # App icons (multi-size)
├── Cargo.toml
└── tauri.conf.json
```

## Plugins cần dùng

```toml
# Cargo.toml
[dependencies]
tauri = { version = "2", features = [] }
tauri-plugin-sql = { version = "2", features = ["sqlite"] }
tauri-plugin-fs = "2"                    # Đọc/ghi ảnh chart
tauri-plugin-dialog = "2"                # File picker
tauri-plugin-store = "2"                 # Secure store cho API key
tauri-plugin-http = "2"                  # Gọi Claude API
tauri-plugin-clipboard-manager = "2"     # Paste ảnh từ clipboard
tauri-plugin-os = "2"
serde = { version = "1", features = ["derive"] }
serde_json = "1"
rusqlite = "0.31"
```

## Permissions checklist

Tauri 2 yêu cầu khai báo permission tường minh trong `src-tauri/capabilities/default.json`. Mỗi plugin có một tập `*:default` là **tối thiểu** (read-only/load) — MỌI command mutate hoặc đặc biệt phải khai báo `*:allow-<action>` riêng. Lỗi permission chỉ lộ ra **runtime**, không có cảnh báo lúc build/typecheck.

### Quy tắc vàng

Khi app báo `X not allowed. Permissions associated with this command: <permission>:<action>` → tên permission cần thêm đã được ghi trực tiếp trong message. Copy đúng chuỗi đó vào `capabilities/default.json` là xong.

### Quy trình khi thêm tính năng

1. Xem tính năng dùng plugin Tauri nào (bảng tra cứu bên dưới).
2. Mở `src-tauri/capabilities/default.json`, thêm các `<plugin>:allow-<action>` tương ứng. Nếu plugin có khái niệm "scope" (vd `fs`), thêm scope cho thư mục cụ thể.
3. Lưu file — `tauri dev` tự phát hiện và rebuild crate Rust (~30-60s) → app reload.
4. **Bắt buộc** smoke test action mới trên app thật. Test/typecheck KHÔNG bắt được lỗi permission.

### Bảng tra cứu permission theo tính năng MVP

| Tính năng | Permissions cần thêm | Ghi chú |
|-----------|----------------------|---------|
| Đọc/ghi DB SQLite (INSERT/UPDATE/DELETE) | `sql:allow-load`, `sql:allow-execute`, `sql:allow-select`, `sql:allow-close` | ✅ Đã thêm (Onboarding). |
| Upload ảnh chart qua file picker | `dialog:allow-open`, `fs:allow-read-file` | ✅ Đã thêm (Phase 5). |
| Paste ảnh chart từ clipboard | `clipboard-manager:allow-read-image` | ✅ Đã thêm (Phase 5). `clipboard-manager:default` không bao gồm. |
| Lưu/đọc/xoá ảnh chart trên disk | `fs:allow-write-file`, `fs:allow-read-file`, `fs:allow-mkdir`, `fs:allow-exists`, `fs:allow-remove` + scope object | ✅ Đã thêm (Phase 5). Hiện scope = `**` (broad — đánh đổi để file picker đọc được file user-selected). Tighten về `$APPDATA/**` cho write/remove sau khi có Rust command hỗ trợ. |
| Drag-drop file từ Explorer | (đi kèm `fs:allow-read-file` ở trên) | ✅ Tauri `dragDropEnabled=true` mặc định — dùng `onDragDropEvent` (window-level), KHÔNG dùng HTML5 dragover/drop. |
| Gọi Claude API | `http:default` thường đủ | **Nhớ** kiểm tra `csp.connect-src` trong `tauri.conf.json` có `https://api.anthropic.com`. |
| Lưu API key vào secure store | `store:default` thường đủ | `set`/`save`/`get`/`load` đều nằm trong default. |
| Đọc OS/locale (dark mode, ngôn ngữ) | `os:default` thường đủ | |
| Notification (V2+) | `notification:default` + `notification:allow-notify` | Phải xin runtime permission trên Windows/macOS. |

### Anti-pattern

- ❌ Đừng dùng `*:allow-all` — mở quyền không cần thiết, sai nguyên tắc least-privilege.
- ❌ Đừng quên scope cho `fs` — thêm `fs:allow-write-file` mà không khai báo scope sẽ vẫn báo lỗi scope ngay cả khi có quyền action. Giới hạn scope ở `$APPDATA/...`, KHÔNG cho `$HOME` hay `**`.
- ❌ Đừng commit thay đổi `capabilities/*.json` mà chưa test trên app thật — lỗi chỉ phát ra runtime, CI typecheck/test không bắt được.
- ❌ Đừng dùng tên permission đoán mò — luôn lấy từ message lỗi hoặc doc chính thức của plugin.

## Tauri config quan trọng

```json
// tauri.conf.json
{
  "productName": "NoteTrading",
  "version": "0.1.0",
  "identifier": "com.notetrading.app",
  "build": {
    "frontendDist": "../dist",
    "devUrl": "http://localhost:5173",
    "beforeDevCommand": "npm run dev:vite",
    "beforeBuildCommand": "npm run build:vite"
  },
  "app": {
    "windows": [{
      "title": "NoteTrading",
      "width": 480,
      "height": 800,
      "minWidth": 380,
      "minHeight": 600,
      "resizable": true,
      "center": true
    }],
    "security": {
      "csp": "default-src 'self'; img-src 'self' asset: https://asset.localhost data:; connect-src 'self' https://api.anthropic.com; script-src 'self'"
    }
  },
  "bundle": {
    "active": true,
    "targets": ["msi", "nsis"],
    "icon": ["icons/32x32.png", "icons/128x128.png", "icons/icon.ico"]
  }
}
```

CSP cho phép connect đến `api.anthropic.com` — KHÔNG mở rộng cho domain khác trừ khi cần.

## Build Windows

```bash
# Dev
npm run tauri dev

# Production .exe
npm run tauri build
# → src-tauri/target/release/bundle/msi/NoteTrading_0.1.0_x64.msi
# → src-tauri/target/release/bundle/nsis/NoteTrading_0.1.0_x64-setup.exe
```

Code signing (sau khi có publisher cert):
```json
"windows": {
  "certificateThumbprint": "...",
  "digestAlgorithm": "sha256",
  "timestampUrl": "http://timestamp.digicert.com"
}
```

## Chuẩn bị cho mobile (KHÔNG làm ngay nhưng code phải tương thích)

Quy tắc khi viết code Windows:

- ❌ Đừng dùng API Win32-specific
- ❌ Đừng hardcode path Windows (`C:\\`, `\\`) — dùng `tauri::path`
- ❌ Đừng giả định `process.platform === 'win32'`
- ✅ Dùng plugin Tauri cross-platform
- ✅ File path qua `path.appDataDir()`, `path.documentDir()`
- ✅ Notification qua `tauri-plugin-notification` (sẽ work cả iOS/Android)

Khi sẵn sàng mobile (tháng 2-3):
```bash
npm run tauri ios init
npm run tauri android init
npm run tauri ios dev
npm run tauri android dev
```

Cần:
- Mac cho iOS build (hoặc cloud CI như EAS)
- Android SDK cho Android
- Apple Developer Program ($99/năm)
- Google Play Console ($25 one-time)

## Storage paths

| Loại | Path Windows | Path mobile (sau) |
|------|--------------|-------------------|
| DB | `%APPDATA%\NoteTrading\notetrading.db` | App sandbox |
| Ảnh chart | `%APPDATA%\NoteTrading\charts\` | App sandbox |
| Settings | `%APPDATA%\NoteTrading\settings.dat` | Secure store native |
| Logs | `%APPDATA%\NoteTrading\logs\` | App sandbox |

Luôn dùng `app.path().app_data_dir()` để lấy path — KHÔNG hardcode.

## Auto-update

Setup sau V1.0. Dùng `tauri-plugin-updater` với GitHub Releases làm host miễn phí.

## Performance

- App khởi động phải < 1s trên máy yếu
- Query DB phải < 50ms cho 10k lệnh
- Build size < 15MB (chưa nén)
- RAM idle < 100MB

Profile với `cargo flamegraph` nếu chậm.
