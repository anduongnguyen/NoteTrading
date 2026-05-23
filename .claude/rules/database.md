---
description: Schema SQLite, migrations, queries cho NoteTrading
paths: src-tauri/src/db/**/*.rs, src/lib/db/**/*.ts, migrations/**/*.sql
---

# Database Rules

## Engine & ORM

- **SQLite** qua `tauri-plugin-sql`
- File DB: `~/AppData/Roaming/NoteTrading/notetrading.db` (Windows)
- KHÔNG dùng ORM nặng — query SQL trực tiếp với prepared statements
- Migration tự động chạy khi app khởi động

## Schema

### `user_settings`
Cấu hình app, có 1 row duy nhất (id=1).

```sql
CREATE TABLE user_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  currency TEXT NOT NULL DEFAULT 'USD',         -- USD, VND, EUR
  default_risk_pct REAL NOT NULL DEFAULT 1.0,   -- % rủi ro mặc định
  claude_api_key TEXT,                          -- Encrypted, có thể null
  theme TEXT NOT NULL DEFAULT 'light',          -- light, dark, auto
  language TEXT NOT NULL DEFAULT 'vi',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
```

### `capital_transactions`
Lịch sử nạp/rút vốn. Vốn hiện tại = SUM(amount) + SUM(trade pnl).

```sql
CREATE TABLE capital_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK (type IN ('deposit', 'withdraw')),
  amount REAL NOT NULL CHECK (amount > 0),      -- Luôn dương, type quyết định dấu
  note TEXT,
  occurred_at INTEGER NOT NULL,                 -- Unix timestamp
  created_at INTEGER NOT NULL
);

CREATE INDEX idx_capital_occurred ON capital_transactions(occurred_at);
```

### `trades`
Lệnh giao dịch — bảng chính.

```sql
CREATE TABLE trades (
  id INTEGER PRIMARY KEY AUTOINCREMENT,

  -- Step 1: Phong cách
  style TEXT NOT NULL CHECK (style IN ('SMC', 'ICT', 'PRICE_ACTION', 'INDICATOR', 'MIXED')),

  -- Step 2: Xu hướng ngày
  daily_trend TEXT NOT NULL CHECK (daily_trend IN ('UP', 'DOWN', 'SIDEWAYS')),
  context_note TEXT,

  -- Step 3: Đa khung TG
  h4_trend TEXT NOT NULL CHECK (h4_trend IN ('UP', 'DOWN', 'SIDEWAYS')),
  h1_trend TEXT NOT NULL CHECK (h1_trend IN ('UP', 'DOWN', 'SIDEWAYS')),
  m15_trend TEXT NOT NULL CHECK (m15_trend IN ('UP', 'DOWN', 'SIDEWAYS')),

  -- Step 4: Quyết định
  decision TEXT NOT NULL CHECK (decision IN ('BUY', 'SELL', 'SKIP')),
  symbol TEXT NOT NULL,                         -- EURUSD, XAUUSD, BTCUSD...
  reason TEXT NOT NULL,                         -- Lý do vào lệnh
  chart_image_path TEXT,                        -- (LEGACY) cột cũ — không đọc từ migration 0003
  chart_images TEXT,                            -- JSON array path ảnh đa khung, ≤4 slot (xem dưới)

  -- Step 5: Vốn & SL/TP (migration 0002: cho phép NULL cho SKIP/CANCELED)
  capital_at_entry REAL NOT NULL,               -- Snapshot vốn lúc vào lệnh
  sl_pct REAL CHECK (sl_pct IS NULL OR sl_pct > 0),
  tp_pct REAL CHECK (tp_pct IS NULL OR tp_pct > 0),

  -- Kết quả (cập nhật sau)
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'WIN', 'LOSS', 'BREAKEVEN', 'CANCELED')),
  pnl_pct REAL,                                 -- % thực tế khi đóng
  pnl_amount REAL,                              -- Số tiền lãi/lỗ
  closed_at INTEGER,
  close_note TEXT,                              -- Ghi chú khi đóng lệnh

  -- AI analysis (V2)
  ai_quality_score INTEGER,                     -- 1-10, do AI đánh giá
  ai_feedback TEXT,                             -- Nhận xét AI

  -- Metadata
  emotion TEXT,                                 -- CALM, FOMO, REVENGE, CONFIDENT
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX idx_trades_created ON trades(created_at DESC);
CREATE INDEX idx_trades_status ON trades(status);
CREATE INDEX idx_trades_style ON trades(style);
CREATE INDEX idx_trades_symbol ON trades(symbol);
```

