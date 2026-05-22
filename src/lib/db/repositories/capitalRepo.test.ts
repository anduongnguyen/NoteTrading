import { beforeEach, describe, expect, test, vi } from 'vitest';

// Không có Tauri runtime trong môi trường test → mock @tauri-apps/plugin-sql.
// vi.hoisted() để các mock fn có sẵn khi vi.mock được hoist lên đầu file.
const { mockSelect, mockLoad } = vi.hoisted(() => {
  const select = vi.fn();
  const execute = vi.fn();
  return {
    mockSelect: select,
    mockLoad: vi.fn(async () => ({ select, execute })),
  };
});

vi.mock('@tauri-apps/plugin-sql', () => ({
  default: { load: mockLoad },
}));

// Import sau khi mock đã được đăng ký.
import { addTransaction, getCurrentCapital } from './capitalRepo';

beforeEach(() => {
  mockSelect.mockReset();
});

describe('getCurrentCapital', () => {
  test('chỉ có deposit → trả về tổng nạp', async () => {
    mockSelect.mockResolvedValueOnce([{ net_deposits: 1000, total_pnl: 0 }]);
    expect(await getCurrentCapital()).toBe(1000);
  });

  test('có deposit và withdraw → đã trừ phần rút', async () => {
    // Nạp 1000, rút 300 → net_deposits = 700 (SQL CASE WHEN xử lý phép trừ).
    mockSelect.mockResolvedValueOnce([{ net_deposits: 700, total_pnl: 0 }]);
    expect(await getCurrentCapital()).toBe(700);
  });

  test('có thêm pnl lệnh đã đóng → cộng lãi', async () => {
    // net_deposits 700 + tổng pnl các lệnh WIN/LOSS/BREAKEVEN = 150.
    mockSelect.mockResolvedValueOnce([{ net_deposits: 700, total_pnl: 150 }]);
    expect(await getCurrentCapital()).toBe(850);
  });

  test('pnl âm (lệnh thua) → giảm vốn', async () => {
    mockSelect.mockResolvedValueOnce([{ net_deposits: 1000, total_pnl: -120 }]);
    expect(await getCurrentCapital()).toBe(880);
  });

  test('DB rỗng → trả về 0', async () => {
    mockSelect.mockResolvedValueOnce([{ net_deposits: 0, total_pnl: 0 }]);
    expect(await getCurrentCapital()).toBe(0);
  });

  test('gửi đúng câu query tổng hợp theo database.md', async () => {
    mockSelect.mockResolvedValueOnce([{ net_deposits: 0, total_pnl: 0 }]);
    await getCurrentCapital();
    const sql = String(mockSelect.mock.calls[0]?.[0]);
    expect(sql).toContain("type='deposit'");
    expect(sql).toContain('pnl_amount');
    expect(sql).toContain("status IN ('WIN','LOSS','BREAKEVEN')");
  });
});

describe('addTransaction', () => {
  test('ném lỗi khi amount = 0', async () => {
    await expect(addTransaction('deposit', 0)).rejects.toThrow();
  });

  test('ném lỗi khi amount âm', async () => {
    await expect(addTransaction('withdraw', -50)).rejects.toThrow();
  });
});
