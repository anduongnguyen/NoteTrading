# Decision Log

Lưu lại các quyết định kiến trúc quan trọng. Mỗi entry có: ngày, bối cảnh, quyết định, lý do.

---

## 2026-05-23 — Phase 11: Settings + MVP code complete

**Bối cảnh:** Phần cuối MVP — màn Settings cho user chỉnh currency, default risk, theme, Claude API key. Sau đó MVP code complete, sẵn sàng build production .exe + desktop shortcut.

**Quyết định:**
- **Autosave KHÔNG có nút "Lưu"** — mỗi field đổi → save ngay vào DB. Giảm friction; tradeoff: lỗi network/DB sẽ hiển thị inline error và **revert UI** về state DB (giữ consistency, tránh false-positive cảm giác đã lưu).
- **API key debounce 500ms** trước khi save — user gõ dài (>40 ký tự key Anthropic), tránh write DB mỗi keystroke.
- **API key vẫn lưu trong SQLite text column** ở V1 — chưa migrate qua Tauri secure store (per CLAUDE.md TODO). Lý do: chưa cần (V1 không gọi Claude API); V2 khi tích hợp AI sẽ migrate. Lưu ý: user cần coi máy mình là trust-boundary, API key text không encrypt.
- **Theme UI có sẵn 3 option** nhưng V1 chỉ render light. DB schema đã hỗ trợ; V2 sẽ wire qua Tailwind `dark:` class + system pref listener. Lưu ý cho user trong sub-text "Sẽ thực sự bật ở V2".
- **Toast "Đã lưu"** tự ẩn 1.5s. Đồng nhất pattern với CloseTradeDialog (Phase 7) — neutral, không emoji.
- **About section** cuối screen: version + "Local-first · Dữ liệu lưu trong máy bạn" — privacy reminder.

**Pattern repeat từ các phase trước:**
- Form local state copy DB → autosave + revert on fail (chống loss data nếu kết nối DB issues)
- ARIA radiogroup cho options
- Disabled trong khi saving (chống double-submit)

**Trạng thái MVP sau Phase 11:** Toàn bộ flow MVP hoàn tất:
- Onboarding → Home → 5-step trade entry → TradeDetail → Close → History → Stats → Capital → Settings
- 20 test files, 242 tests pass
- Schema migration v3 active
- Tauri permissions configured cho all flows

**Bước tiếp theo:** Build production `.exe` qua `npm run build` (tauri build) → tạo desktop shortcut → V2 (Claude AI integration).

---

## 2026-05-23 — Phase 10: Stats screen với charts

**Bối cảnh:** MVP còn 2 phần Stats + Settings. Trader cần xem win rate, equity curve, breakdown theo style/symbol để học từ pattern cá nhân.

**Quyết định:**
- **Stats calc lib `src/lib/stats/calc.ts`** thuần function — pure, không phụ thuộc DB/UI, dùng decimal.js, test 100% (per testing.md target). Export: `overallStats`, `groupByStyle`, `groupBySymbol`, `equityCurve`, `filterByPeriod`.
- **Fetch toàn bộ trades + transactions một lần**, compute period-filtered stats client-side qua `useMemo`. Đơn giản hơn server-side filter; data size mỏng (<10k trades thực tế).
- **Period filter 3 mức:** 7d / 30d / Tất cả. Filter dựa trên `closed_at ?? created_at` — lệnh OPEN vẫn được counted nếu created_at trong period.
- **Equity curve dùng recharts AreaChart** với fill gradient bullish. Chỉ render chart khi có ≥2 events (deposit/withdraw/trade close); ít hơn → message "Cần ít nhất 2 sự kiện vốn". Title luôn show để layout consistent.
- **Breakdown bars KHÔNG dùng recharts** — custom div+CSS với `width: ${winRate}%`. Lý do: 5-10 rows ngắn, custom đẹp hơn + accessible hơn + nhẹ hơn (recharts bundle thêm ~100KB cho mỗi chart kind).
- **Profit factor edge cases:** chỉ wins + 0 losses → `Infinity` → UI render "∞" với sub-text "Chưa có lệnh thua". 0 decided → null → "—". Đúng semantic toán học (PF không định nghĩa khi mẫu = 0).
- **Click QuickStats card ở Home → /stats** — discovery entry; trước đây card chỉ display. Hover opacity-80 + ARIA label "Mở thống kê chi tiết".

