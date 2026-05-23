/**
 * TypeScript types khớp 1-1 với schema SQLite (src-tauri/migrations/0001_initial.sql).
 * Tên trường giữ snake_case để khớp trực tiếp với row trả về từ `db.select()`.
 * Mọi trường timestamp là number (Unix timestamp, mili-giây).
 *
 * Tham chiếu: .claude/rules/database.md
 */

// ---- Enums (union types) ----

/** Loại giao dịch vốn. */
export type TransactionType = 'deposit' | 'withdraw';

/** Phong cách giao dịch — Step 1. */
export type TradingStyle = 'SMC' | 'ICT' | 'PRICE_ACTION' | 'INDICATOR' | 'MIXED';

/** Xu hướng (dùng cho xu hướng ngày và đa khung thời gian). */
export type Trend = 'UP' | 'DOWN' | 'SIDEWAYS';

/** Quyết định vào lệnh — Step 4. */
export type Decision = 'BUY' | 'SELL' | 'SKIP';

/** Trạng thái lệnh. */
export type TradeStatus = 'OPEN' | 'WIN' | 'LOSS' | 'BREAKEVEN' | 'CANCELED';

/** Tag cảm xúc lúc vào lệnh (V3). */
export type Emotion = 'CALM' | 'FOMO' | 'REVENGE' | 'CONFIDENT';

/** Loại insight do AI tạo (V2). */
export type InsightType = 'WEEKLY_REVIEW' | 'PATTERN' | 'WARNING' | 'STYLE_PROFILE';

/** Đơn vị tiền tệ hỗ trợ. */
export type Currency = 'USD' | 'VND' | 'EUR';

/** Chế độ giao diện. */
export type Theme = 'light' | 'dark' | 'auto';

// ---- Bảng ----

/** Bảng `user_settings` — cấu hình app, luôn có đúng 1 row (id=1). */
export interface UserSettings {
  id: 1;
  currency: Currency;
  default_risk_pct: number;
  claude_api_key: string | null;
  theme: Theme;
  language: string;
  created_at: number;
  updated_at: number;
}

/** Bảng `capital_transactions` — lịch sử nạp/rút vốn. */
export interface CapitalTransaction {
  id: number;
  type: TransactionType;
  amount: number; // luôn dương; `type` quyết định dấu
  note: string | null;
  occurred_at: number;
  created_at: number;
}

/** Bảng `trades` — lệnh giao dịch. */
export interface Trade {
  id: number;

  // Step 1: Phong cách
  style: TradingStyle;

  // Step 2: Xu hướng ngày
  daily_trend: Trend;
  context_note: string | null;

  // Step 3: Đa khung thời gian
  h4_trend: Trend;
  h1_trend: Trend;
  m15_trend: Trend;

  // Step 4: Quyết định
  decision: Decision;
  symbol: string;
  reason: string;
  chart_image_path: string | null;

  // Step 5: Vốn & SL/TP (null khi lệnh SKIP/CANCELED — không vào lệnh)
  capital_at_entry: number;
  sl_pct: number | null;
  tp_pct: number | null;

  // Kết quả (cập nhật sau khi đóng lệnh)
  status: TradeStatus;
  pnl_pct: number | null;
  pnl_amount: number | null;
  closed_at: number | null;
  close_note: string | null;

  // AI analysis (V2)
  ai_quality_score: number | null;
  ai_feedback: string | null;

  // Metadata
  emotion: Emotion | null;
  created_at: number;
  updated_at: number;
}

/** Bảng `ai_insights` — insight AI phân tích định kỳ (V2). */
export interface AIInsight {
  id: number;
  type: InsightType;
  title: string;
  content: string; // Markdown
  trades_analyzed: number | null;
  period_start: number | null;
  period_end: number | null;
  dismissed: number; // SQLite boolean: 0 = hiện, 1 = đã ẩn
  created_at: number;
}
