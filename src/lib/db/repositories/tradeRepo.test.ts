import { beforeEach, describe, expect, test, vi } from 'vitest';

// Mock tauri-plugin-sql (không có Tauri runtime trong test env).
const { mockSelect, mockExecute, mockLoad } = vi.hoisted(() => {
  const select = vi.fn();
  const execute = vi.fn();
  return {
    mockSelect: select,
    mockExecute: execute,
    mockLoad: vi.fn(async () => ({ select, execute })),
  };
});

vi.mock('@tauri-apps/plugin-sql', () => ({
  default: { load: mockLoad },
}));

import { create, getAll, getById } from './tradeRepo';

beforeEach(() => {
  mockSelect.mockReset();
  mockExecute.mockReset();
});

/** Row giả lập từ DB — chart_images là JSON string. */
function makeRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    style: 'SMC',
    daily_trend: 'UP',
    context_note: null,
    h4_trend: 'UP',
    h1_trend: 'UP',
    m15_trend: 'UP',
    decision: 'BUY',
    symbol: 'EURUSD',
    reason: 'test',
    chart_image_path: null,
    chart_images: '[]',
    capital_at_entry: 1000,
    sl_pct: 1,
    tp_pct: 2,
    status: 'OPEN',
    pnl_pct: null,
    pnl_amount: null,
    closed_at: null,
    close_note: null,
    ai_quality_score: null,
    ai_feedback: null,
    emotion: null,
    created_at: 0,
    updated_at: 0,
    ...overrides,
  };
}

describe('tradeRepo — chart_images JSON parse', () => {
  test('chart_images = "[]" → array rỗng', async () => {
    mockSelect.mockResolvedValueOnce([makeRow({ chart_images: '[]' })]);
    const trade = await getById(1);
    expect(trade?.chart_images).toEqual([]);
  });

  test('chart_images = JSON array với 2 path → parse đúng', async () => {
    mockSelect.mockResolvedValueOnce([
      makeRow({ chart_images: JSON.stringify(['/p/a.png', '/p/b.png']) }),
    ]);
    const trade = await getById(1);
    expect(trade?.chart_images).toEqual(['/p/a.png', '/p/b.png']);
  });

  test('chart_images = NULL + chart_image_path cũ → fallback array 1 phần tử (backward compat)', async () => {
    // Edge case: nếu migration 0003 chưa backfill xong, hoặc row cũ; defensive fallback.
    mockSelect.mockResolvedValueOnce([
      makeRow({ chart_images: null, chart_image_path: '/p/legacy.png' }),
    ]);
    const trade = await getById(1);
    expect(trade?.chart_images).toEqual(['/p/legacy.png']);
  });

  test('chart_images = JSON không hợp lệ → []', async () => {
    mockSelect.mockResolvedValueOnce([makeRow({ chart_images: 'not-json' })]);
    const trade = await getById(1);
    expect(trade?.chart_images).toEqual([]);
  });

  test('chart_images parse ra non-array → []', async () => {
    mockSelect.mockResolvedValueOnce([makeRow({ chart_images: '"single-string"' })]);
    const trade = await getById(1);
    expect(trade?.chart_images).toEqual([]);
  });

  test('getAll cũng map đúng JSON array', async () => {
    mockSelect.mockResolvedValueOnce([
      makeRow({ id: 1, chart_images: JSON.stringify(['/p/a.png']) }),
      makeRow({ id: 2, chart_images: '[]' }),
    ]);
    const trades = await getAll();
    expect(trades[0].chart_images).toEqual(['/p/a.png']);
    expect(trades[1].chart_images).toEqual([]);
  });

  test('getById id không tồn tại → null', async () => {
    mockSelect.mockResolvedValueOnce([]);
    expect(await getById(999)).toBeNull();
  });
});

describe('tradeRepo.create — JSON stringify khi ghi DB', () => {
  test('chart_images array 2 phần tử → INSERT với JSON string', async () => {
    mockExecute.mockResolvedValueOnce({ lastInsertId: 42 });
    const id = await create({
      style: 'SMC',
      daily_trend: 'UP',
      h4_trend: 'UP',
      h1_trend: 'UP',
      m15_trend: 'UP',
      decision: 'BUY',
      symbol: 'EURUSD',
      reason: 'test',
      capital_at_entry: 1000,
      sl_pct: 1,
      tp_pct: 2,
      chart_images: ['/p/a.png', '/p/b.png'],
    });
    expect(id).toBe(42);
    // Param index 9 trong INSERT là chart_images (sau symbol, reason)
    const params = mockExecute.mock.calls[0]?.[1] as unknown[];
    expect(params[9]).toBe(JSON.stringify(['/p/a.png', '/p/b.png']));
  });

  test('chart_images undefined → INSERT với "[]"', async () => {
    mockExecute.mockResolvedValueOnce({ lastInsertId: 1 });
    await create({
      style: 'SMC',
      daily_trend: 'UP',
      h4_trend: 'UP',
      h1_trend: 'UP',
      m15_trend: 'UP',
      decision: 'SKIP',
      symbol: 'XAUUSD',
      reason: 'skip',
      capital_at_entry: 1000,
      sl_pct: null,
      tp_pct: null,
    });
    const params = mockExecute.mock.calls[0]?.[1] as unknown[];
    expect(params[9]).toBe('[]');
  });
});
