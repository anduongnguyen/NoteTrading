import Database from '@tauri-apps/plugin-sql';

/**
 * Connection string SQLite. Tauri tự resolve thành file thật trong thư mục
 * AppData của app (Windows: %APPDATA%\com.notetrading.app\notetrading.db).
 *
 * QUAN TRỌNG: phải KHỚP với chuỗi đã đăng ký migration trong
 * src-tauri/src/lib.rs (`add_migrations("sqlite:notetrading.db", ...)`),
 * nếu không migration sẽ không chạy.
 */
const DB_URL = 'sqlite:notetrading.db';

let instance: Database | null = null;
let loading: Promise<Database> | null = null;

/**
 * Trả về instance Database singleton.
 *
 * Lần gọi đầu tiên mở kết nối; `tauri-plugin-sql` tự động chạy mọi migration
 * chưa áp dụng (0001_initial.sql...) trước khi promise resolve. Các lần sau
 * trả về cùng một instance đã cache.
 */
export async function getDb(): Promise<Database> {
  if (instance) return instance;

  if (!loading) {
    loading = Database.load(DB_URL)
      .then((db) => {
        instance = db;
        return db;
      })
      .catch((err: unknown) => {
        loading = null; // cho phép thử lại ở lần gọi sau nếu lần này lỗi
        throw err;
      });
  }

  return loading;
}

/** Đóng kết nối DB (dùng khi thoát app hoặc trong test). */
export async function closeDb(): Promise<void> {
  if (instance) {
    await instance.close();
    instance = null;
    loading = null;
  }
}
