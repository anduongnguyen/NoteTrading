-- Migration 0002: cho phép sl_pct/tp_pct = NULL khi lệnh SKIP/CANCELED.
--
-- Lý do: schema 0001 yêu cầu sl_pct/tp_pct NOT NULL với CHECK > 0, nhưng lệnh SKIP
-- (user chỉ ghi nhật ký quyết định không vào lệnh) không có SL/TP. Đổi sang:
--   - bỏ NOT NULL
--   - CHECK (val IS NULL OR val > 0) — vẫn cấm số 0 hoặc âm, nhưng cho phép NULL
--
-- SQLite không hỗ trợ ALTER COLUMN → phải dùng pattern recreate-table-and-rename.
-- Column order giữ y nguyên schema 0001 nên `INSERT ... SELECT *` map đúng.

CREATE TABLE trades_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,

  style TEXT NOT NULL CHECK (style IN ('SMC', 'ICT', 'PRICE_ACTION', 'INDICATOR', 'MIXED')),

  daily_trend TEXT NOT NULL CHECK (daily_trend IN ('UP', 'DOWN', 'SIDEWAYS')),
  context_note TEXT,

  h4_trend TEXT NOT NULL CHECK (h4_trend IN ('UP', 'DOWN', 'SIDEWAYS')),
  h1_trend TEXT NOT NULL CHECK (h1_trend IN ('UP', 'DOWN', 'SIDEWAYS')),
  m15_trend TEXT NOT NULL CHECK (m15_trend IN ('UP', 'DOWN', 'SIDEWAYS')),

  decision TEXT NOT NULL CHECK (decision IN ('BUY', 'SELL', 'SKIP')),
  symbol TEXT NOT NULL,
  reason TEXT NOT NULL,
  chart_image_path TEXT,

  capital_at_entry REAL NOT NULL,
  sl_pct REAL CHECK (sl_pct IS NULL OR sl_pct > 0),
  tp_pct REAL CHECK (tp_pct IS NULL OR tp_pct > 0),

  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'WIN', 'LOSS', 'BREAKEVEN', 'CANCELED')),
  pnl_pct REAL,
  pnl_amount REAL,
  closed_at INTEGER,
  close_note TEXT,

  ai_quality_score INTEGER,
  ai_feedback TEXT,

  emotion TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

INSERT INTO trades_new SELECT * FROM trades;

DROP TABLE trades;

ALTER TABLE trades_new RENAME TO trades;

-- Recreate indexes (DROP TABLE đã xoá chúng)
CREATE INDEX IF NOT EXISTS idx_trades_created ON trades(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_trades_status ON trades(status);
CREATE INDEX IF NOT EXISTS idx_trades_style ON trades(style);
CREATE INDEX IF NOT EXISTS idx_trades_symbol ON trades(symbol);
