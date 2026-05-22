import type { UserSettings } from '@/types/db';
import { getDb } from '../index';

/** Các cột `user_settings` được phép cập nhật — whitelist chặn injection qua tên cột. */
const UPDATABLE_COLUMNS = new Set<string>([
  'currency',
  'default_risk_pct',
  'claude_api_key',
  'theme',
  'language',
]);

/** Lấy cấu hình app (luôn là row id=1). */
export async function getSettings(): Promise<UserSettings> {
  const db = await getDb();
  const rows = await db.select<UserSettings[]>('SELECT * FROM user_settings WHERE id = 1');
  const settings = rows[0];
  if (!settings) {
    throw new Error('Không tìm thấy row user_settings (id=1) — DB chưa khởi tạo đúng');
  }
  return settings;
}

/**
 * Cập nhật một phần cấu hình. `updated_at` được set tự động.
 * Bỏ qua nếu `partial` rỗng hoặc không chứa cột hợp lệ.
 */
export async function updateSettings(
  partial: Partial<Omit<UserSettings, 'id' | 'created_at' | 'updated_at'>>,
): Promise<void> {
  const entries: [string, unknown][] = Object.entries(partial).filter(([key]) =>
    UPDATABLE_COLUMNS.has(key),
  );
  if (entries.length === 0) return;

  const db = await getDb();
  const setClause = entries.map(([key]) => `${key} = ?`).join(', ');
  const values = entries.map(([, value]) => value);
  await db.execute(`UPDATE user_settings SET ${setClause}, updated_at = ? WHERE id = 1`, [
    ...values,
    Date.now(),
  ]);
}
