// Vitest global setup — mở rộng matcher của Testing Library (toBeInTheDocument...).
import '@testing-library/jest-dom/vitest';

// Mock Tauri IPC theo từng test file khi cần, ví dụ:
//   import { mockIPC } from '@tauri-apps/api/mocks';
//   beforeEach(() => mockIPC((cmd) => (cmd === 'get_trades' ? [] : undefined)));
