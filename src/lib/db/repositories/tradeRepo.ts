import Decimal from 'decimal.js';
import type { Trade, TradeStatus, TradingStyle } from '@/types/db';
import { getDb } from '../index';

/**
 * Row trả về từ DB — `chart_images` là JSON string (cột TEXT). Cột legacy
 * `chart_image_path` vẫn còn trong schema nhưng code mới không đọc nữa.
 */
type TradeRow = Omit<Trade, 'chart_images'> & {
  chart_images: string | null;
  chart_image_path?: string | null;
};

/** Parse JSON `chart_images` an toàn; fallback `chart_image_path` cũ; cuối cùng []. */
function parseChartImages(row: TradeRow): string[] {
  if (row.chart_images) {
    try {
      const parsed: unknown = JSON.parse(row.chart_images);
      if (Array.isArray(parsed)) {
        return parsed.filter((p): p is string => typeof p === 'string' && p !== '');
      }
    } catch {
      // fall through
    }
  }
  // Fallback legacy: trade cũ trước migration 0003 (defensive — migration đã backfill).
  if (row.chart_image_path) return [row.chart_image_path];
  return [];
}

/** Map row DB → Trade (parse JSON). */
function toTrade(row: TradeRow): Trade {
  const { chart_image_path: _legacy, chart_images: _raw, ...rest } = row;
  void _legacy;
  void _raw;
  return { ...rest, chart_images: parseChartImages(row) };
}

/** Bộ lọc cho danh sách lệnh. */
export interface TradeFilter {
  status?: TradeStatus;
  style?: TradingStyle;
  symbol?: string;
  fromDate?: number; // lọc theo created_at >= fromDate
  toDate?: number; // lọc theo created_at <= toDate
  limit?: number; // giới hạn số row trả về
}

/**
 * Dữ liệu cần thiết để tạo lệnh mới (Step 1-5), trước khi có kết quả.
 *
 * - `sl_pct`/`tp_pct` cho phép `null` — dùng cho lệnh SKIP (không vào lệnh).
 * - `status` optional, mặc định 'OPEN'. Truyền 'CANCELED' khi SKIP.
 */
export type NewTrade = Pick<
  Trade,
  | 'style'
  | 'daily_trend'
  | 'h4_trend'
  | 'h1_trend'
  | 'm15_trend'
  | 'decision'
  | 'symbol'
  | 'reason'
  | 'capital_at_entry'
  | 'sl_pct'
  | 'tp_pct'
> &
  Partial<Pick<Trade, 'context_note' | 'chart_images' | 'emotion' | 'status'>>;

/** Thống kê tổng hợp lệnh. */
export interface TradeStats {
  total: number;
  open: number;
  wins: number;
  losses: number;
  decided: number; // wins + losses (loại trừ OPEN, BREAKEVEN, CANCELED)
}

/** Các cột `trades` được phép cập nhật — whitelist chặn injection qua tên cột. */
const UPDATABLE_COLUMNS = new Set<string>([
  'style',
  'daily_trend',
  'context_note',
  'h4_trend',
  'h1_trend',
  'm15_trend',
  'decision',
  'symbol',
  'reason',
  'chart_images',
  'capital_at_entry',
  'sl_pct',
  'tp_pct',
  'status',
  'pnl_pct',
  'pnl_amount',
  'closed_at',
  'close_note',
  'ai_quality_score',
  'ai_feedback',
  'emotion',
]);

/** Lấy danh sách lệnh (mới nhất trước), tùy chọn lọc + giới hạn. */
export async function getAll(filter?: TradeFilter): Promise<Trade[]> {
  const db = await getDb();
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filter?.status) {
    conditions.push('status = ?');
    params.push(filter.status);
  }
  if (filter?.style) {
    conditions.push('style = ?');
    params.push(filter.style);
  }
  if (filter?.symbol) {
    // LIKE % % — partial match (case-insensitive vì symbol luôn UPPERCASE ở Step 4)
    conditions.push('symbol LIKE ?');
    params.push(`%${filter.symbol}%`);
  }
  if (filter?.fromDate !== undefined) {
    conditions.push('created_at >= ?');
    params.push(filter.fromDate);
  }
  if (filter?.toDate !== undefined) {
    conditions.push('created_at <= ?');
    params.push(filter.toDate);
  }

  const where = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
  const limitClause = filter?.limit !== undefined ? ' LIMIT ?' : '';
  if (filter?.limit !== undefined) {
    params.push(filter.limit);
  }
  const rows = await db.select<TradeRow[]>(
    `SELECT * FROM trades${where} ORDER BY created_at DESC${limitClause}`,
    params,
  );
  return rows.map(toTrade);
}

