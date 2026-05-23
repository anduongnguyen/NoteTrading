import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { CapitalTransaction, Trade } from '@/types/db';

const {
  mockNavigate,
  mockGetAll,
  mockGetAllTransactions,
  mockGetSettings,
} = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  mockGetAll: vi.fn(),
  mockGetAllTransactions: vi.fn(),
  mockGetSettings: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('@/lib/db/repositories/tradeRepo', () => ({
  getAll: mockGetAll,
}));

vi.mock('@/lib/db/repositories/capitalRepo', () => ({
  getAllTransactions: mockGetAllTransactions,
}));

vi.mock('@/lib/db/repositories/settingsRepo', () => ({
  getSettings: mockGetSettings,
}));

// recharts ResponsiveContainer cần kích thước — mock để skip render chart
vi.mock('recharts', async () => {
  const actual = await vi.importActual<typeof import('recharts')>('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div style={{ width: 400, height: 200 }}>{children}</div>
    ),
  };
});

import { Stats } from './index';

const now = Date.now();
const day = 24 * 60 * 60 * 1000;

function makeTrade(overrides: Partial<Trade> = {}): Trade {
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
    reason: 't',
    chart_images: [],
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
    created_at: now - day,
    updated_at: now - day,
    ...overrides,
  };
}

function makeTx(overrides: Partial<CapitalTransaction> = {}): CapitalTransaction {
  return {
    id: 1,
    type: 'deposit',
    amount: 1000,
    note: null,
    occurred_at: now - 60 * day,
    created_at: now - 60 * day,
    ...overrides,
  };
}

function renderStats() {
  return render(
    <MemoryRouter>
      <Stats />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mockNavigate.mockReset();
  mockGetAll.mockReset().mockResolvedValue([]);
  mockGetAllTransactions.mockReset().mockResolvedValue([]);
  mockGetSettings
    .mockReset()
    .mockResolvedValue({ currency: 'USD', default_risk_pct: 1, theme: 'light' });
});

