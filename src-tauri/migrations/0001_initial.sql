-- Migration 0001: Schema khởi tạo NoteTrading
-- Tạo 4 bảng: user_settings, capital_transactions, trades, ai_insights.
-- Tham chiếu: .claude/rules/database.md
-- Lưu ý: mọi cột timestamp là Unix timestamp tính bằng mili-giây (khớp Date.now() ở frontend).

-- Cấu hình app — chỉ có đúng 1 row (id = 1).
CREATE TABLE IF NOT EXISTS user_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  currency TEXT NOT NULL DEFAULT 'USD',           -- USD, VND, EUR
  default_risk_pct REAL NOT NULL DEFAULT 1.0,     -- % rủi ro mặc định
  claude_api_key TEXT,                            -- Encrypted, có thể null
  theme TEXT NOT NULL DEFAULT 'light',            -- light, dark, auto
  language TEXT NOT NULL DEFAULT 'vi',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Lịch sử nạp/rút vốn. Vốn hiện tại = SUM(amount theo type) + SUM(trade pnl).
CREATE TABLE IF NOT EXISTS capital_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK (type IN ('deposit', 'withdraw')),
  amount REAL NOT NULL CHECK (amount > 0),        -- Luôn dương, type quyết định dấu
  note TEXT,
  occurred_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_capital_occurred ON capital_transactions(occurred_at);

-- Lệnh giao dịch — bảng chính.
CREATE TABLE IF NOT EXISTS trades (
  id INTEGER PRIMARY KEY AUTOINCREMENT,

  -- Step 1: Phong cách
  style TEXT NOT NULL CHECK (style IN ('SMC', 'ICT', 'PRICE_ACTION', 'INDICATOR', 'MIXED')),

  -- Step 2: Xu hướng ngày
  daily_trend TEXT NOT NULL CHECK (daily_trend IN ('UP', 'DOWN', 'SIDEWAYS')),
  context_note TEXT,

  -- Step 3: Đa khung thời gian
  h4_trend TEXT NOT NULL CHECK (h4_trend IN ('UP', 'DOWN', 'SIDEWAYS')),
  h1_trend TEXT NOT NULL CHECK (h1_trend IN ('UP', 'DOWN', 'SIDEWAYS')),
  m15_trend TEXT NOT NULL CHECK (m15_trend IN ('UP', 'DOWN', 'SIDEWAYS')),

  -- Step 4: Quyết định
  decision TEXT NOT NULL CHECK (decision IN ('BUY', 'SELL', 'SKIP')),
  symbol TEXT NOT NULL,                           -- EURUSD, XAUUSD, BTCUSD...
  reason TEXT NOT NULL,                           -- Lý do vào lệnh
  chart_image_path TEXT,                          -- Path đến file ảnh local

  -- Step 5: Vốn & SL/TP
  capital_at_entry REAL NOT NULL,                 -- Snapshot vốn lúc vào lệnh
  sl_pct REAL NOT NULL CHECK (sl_pct > 0),
  tp_pct REAL NOT NULL CHECK (tp_pct > 0),

  -- Kết quả (cập nhật sau khi đóng lệnh)
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'WIN', 'LOSS', 'BREAKEVEN', 'CANCELED')),
  pnl_pct REAL,                                   -- % thực tế khi đóng
  pnl_amount REAL,                                -- Số tiền lãi/lỗ
  closed_at INTEGER,
  close_note TEXT,                                -- Ghi chú khi đóng lệnh

  -- AI analysis (V2)
  ai_quality_score INTEGER,                       -- 1-10, do AI đánh giá
  ai_feedback TEXT,                               -- Nhận xét AI

  -- Metadata
  emotion TEXT,                                   -- CALM, FOMO, REVENGE, CONFIDENT
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_trades_created ON trades(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_trades_status ON trades(status);
CREATE INDEX IF NOT EXISTS idx_trades_style ON trades(style);
CREATE INDEX IF NOT EXISTS idx_trades_symbol ON trades(symbol);

-- Insight do AI phân tích định kỳ (V2).
CREATE TABLE IF NOT EXISTS ai_insights (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL,                             -- WEEKLY_REVIEW, PATTERN, WARNING, STYLE_PROFILE
  title TEXT NOT NULL,
  content TEXT NOT NULL,                          -- Markdown
  trades_analyzed INTEGER,                        -- Số lệnh được phân tích
  period_start INTEGER,
  period_end INTEGER,
  dismissed INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

-- Seed row cấu hình mặc định (id = 1).
INSERT OR IGNORE INTO user_settings (id, currency, default_risk_pct, theme, language, created_at, updated_at)
VALUES (
  1, 'USD', 1.0, 'light', 'vi',
  CAST(strftime('%s', 'now') AS INTEGER) * 1000,
  CAST(strftime('%s', 'now') AS INTEGER) * 1000
);