**Trade-off:**
- **Equity curve cumulative TỪ ĐẦU** ngay cả khi filter period — đảm bảo absolute capital value đúng trên y-axis (vd: vốn $1,500 sau period 7d phải bằng currentCapital thực tế). Tradeoff: line không bắt đầu từ 0, user xem 7d sẽ thấy curve hơi cao — nhưng đúng số là quan trọng hơn.
- **Top 10 symbols** — không hiện tất cả; trader thực tế giao dịch ≤5-10 pairs là chính.
- KHÔNG có drawdown chart V1 — chỉ là cumulative curve. Drawdown calc thêm metric vào card nếu cần V2.
- KHÔNG có heatmap calendar (lịch lệnh mỗi ngày) — defer V2.
- Period chỉ áp dụng cho **trade stats**; **transactions toàn bộ** vẫn được dùng để build cumulative cho equity curve, sau đó filter range hiển thị. Nếu user nạp $1k lần đầu rồi mở period 7d, curve vẫn show vốn thực, không phải delta period.

---

## 2026-05-23 — Phase 9: Capital management (nạp/rút)

**Bối cảnh:** Sau Phase 8 đã có History, còn lại Capital trong MVP. Schema `capital_transactions` đã sẵn từ migration 0001; Onboarding đã ghi giao dịch "Vốn ban đầu" đầu tiên. Home banner có sẵn 2 nút Nạp/Rút điều hướng tới `/capital` với `location.state.action`.

**Quyết định:**
- **1 dialog cho cả deposit/withdraw** (TransactionDialog) thay vì 2 dialog riêng — toggle mode trong cùng modal. UX: user click "Rút" nhầm có thể switch sang "Nạp" mà không phải đóng/mở lại.
- **Auto-open dialog từ `location.state.action`** — Home banner click "Nạp" → navigate('/capital', { state: { action: 'deposit' } }) → Capital mount → useEffect đọc state → setDialogMode + clear state (`navigate(pathname, { replace: true, state: null })`) để refresh không re-mở dialog.
- **Validation 2 tầng cho rút:**
  - amount > currentCapital → **BLOCK** (red error, disable submit)
  - amount > 50% currentCapital → **WARN** amber (vẫn submit được)
- **Disable nút "Rút vốn" khi currentCapital ≤ 0** ở screen level (trước khi mở dialog). Edge case sau drawdown ăn hết vốn.
- **Format input dùng formatWhileTyping/parseAmount** (cùng helper với Onboarding) — hỗ trợ thousand separator theo locale, đặc biệt VND không có decimal.
- **TransactionList row đơn giản:** icon tròn (↓ deposit / ↑ withdraw), text "Nạp vốn"/"Rút vốn" + note, amount màu xanh/đỏ. Không group theo ngày (V1) — list flat, sort newest first.
- **CapitalBanner show 3 số:** vốn hiện tại (lớn), vốn ròng nạp (=SUM deposit - SUM withdraw), P&L tích lũy (=currentCapital - netDeposits). Cho user thấy rõ phần nào do nạp/rút vs phần nào do trading.

**Trade-off:**
- KHÔNG cho phép **edit/delete transaction** ở V1 — audit trail nên immutable. Nếu user nhập sai, làm transaction ngược lại (rút để hủy nạp nhầm chẳng hạn). Sau V2 sẽ thêm soft delete nếu cần.
- `occurred_at = created_at` luôn (cùng `Date.now()`) — V1 không cho user back-date giao dịch. Field tách riêng trong schema để mở rộng sau.
- KHÔNG truncate note ở list — note ngắn (≤200 ký tự), CSS `truncate` đã handle overflow.