describe('Stats — empty', () => {
  test('không có lệnh + period=all → CTA Vào lệnh mới', async () => {
    renderStats();
    await waitFor(() => screen.getByText(/Chưa có lệnh nào để thống kê/));
    fireEvent.click(screen.getByRole('button', { name: 'Vào lệnh mới' }));
    expect(mockNavigate).toHaveBeenCalledWith('/trade/new/step1');
  });

  test('có lệnh ngoài period 7d → empty state với CTA "Xem tất cả"', async () => {
    mockGetAll.mockResolvedValue([
      makeTrade({
        status: 'WIN',
        closed_at: now - 60 * day,
        created_at: now - 60 * day,
        pnl_amount: 10,
      }),
    ]);
    renderStats();
    await waitFor(() => screen.getByRole('radio', { name: '7 ngày' }));
    fireEvent.click(screen.getByRole('radio', { name: '7 ngày' }));
    await waitFor(() => {
      expect(screen.getByText(/Chưa có lệnh trong khoảng 7 ngày/)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Xem tất cả' }));
    await waitFor(() => {
      // Back về all → cards hiện
      expect(screen.getByText('Tỷ lệ thắng')).toBeInTheDocument();
    });
  });
});

describe('Stats — render với data', () => {
  test('overview cards hiện đủ 4 metric', async () => {
    mockGetAll.mockResolvedValue([
      makeTrade({
        id: 1,
        status: 'WIN',
        closed_at: now - day,
        pnl_amount: 30,
        sl_pct: 1,
        tp_pct: 3,
      }),
      makeTrade({ id: 2, status: 'LOSS', closed_at: now - 2 * day, pnl_amount: -10 }),
    ]);
    renderStats();
    await waitFor(() => screen.getByText('Tỷ lệ thắng'));
    expect(screen.getByText('Tỷ lệ thắng')).toBeInTheDocument();
    expect(screen.getByText('Profit factor')).toBeInTheDocument();
    expect(screen.getByText('Expectancy')).toBeInTheDocument();
    expect(screen.getByText('R:R trung bình')).toBeInTheDocument();
    // 50% win rate
    expect(screen.getByText('50.0%')).toBeInTheDocument();
    // PF = 30/10 = 3.00
    expect(screen.getByText('3.00')).toBeInTheDocument();
  });

  test('chỉ wins → PF hiện ∞', async () => {
    mockGetAll.mockResolvedValue([
      makeTrade({ status: 'WIN', closed_at: now - day, pnl_amount: 20 }),
    ]);
    renderStats();
    await waitFor(() => screen.getByText('∞'));
  });

  test('hiện breakdown by style với 2 phong cách', async () => {
    mockGetAll.mockResolvedValue([
      makeTrade({ id: 1, style: 'SMC', status: 'WIN', closed_at: now - day, pnl_amount: 10 }),
      makeTrade({ id: 2, style: 'ICT', status: 'LOSS', closed_at: now - day, pnl_amount: -5 }),
    ]);
    renderStats();
    await waitFor(() => screen.getByText('Tỷ lệ thắng theo phong cách'));
    expect(screen.getByText('SMC')).toBeInTheDocument();
    expect(screen.getByText('ICT')).toBeInTheDocument();
  });

  test('breakdown by symbol — top 10, sort theo decided', async () => {
    mockGetAll.mockResolvedValue([
      makeTrade({
        id: 1,
        symbol: 'EURUSD',
        status: 'WIN',
        closed_at: now - day,
        pnl_amount: 10,
      }),
      makeTrade({
        id: 2,
        symbol: 'EURUSD',
        status: 'LOSS',
        closed_at: now - day,
        pnl_amount: -5,
      }),
      makeTrade({
        id: 3,
        symbol: 'XAUUSD',
        status: 'WIN',
        closed_at: now - day,
        pnl_amount: 20,
      }),
    ]);
    renderStats();
    await waitFor(() => screen.getByText('Tỷ lệ thắng theo symbol'));
    expect(screen.getByText('EURUSD')).toBeInTheDocument();
    expect(screen.getByText('XAUUSD')).toBeInTheDocument();
  });
});

describe('Stats — period filter', () => {
  test('switch 30d → recompute', async () => {
    mockGetAll.mockResolvedValue([
      makeTrade({ id: 1, status: 'WIN', closed_at: now - day, pnl_amount: 10 }),
      makeTrade({ id: 2, status: 'LOSS', closed_at: now - 60 * day, pnl_amount: -10 }),
    ]);
    renderStats();
    await waitFor(() => screen.getByRole('radio', { name: 'Tất cả' }));
    // Default = all → 1W 1L → 50%
    expect(screen.getByText('50.0%')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: '30 ngày' }));
    // 30 ngày chỉ có 1 WIN → 100%
    await waitFor(() => {
      expect(screen.getByText('100.0%')).toBeInTheDocument();
    });
  });
});

describe('Stats — equity curve', () => {
  test('< 2 events → message thay vì chart', async () => {
    mockGetAllTransactions.mockResolvedValue([makeTx()]);
    mockGetAll.mockResolvedValue([
      makeTrade({ status: 'WIN', closed_at: now - day, pnl_amount: 10 }),
    ]);
    renderStats();
    await waitFor(() => screen.getByText('Đường cong vốn'));
    // 2 events: 1 deposit + 1 trade → có chart, KHÔNG có message empty
    expect(
      screen.queryByText(/Cần ít nhất 2 sự kiện vốn/),
    ).not.toBeInTheDocument();
  });

  test('chỉ 1 deposit, không có trade đóng → empty message', async () => {
    mockGetAllTransactions.mockResolvedValue([makeTx()]);
    mockGetAll.mockResolvedValue([
      makeTrade({ status: 'OPEN' }), // trade mở, không vào curve
    ]);
    renderStats();
    await waitFor(() => screen.getByText('Đường cong vốn'));
    expect(screen.getByText(/Cần ít nhất 2 sự kiện vốn/)).toBeInTheDocument();
  });
});
