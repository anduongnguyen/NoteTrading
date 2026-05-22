import { getDb } from './index';
import { getAllTransactions } from './repositories/capitalRepo';

export interface InitResult {
  /** true nếu user chưa nạp vốn ban đầu — App nên điều hướng tới Onboarding. */
  isFirstRun: boolean;
}

/** Đảm bảo tồn tại row cấu hình mặc định (id=1). Idempotent (INSERT OR IGNORE). */
async function ensureDefaultSettings(): Promise<void> {
  const db = await getDb();
  const now = Date.now();
  await db.execute(
    `INSERT OR IGNORE INTO user_settings
       (id, currency, default_risk_pct, theme, language, created_at, updated_at)
     VALUES (1, 'USD', 1.0, 'light', 'vi', ?, ?)`,
    [now, now],
  );
}

/**
 * Khởi tạo app khi mở:
 * 1. Mở kết nối DB — `getDb()` trigger `tauri-plugin-sql` chạy migration 0001.
 * 2. Đảm bảo có row cấu hình mặc định.
 * 3. Xác định đây có phải lần chạy đầu tiên không (chưa có giao dịch vốn nào).
 */
export async function initializeApp(): Promise<InitResult> {
  await getDb();
  await ensureDefaultSettings();

  // Lần chạy đầu = chưa nạp vốn ban đầu (Onboarding chưa hoàn tất).
  const transactions = await getAllTransactions();
  return { isFirstRun: transactions.length === 0 };
}
