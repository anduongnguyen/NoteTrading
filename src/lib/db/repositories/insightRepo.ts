import type { AIInsight } from '@/types/db';
import { getDb } from '../index';

/** Dữ liệu để tạo insight mới (`dismissed` và `created_at` set tự động). */
export type NewInsight = Pick<
  AIInsight,
  'type' | 'title' | 'content' | 'trades_analyzed' | 'period_start' | 'period_end'
>;

/** Lấy các insight gần đây nhất, chỉ những cái chưa bị ẩn. */
export async function getRecent(limit = 20): Promise<AIInsight[]> {
  const db = await getDb();
  return db.select<AIInsight[]>(
    'SELECT * FROM ai_insights WHERE dismissed = 0 ORDER BY created_at DESC LIMIT ?',
    [limit],
  );
}

/** Tạo một insight mới. Trả về id của row. */
export async function create(insight: NewInsight): Promise<number> {
  const db = await getDb();
  const { lastInsertId } = await db.execute(
    `INSERT INTO ai_insights
       (type, title, content, trades_analyzed, period_start, period_end, dismissed, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
    [
      insight.type,
      insight.title,
      insight.content,
      insight.trades_analyzed ?? null,
      insight.period_start ?? null,
      insight.period_end ?? null,
      Date.now(),
    ],
  );
  if (lastInsertId === undefined) {
    throw new Error('INSERT ai_insights không trả về lastInsertId');
  }
  return lastInsertId;
}

/** Ẩn một insight (đánh dấu dismissed = 1). */
export async function dismiss(id: number): Promise<void> {
  const db = await getDb();
  await db.execute('UPDATE ai_insights SET dismissed = 1 WHERE id = ?', [id]);
}
