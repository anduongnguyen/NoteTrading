import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Cấu hình Vite + Vitest cho NoteTrading (chạy bên trong Tauri).
// Tham chiếu: .claude/rules/tauri-build.md
export default defineConfig({
  plugins: [react()],

  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },

  // Tauri: không xoá màn hình để giữ log của Rust
  clearScreen: false,

  server: {
    // devUrl trong tauri.conf.json trỏ đúng port này
    port: 5173,
    strictPort: true,
    watch: {
      // Không watch thư mục Rust để tránh reload thừa
      ignored: ['**/src-tauri/**'],
    },
  },

  // Cấu hình Vitest
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
