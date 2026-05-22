// Ngăn cửa sổ console phụ hiện ra trên Windows ở bản release — KHÔNG xoá dòng này.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    notetrading_lib::run()
}