**Tại sao cho phép rút vốn = 0 (BREAKEVEN):**
- Tradeoff: nếu user thực sự đã rút hết, có thể họ muốn xem lịch sử lệnh cũ. App không lock-out. Số dư có thể về 0 hoặc âm nếu user rút quá tay sau khi vào lệnh — UI block khi rút > vốn hiện tại sẽ ngăn case âm.

**Trạng thái MVP sau Phase 9:** Còn lại Stats (charts, win rate by style/symbol/timeframe) + Settings (currency / Claude API key). Sau đó V2: Claude integration.

---

## 2026-05-23 — Phase 8: History screen với filter

**Bối cảnh:** Home chỉ hiện 3 lệnh gần nhất. Cần screen riêng để duyệt toàn bộ lệnh kèm bộ lọc theo trạng thái, phong cách, symbol, khoảng ngày.

**Quyết định:**
- **DB-side filter** qua `tradeRepo.getAll(filter)` thay vì fetch tất cả + filter client-side. Lý do: scale tới 10k lệnh dễ dàng, đỡ memory mobile sau này. Hook `useHistoryData` chỉ giữ state filter + refetch khi filter đổi.
- **Symbol filter dùng LIKE %x%** (partial match) thay vì exact match `=`. Repo trước đó dùng `=` nhưng không có consumer nên đổi an toàn. UX: trader gõ "XAU" sẽ match cả "XAUUSD" lẫn "XAUEUR".
- **Symbol query debounce 300ms** — `useState(symbolQuery)` ở filter, `useState(debouncedSymbol)` riêng, useEffect setTimeout sync. effectiveFilter useMemo phụ thuộc các **field nguyên thủy** (`filter.status`, `filter.style`, ...), KHÔNG phụ thuộc `filter` object reference — vì user gõ symbol mỗi keystroke tạo `filter` object mới nhưng các field khác giữ nguyên, không nên trigger refetch sớm.
- **Status pills horizontal scroll** trên mobile (`overflow-x-auto`) thay vì wrap — trader scan nhanh được "Tất cả / Đang mở / Thắng / Thua / Hoà / Skip" như swipe filter chip pattern phổ biến.
- **Date range collapsible** mặc định ẩn — 90% case user chỉ lọc status hoặc symbol; mở khi cần. `toDate` thực ra là end-of-day (cộng 23:59:59.999) để filter inclusive.
- **2 loại empty state khác nhau:**
  - Không có lệnh + không filter → CTA "Vào lệnh mới"
  - Không có lệnh + có filter → CTA "Xoá bộ lọc"
- **TradeListItem chi tiết hơn TradeRow ở Home** — hiển thị thêm số ảnh chart (icon + count), P&L kèm số tiền (không chỉ %), giữ trends/style/timestamp.

**Tradeoff:**
- Không pagination/virtualization — list mỏng (< 1000 lệnh thực tế cho 1 trader/năm), DOM nhẹ. Khi user vượt 10k lệnh sẽ thêm virtual scroll.
- Filter state KHÔNG sync vào URL query — refresh sẽ reset. Local-first app, không deep-link; chấp nhận.
- Window focus refetch (giống Home) — back từ TradeDetail sau khi đóng lệnh sẽ thấy update.

---

## 2026-05-23 — Phase 7.5: Multi-slot chart images (JSON array)

**Bối cảnh:** Trader cần document đa khung (D1/H4, H1, M15) + 1 slot markup kế hoạch — tổng 4 ảnh. Schema 0001 chỉ có 1 cột `chart_image_path` single string.