/** Lấy một lệnh theo id, trả về null nếu không tồn tại. */
export async function getById(id: number): Promise<Trade | null> {
  const db = await getDb();
  const rows = await db.select<TradeRow[]>('SELECT * FROM trades WHERE id = ?', [id]);
  return rows[0] ? toTrade(rows[0]) : null;
}

/**
 * Tổng hợp số liệu lệnh — chạy aggregation bên SQLite để nhanh kể cả 10k lệnh.
 * Tham chiếu: .claude/rules/database.md, .claude/rules/tauri-build.md (perf < 50ms / 10k).
 */
export async function getStats(): Promise<TradeStats> {
  const db = await getDb();
  const rows = await db.select<
    { total: number; open: number; wins: number; losses: number }[]
  >(
    `SELECT
       COUNT(*) AS total,
       COUNT(CASE WHEN status = 'OPEN' THEN 1 END) AS open,
       COUNT(CASE WHEN status = 'WIN' THEN 1 END) AS wins,
       COUNT(CASE WHEN status = 'LOSS' THEN 1 END) AS losses
     FROM trades`,
  );
  const row = rows[0] ?? { total: 0, open: 0, wins: 0, losses: 0 };
  return {
    total: row.total,
    open: row.open,
    wins: row.wins,
    losses: row.losses,
    decided: row.wins + row.losses,
  };
}

/** Tạo lệnh mới. Status mặc định 'OPEN' (truyền 'CANCELED' cho SKIP). Trả về id. */
export async function create(trade: NewTrade): Promise<number> {
  const db = await getDb();
  const now = Date.now();
  const status = trade.status ?? 'OPEN';
  const chartImagesJson = JSON.stringify(trade.chart_images ?? []);
  const { lastInsertId } = await db.execute(
    `INSERT INTO trades (
       style, daily_trend, context_note,
       h4_trend, h1_trend, m15_trend,
       decision, symbol, reason, chart_images,
       capital_at_entry, sl_pct, tp_pct,
       emotion, status, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      trade.style,
      trade.daily_trend,
      trade.context_note ?? null,
      trade.h4_trend,
      trade.h1_trend,
      trade.m15_trend,
      trade.decision,
      trade.symbol,
      trade.reason,
      chartImagesJson,
      trade.capital_at_entry,
      trade.sl_pct,
      trade.tp_pct,
      trade.emotion ?? null,
      status,
      now,
      now,
    ],
  );
  if (lastInsertId === undefined) {
    throw new Error('INSERT trades không trả về lastInsertId');
  }
  return lastInsertId;
}

/**
 * Cập nhật một phần các trường của lệnh. `updated_at` set tự động.
 * Chỉ các cột trong whitelist được áp dụng.
 */
export async function update(id: number, partial: Partial<Trade>): Promise<void> {
  const entries: [string, unknown][] = Object.entries(partial).filter(([key]) =>
    UPDATABLE_COLUMNS.has(key),
  );
  if (entries.length === 0) return;

  const db = await getDb();
  const setClause = entries.map(([key]) => `${key} = ?`).join(', ');
  const values = entries.map(([key, value]) =>
    // chart_images là array trong type → serialize JSON khi ghi DB
    key === 'chart_images' ? JSON.stringify(value ?? []) : value,
  );
  await db.execute(`UPDATE trades SET ${setClause}, updated_at = ? WHERE id = ?`, [
    ...values,
    Date.now(),
    id,
  ]);
}

/**
 * Đóng lệnh: chuyển status OPEN → WIN/LOSS/BREAKEVEN dựa trên pnlPct thực tế.
 * pnl_amount = capital_at_entry * pnlPct / 100 (tính bằng decimal.js để tránh sai số).
 * Tham chiếu: .claude/rules/trading-logic.md (mục "Đóng lệnh").
 *
 * @throws nếu lệnh không tồn tại hoặc đã đóng trước đó.
 */
export async function close(id: number, pnlPct: number, note?: string): Promise<void> {
  const trade = await getById(id);
  if (!trade) {
    throw new Error(`Không tìm thấy lệnh id=${id}`);
  }
  if (trade.status !== 'OPEN') {
    throw new Error(`Lệnh id=${id} đã đóng trước đó (status=${trade.status})`);
  }

  const status: TradeStatus = pnlPct > 0 ? 'WIN' : pnlPct < 0 ? 'LOSS' : 'BREAKEVEN';
  const pnlAmount = new Decimal(trade.capital_at_entry).mul(pnlPct).div(100).toNumber();
  const now = Date.now();

  const db = await getDb();
  await db.execute(
    `UPDATE trades
       SET status = ?, pnl_pct = ?, pnl_amount = ?, closed_at = ?, close_note = ?, updated_at = ?
     WHERE id = ?`,
    [status, pnlPct, pnlAmount, now, note ?? null, now, id],
  );
}
