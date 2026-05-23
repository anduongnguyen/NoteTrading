use tauri_plugin_sql::{Migration, MigrationKind};

// Migration SQLite — đăng ký theo thứ tự version tăng dần.
// Mỗi lần thêm migration: tạo file mới trong `migrations/` rồi include thêm vào đây.
fn migrations() -> Vec<Migration> {
    vec![
        Migration {
            version: 1,
            description: "initial schema: user_settings, capital_transactions, trades, ai_insights",
            sql: include_str!("../migrations/0001_initial.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 2,
            description: "allow null sl_pct/tp_pct for SKIP/CANCELED trades",
            sql: include_str!("../migrations/0002_allow_null_sltp_for_skip.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 3,
            description: "add chart_images JSON array column, backfill from chart_image_path",
            sql: include_str!("../migrations/0003_chart_images_array.sql"),
            kind: MigrationKind::Up,
        },
    ]
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:notetrading.db", migrations())
                .build(),
        )
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_os::init())
        .run(tauri::generate_context!())
        .expect("Lỗi khi khởi chạy NoteTrading");
}