**Quyết định:** Migration 0003 thêm cột `chart_images TEXT` (JSON array), KHÔNG drop cột cũ. Code mới đọc/ghi `chart_images`; cột `chart_image_path` giữ lại như legacy backup.

- **Slot labels suy ra từ INDEX** (0=D1/H4, 1=H1, 2=M15, 3=Markup), không lưu vào DB. Constant `CHART_SLOT_LABELS` ở [src/types/db.ts](../../src/types/db.ts). Đổi label không cần migration.
- **`tradeRepo` map JSON ⇄ array** ở biên: `getById/getAll` parse JSON → `string[]`; `create/update` stringify khi ghi. Code consumer (UI/store) chỉ thấy array.
- **Backfill migration:** `UPDATE trades SET chart_images = json_array(chart_image_path) WHERE chart_image_path IS NOT NULL AND chart_image_path != ''` — trade cũ có 1 ảnh → array 1 phần tử. Còn lại → `'[]'`.
- **Defensive fallback** trong repo: nếu `chart_images IS NULL` (migration partial?) thì check `chart_image_path` → 1-element array. Test coverage có case này.
- **ChartUploadGrid** (Step 4) layout 2x2, append-only behavior: drop/paste/picker ô trống → `[...value, newPath]`. Xoá ô X → splice. Không cho user di chuyển slot (drag-reorder) — đơn giản hoá UX, slot index tương ứng label, đổi thứ tự sẽ làm mất context label.
- **ChartViewer** (Trade Detail) thông minh: 0 ảnh → null; 1 ảnh → full-width (layout cũ); 2-4 ảnh → grid 2x2 với pill label. Modal zoom có arrow keys + counter "n/N".

**Tại sao JSON array trong cột TEXT thay vì 4 cột riêng (`chart_d1h4`, `chart_h1`...):**
- Linh hoạt — sau này muốn thêm slot "Trade execution snapshot" chỉ cần đổi `CHART_SLOT_LABELS`, không migration.
- Slot trống là array ngắn, không cần `IS NULL` check cho từng cột.
- Trade-off chấp nhận: không index/query theo từng slot. OK vì ảnh là display-only.

**Tại sao KHÔNG drop cột `chart_image_path` ngay:**
- SQLite hỗ trợ DROP COLUMN từ 3.35 nhưng kèm rủi ro nếu có index/trigger. Giữ cột cũ vài version → migration dọn dẹp sau khi confirm production stable.
- Migration cũ chạy 1 lần, lỗi → khó rollback. Strategy "add column, không drop" an toàn hơn cho local-first app không có DBA.

---

## 2026-05-23 — Phase 7.5: Bug fix CloseTradeDialog preview "Vốn sau lệnh"

**Bối cảnh:** Trước đây dialog preview tính `capitalAfter = capital_at_entry + pnl_amount`. Sai khi user đã đóng nhiều lệnh khác giữa lúc vào và lúc đóng lệnh này — vốn hiện tại đã drift khỏi snapshot lúc entry.

**Quyết định:**
- `CloseTradeDialog` fetch `currentCapital` qua `capitalRepo.getCurrentCapital()` khi mount (useEffect, async).
- `capitalAfter = currentCapital + pnl_amount` (dùng vốn thực tế lúc đóng).
- `pnl_amount` VẪN tính trên `capital_at_entry` vì SL/TP và risk được set lúc vào lệnh — pnl% là % so với vốn lúc đó (định nghĩa toán học không đổi).
- Nếu `currentCapital !== capital_at_entry` → hiển thị note nhỏ 11px textTertiary: "Vốn lúc vào lệnh: $X · Vốn hiện tại: $Y (do các lệnh khác)" — minh bạch để user hiểu tại sao 2 số khác nhau.

**Edge case:** fetch fail (DB locked) → `currentCapital = null` → preview "Vốn sau lệnh" hiện "—". User vẫn confirm được; `tradeRepo.close()` ghi đúng pnl_amount vào DB, vốn cập nhật khi back về Home (Home refetch on focus).

