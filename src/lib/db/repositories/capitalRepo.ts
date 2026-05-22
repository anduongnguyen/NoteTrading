import type { CapitalTransaction, TransactionType } from '@/types/db';
import { getDb } from '../index';

/** Lấy toàn bộ lịch sử nạp/rút vốn, mới nhất trước. */
export async function getAllTransactions(): Promise<CapitalTransaction[]> {
  const db = await getDb();
  return db.select<CapitalTransaction[]>(
    'SELECT * FROM capital_transactions ORDER BY occurred_at DESC',
  );
}

/**
 * Thêm một giao dịch nạp/rút vốn. Trả về id của row mới.
 * @throws nếu amount <= 0.
 */
export async function addTransaction(
  type: TransactionType,
  amount: number,
  note?: string,
): Promise<number> {
  if (amount <= 0) {
    throw new Error('Số tiền giao dịch phải lớn hơn 0');
  }
  const db = await getDb();
  const now = Date.now();
  const { lastInsertId } = await db.execute(
    'INSERT INTO capital_transactions (type, amount, note, occurred_at, created_at) VALUES (?, ?, ?, ?, ?)',
    [type, amount, note ?? null, now, now],
  );
  if (lastInsertId === undefined) {
    throw new Error('INSERT capital_transactions không trả về lastInsertId');
  }
  return lastInsertId;
}

/**
 * Vốn hiện tại = SUM(deposits) − SUM(withdrawals) + SUM(pnl các lệnh đã đóng).
 * Phép tổng hợp do SQLite xử lý — query theo mẫu trong .claude/rules/database.md.
 */
export async function getCurrentCapital(): Promise<number> {
  const db = await getDb();
  const rows = await db.select<{ net_deposits: number; total_pnl: number }[]>(
    `SELECT
       COALESCE(SUM(CASE WHEN type='deposit' THEN amount ELSE -amount END), 0) AS net_deposits,
       COALESCE(
         (SELECT SUM(pnl_amount) FROM trades WHERE status IN ('WIN','LOSS','BREAKEVEN')),
         0
       ) AS total_pnl
     FROM capital_transactions`,
  );
  const row = rows[0] ?? { net_deposits: 0, total_pnl: 0 };
  return row.net_deposits + row.total_pnl;
}
