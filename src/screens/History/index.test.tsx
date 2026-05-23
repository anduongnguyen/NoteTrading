import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { Trade } from '@/types/db';

const { mockNavigate, mockGetAll, mockGetSettings } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  mockGetAll: vi.fn(),
  mockGetSettings: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('@/lib/db/repositories/tradeRepo', () => ({
  getAll: mockGetAll,
}));

vi.mock('@/lib/db/repositories/settingsRepo', () => ({
  getSettings: mockGetSettings,
}));

import { History } from './index';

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
    created_at: Date.UTC(2026, 4, 23, 12),
    updated_at: Date.UTC(2026, 4, 23, 12),
    ...overrides,
  };
}

function renderHistory() {
  return render(
    <MemoryRouter>
      <History />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  mockNavigate.mockReset();
  mockGetAll.mockReset();
  mockGetSettings
    .mockReset()
    .mockResolvedValue({ currency: 'USD', default_risk_pct: 1, theme: 'light' });
});

describe('History — load', () => {
  test('render với 3 lệnh — hiện đủ symbol + count', async () => {
    mockGetAll.mockResolvedValue([
      makeTrade({ id: 1, symbol: 'EURUSD' }),
      makeTrade({ id: 2, symbol: 'XAUUSD', status: 'WIN', pnl_pct: 2.5, pnl_amount: 25 }),
      makeTrade({ id: 3, symbol: 'BTCUSD', status: 'LOSS', pnl_pct: -1, pnl_amount: -10 }),
    ]);
    renderHistory();
    await waitFor(() => {
      expect(screen.getByText('EURUSD')).toBeInTheDocument();
    });
    expect(screen.getByText('XAUUSD')).toBeInTheDocument();
    expect(screen.getByText('BTCUSD')).toBeInTheDocument();
    expect(screen.getByText('3 lệnh')).toBeInTheDocument();
  });

  test('empty state KHÔNG filter → CTA Vào lệnh mới', async () => {
    mockGetAll.mockResolvedValue([]);
    renderHistory();
    await waitFor(() => {
      expect(screen.getByText('Chưa có lệnh nào.')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Vào lệnh mới' }));
    expect(mockNavigate).toHaveBeenCalledWith('/trade/new/step1');
  });

  test('click 1 item → navigate /trade/:id', async () => {
    mockGetAll.mockResolvedValue([makeTrade({ id: 42 })]);
    renderHistory();
    await waitFor(() => screen.getByText('EURUSD'));
    fireEvent.click(screen.getByText('EURUSD'));
    expect(mockNavigate).toHaveBeenCalledWith('/trade/42');
  });

  test('lệnh WIN → hiện pill xanh +X.X%', async () => {
    mockGetAll.mockResolvedValue([
      makeTrade({ status: 'WIN', pnl_pct: 2.5, pnl_amount: 25 }),
    ]);
    renderHistory();
    await waitFor(() => screen.getByText('+2.5%'));
    expect(screen.getByText(/\+\$25\.00/)).toBeInTheDocument();
  });
});

describe('History — filter', () => {
  test('click status "Thắng" → repo gọi với status=WIN', async () => {
    mockGetAll.mockResolvedValue([]);
    renderHistory();
    await waitFor(() => screen.getByText(/Chưa có lệnh|Không có lệnh/));

    mockGetAll.mockClear();
    fireEvent.click(screen.getByRole('radio', { name: 'Thắng' }));
    await waitFor(() => {
      expect(mockGetAll).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'WIN' }),
      );
    });
  });

  test('chọn phong cách SMC → repo gọi với style=SMC', async () => {
    mockGetAll.mockResolvedValue([]);
    renderHistory();
    await waitFor(() => screen.getByLabelText('Lọc theo phong cách'));

    mockGetAll.mockClear();
    fireEvent.change(screen.getByLabelText('Lọc theo phong cách'), {
      target: { value: 'SMC' },
    });
    await waitFor(() => {
      expect(mockGetAll).toHaveBeenCalledWith(expect.objectContaining({ style: 'SMC' }));
    });
  });

  test('gõ symbol "xau" → debounce → repo gọi với symbol=XAU (uppercase)', async () => {
    mockGetAll.mockResolvedValue([]);
    renderHistory();
    await waitFor(() => screen.getByLabelText('Tìm theo symbol'));

    mockGetAll.mockClear();
    fireEvent.change(screen.getByLabelText('Tìm theo symbol'), {
      target: { value: 'xau' },
    });
    // Đẩy thời gian qua ngưỡng debounce (300ms)
    await act(async () => {
      vi.advanceTimersByTime(310);
    });

    await waitFor(() => {
      expect(mockGetAll).toHaveBeenCalledWith(expect.objectContaining({ symbol: 'XAU' }));
    });
  });

  test('chọn filter → bấm "Xoá bộ lọc" → reset về ALL', async () => {
    mockGetAll.mockResolvedValue([]);
    renderHistory();
    await waitFor(() => screen.getByRole('radio', { name: 'Tất cả' }));

    fireEvent.click(screen.getByRole('radio', { name: 'Thắng' }));
    // Đợi nút reset hiện ra (FilterBar HOẶC EmptyState)
    await waitFor(() => {
      expect(
        screen.getAllByRole('button', { name: /Xoá bộ lọc/ }).length,
      ).toBeGreaterThanOrEqual(1);
    });

    mockGetAll.mockClear();
    // Bấm nút reset đầu tiên (ở FilterBar)
    fireEvent.click(screen.getAllByRole('button', { name: /Xoá bộ lọc/ })[0]);

    await waitFor(() => {
      const lastCall = mockGetAll.mock.calls[mockGetAll.mock.calls.length - 1]?.[0];
      expect(lastCall?.status).toBeUndefined();
      expect(lastCall?.style).toBeUndefined();
    });
  });

  test('filter active nhưng không có lệnh → empty state với nút "Xoá bộ lọc"', async () => {
    mockGetAll.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    renderHistory();
    await waitFor(() => screen.getByText('Chưa có lệnh nào.'));

    fireEvent.click(screen.getByRole('radio', { name: 'Thắng' }));
    await waitFor(() => {
      expect(screen.getByText(/Không có lệnh nào khớp/)).toBeInTheDocument();
    });
    // Empty state có nút reset
    const resetButtons = screen.getAllByRole('button', { name: /Xoá bộ lọc/ });
    expect(resetButtons.length).toBeGreaterThanOrEqual(1);
  });

  test('mở rộng "Lọc theo ngày" → date inputs xuất hiện', async () => {
    mockGetAll.mockResolvedValue([]);
    renderHistory();
    await waitFor(() => screen.getByText(/Lọc theo ngày/));

    expect(screen.queryByLabelText('Từ ngày')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Lọc theo ngày/ }));
    expect(screen.getByLabelText('Từ ngày')).toBeInTheDocument();
    expect(screen.getByLabelText('Đến ngày')).toBeInTheDocument();
  });

  test('chọn fromDate → repo gọi với fromDate Unix timestamp', async () => {
    mockGetAll.mockResolvedValue([]);
    renderHistory();
    await waitFor(() => screen.getByRole('button', { name: /Lọc theo ngày/ }));
    fireEvent.click(screen.getByRole('button', { name: /Lọc theo ngày/ }));

    mockGetAll.mockClear();
    fireEvent.change(screen.getByLabelText('Từ ngày'), {
      target: { value: '2026-05-01' },
    });

    await waitFor(() => {
      const lastCall = mockGetAll.mock.calls[mockGetAll.mock.calls.length - 1]?.[0];
      expect(lastCall?.fromDate).toBe(Date.parse('2026-05-01'));
    });
  });
});