**Test coverage:** 2 test mới trong `TradeDetail/index.test.tsx`:
1. drift case: currentCapital=$1,060, pnlPct=-3 → vốn sau $1,030 + note hiện
2. no-drift: currentCapital=$1,000, pnlPct=2.5 → vốn sau $1,025 + note ẨN

---

## 2026-05-23 — Phase 7: Trade Detail + Close Trade flow

**Bối cảnh:** Sau Phase 6, lệnh đã được tạo end-to-end nhưng không có cách xem chi tiết hoặc đóng. Cần hoàn thiện vòng đời 1 trade (OPEN → WIN/LOSS/BREAKEVEN).

**Quyết định:**
- **Route `/trade/:id`** dùng `useParams`; click card ở RecentTrades → `navigate(`/trade/${id}`)`. Đổi `TradeRow` từ `<div>` sang `<button>` cho keyboard navigation + ARIA tự nhiên (không cần thêm tabIndex/role).
- **Status WIN/LOSS/BREAKEVEN auto-suy từ `pnl_pct`** trong `tradeRepo.close()`. User chỉ nhập 1 số duy nhất (P&L thực tế %), không cần chọn outcome — giảm friction, tránh sai khớp (dương mà chọn LOSS chẳng hạn).
- **Quick preset Hit TP / Hit SL / Đóng sớm** trong CloseTradeDialog: 95% case user hit đúng SL/TP — 1 click thay vì gõ; "Đóng sớm" chỉ clear input để user tự nhập.
- **Format số tiền có dấu**: `formatSignedAmount` đặt dấu TRƯỚC currency symbol (`-$10.00`, không phải `$-10.00`). `formatAmount` dùng `toLocaleString` trả "-10.00" với minus embedded — phải dùng `Math.abs` rồi prepend sign thủ công.
- **Toast "Đã đóng lệnh"** đơn giản, tự ẩn 2.5s. KHÔNG dùng emoji / celebration messages (vd "🎉 You won!") — đây là journal trading kỷ luật, không phải game; tone neutral để user reflect khách quan kể cả khi lỗ.
- **ChartViewer zoom modal**: click ảnh → fullscreen, click ra ngoài hoặc Esc để đóng. Stop propagation trên `<img>` zoom để click vào ảnh không tự đóng.
- **Ảnh chart KHÔNG xóa khi close trade** — path đã link với DB record, sẽ dùng cho History/Stats về sau. Khác với draft reset (xóa file khi user thay/xóa giữa chừng).
- **Refetch sau close**: dialog gọi `onClosed` → detail screen rerun `load()` để re-render PnLResultCard. Home tự refetch on `focus` (đã có sẵn) khi user back.

**Lý do không tách `WIN/LOSS` chọn manual:**
- Định nghĩa toán học: `pnl_amount > 0 ⇒ WIN`. Cho user override → tạo data inconsistency (LOSS với pnl_amount dương).
- Nếu hệ thống ép logic, schema có thể thêm CHECK constraint trong V2 mà không phải migrate data cũ.

**Trade-off:**
- CloseTradeDialog là modal lồng trong TradeDetail screen (không phải nested route) — đơn giản hơn nhưng URL không reflect dialog state (refresh = đóng dialog). Chấp nhận vì local-first app, không deep-link.
- Toast manual setTimeout thay vì lib (`react-hot-toast`) — chỉ 1 chỗ dùng, lib overhead không xứng. Khi nhiều screen cần toast sẽ refactor.

**Trạng thái dự án sau Phase 7:** Vòng đời 1 trade hoàn chỉnh: Home → 5 bước → Lưu → Detail → Đóng → Home (vốn cập nhật, win rate cập nhật). MVP còn: History (list + filter), Capital (nạp/rút), Stats (charts), Settings (currency / Claude API key).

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
