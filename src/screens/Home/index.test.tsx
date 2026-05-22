import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { Trade } from '@/types/db';
import type { HomeData, UseHomeDataResult } from './hooks/useHomeData';

// Mock useNavigate để spy navigation, useHomeData để inject data.
const { mockNavigate, mockUseHomeData } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  mockUseHomeData: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('./hooks/useHomeData', () => ({
  useHomeData: () => mockUseHomeData() as UseHomeDataResult,
}));

import { Home } from './index';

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
    reason: 'Test',
    chart_image_path: null,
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
    created_at: Date.UTC(2026, 4, 23, 12),
    updated_at: Date.UTC(2026, 4, 23, 12),
    ...overrides,
  };
}

function makeData(overrides: Partial<HomeData> = {}): HomeData {
  return {
    currency: 'USD',
    currencyConfig: { symbol: '$', locale: 'en-US', fractionDigits: 2 },
    currentCapital: 1000,
    netDeposits: 1000,
    pnlPct: null,
    firstDeposit: { amount: 1000, date: Date.UTC(2026, 4, 23, 12) },
    winRate: null,
    totalTrades: 0,
    openTrades: 0,
    wins: 0,
    decided: 0,
    recentTrades: [],
    ...overrides,
  };
}

function renderHome() {
  return render(
    <MemoryRouter>
      <Home />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mockNavigate.mockReset();
  mockUseHomeData.mockReset().mockReturnValue({
    data: makeData(),
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  });
});

describe('Home', () => {
  test('render với mock data — hiển thị vốn và label', () => {
    renderHome();
    expect(screen.getByText('Vốn hiện tại')).toBeInTheDocument();
    // "$1,000.00" xuất hiện ở cả banner và dòng "Vốn gốc" → kiểm tra cả 2 cùng có mặt
    expect(screen.getAllByText(/\$1,000\.00/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Vốn gốc:/)).toBeInTheDocument();
    expect(screen.getByText('Tỷ lệ thắng')).toBeInTheDocument();
    expect(screen.getByText('Tổng lệnh')).toBeInTheDocument();
  });

  test('empty state khi chưa có lệnh nào', () => {
    renderHome();
    expect(screen.getByText(/Chưa có lệnh nào/)).toBeInTheDocument();
  });

  test('win rate hiển thị "—" khi chưa có lệnh decided', () => {
    renderHome();
    expect(screen.getByText('—')).toBeInTheDocument();
  });

  test('click Nạp navigate /capital với action=deposit', () => {
    renderHome();
    fireEvent.click(screen.getByRole('button', { name: /Nạp/ }));
    expect(mockNavigate).toHaveBeenCalledWith('/capital', { state: { action: 'deposit' } });
  });

  test('click Rút navigate /capital với action=withdraw', () => {
    renderHome();
    fireEvent.click(screen.getByRole('button', { name: /Rút/ }));
    expect(mockNavigate).toHaveBeenCalledWith('/capital', { state: { action: 'withdraw' } });
  });

  test('click "Vào lệnh mới" navigate /trade/new/step1', () => {
    renderHome();
    fireEvent.click(screen.getByRole('button', { name: /Vào lệnh mới/ }));
    expect(mockNavigate).toHaveBeenCalledWith('/trade/new/step1');
  });

  test('click Cài đặt navigate /settings', () => {
    renderHome();
    fireEvent.click(screen.getByRole('button', { name: 'Cài đặt' }));
    expect(mockNavigate).toHaveBeenCalledWith('/settings');
  });

  test('hiển thị "Xem tất cả" khi tổng > 3 lệnh', () => {
    mockUseHomeData.mockReturnValue({
      data: makeData({
        totalTrades: 5,
        openTrades: 2,
        recentTrades: [makeTrade({ id: 1 }), makeTrade({ id: 2 }), makeTrade({ id: 3 })],
      }),
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    renderHome();
    expect(screen.getByRole('button', { name: /Xem tất cả/ })).toBeInTheDocument();
  });

  test('hiển thị PnL pill khi có lệnh đã đóng', () => {
    mockUseHomeData.mockReturnValue({
      data: makeData({
        currentCapital: 1100,
        pnlPct: 10,
        totalTrades: 2,
        openTrades: 0,
        wins: 1,
        decided: 2,
        winRate: 50,
      }),
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    renderHome();
    expect(screen.getByText('+10.0%')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
  });
});