#### `chart_images` — JSON array đa khung

Cột `chart_images` lưu **JSON string** (cột TEXT) chứa mảng path tuyệt đối các file ảnh chart, **tối đa 4 slot**. Index → label suy ra ở frontend từ constant `CHART_SLOT_LABELS` (xem [src/types/db.ts](../../src/types/db.ts)):

| Index | Label   | Mục đích                           |
|------:|---------|------------------------------------|
| 0     | D1/H4   | Overview xu hướng dài hạn          |
| 1     | H1      | Trung hạn                          |
| 2     | M15     | Entry timing                       |
| 3     | Markup  | Kế hoạch / annotation              |

**Repository contract:**
- `tradeRepo.getById/getAll` parse JSON → `Trade.chart_images: string[]`. JSON không hợp lệ hoặc non-array → fallback `[]`.
- `tradeRepo.create/update` stringify `string[]` → JSON khi ghi DB.
- **Backward compat:** nếu `chart_images IS NULL` và `chart_image_path` (cột legacy) có giá trị → fallback array 1 phần tử. Migration 0003 đã backfill nên trường hợp này hiếm.

**Tại sao không tách 4 cột riêng:**
- Mở rộng số slot trong tương lai (≥4, vd thêm "Trade execution") không cần thêm migration.
- Slot trống chỉ là mảng ngắn hơn, không phải NULL — dễ reasoning hơn.
- Trade-off: không index/query theo từng slot riêng được. OK vì không có usecase đó (ảnh là display-only, không filter/aggregate).

### `ai_insights` (V2)
Lưu các insight AI phân tích định kỳ.

```sql
CREATE TABLE ai_insights (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL,                           -- WEEKLY_REVIEW, PATTERN, WARNING, STYLE_PROFILE
  title TEXT NOT NULL,
  content TEXT NOT NULL,                        -- Markdown
  trades_analyzed INTEGER,                      -- Số lệnh được phân tích
  period_start INTEGER,
  period_end INTEGER,
  dismissed INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
```

## Quy tắc khi sửa schema

1. **MỌI thay đổi schema** phải tạo migration mới trong `src-tauri/migrations/`
2. Đặt tên migration: `NNNN_description.sql` (vd: `0002_add_emotion_field.sql`)
3. **KHÔNG sửa migration đã được release** — luôn tạo migration mới
4. Migration phải REVERSIBLE nếu có thể (có file `.down.sql` đi kèm)
5. Test migration trên DB có data thật trước khi merge

## Query patterns

### Lấy vốn hiện tại

```sql
SELECT
  COALESCE(SUM(CASE WHEN type='deposit' THEN amount ELSE -amount END), 0) AS net_deposits,
  COALESCE((SELECT SUM(pnl_amount) FROM trades WHERE status IN ('WIN','LOSS','BREAKEVEN')), 0) AS total_pnl
FROM capital_transactions;
-- current_capital = net_deposits + total_pnl
```

### Win rate theo phong cách

```sql
SELECT
  style,
  COUNT(*) FILTER (WHERE status='WIN') AS wins,
  COUNT(*) FILTER (WHERE status IN ('WIN','LOSS')) AS total,
  ROUND(100.0 * COUNT(*) FILTER (WHERE status='WIN') / NULLIF(COUNT(*) FILTER (WHERE status IN ('WIN','LOSS')), 0), 1) AS win_rate
FROM trades
WHERE created_at >= ?
GROUP BY style;
```

## Backup & export

- App có chức năng **Export to JSON** — user có thể tự backup
- Format: `notetrading_backup_YYYYMMDD.json`
- Bao gồm: settings, capital_transactions, trades, ai_insights
- Ảnh chart KHÔNG nằm trong JSON — export riêng vào folder `charts/`
