import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { Trade } from '@/types/db';

const {
  mockNavigate,
  mockGetById,
  mockClose,
  mockGetSettings,
  mockReadChart,
  mockGetCurrentCapital,
} = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  mockGetById: vi.fn(),
  mockClose: vi.fn(),
  mockGetSettings: vi.fn(),
  mockReadChart: vi.fn(),
  mockGetCurrentCapital: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('@/lib/db/repositories/tradeRepo', () => ({
  getById: mockGetById,
  close: mockClose,
}));

vi.mock('@/lib/db/repositories/settingsRepo', () => ({
  getSettings: mockGetSettings,
}));

vi.mock('@/lib/db/repositories/capitalRepo', () => ({
  getCurrentCapital: mockGetCurrentCapital,
}));

vi.mock('@/lib/storage/chartImages', () => ({
  readChartImage: mockReadChart,
}));

import { TradeDetail } from './index';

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
    symbol: 'XAUUSD',
    reason: 'BOS giảm vừa quét, FVG tại key level',
    chart_images: [],
    capital_at_entry: 1000,
    sl_pct: 1,
    tp_pct: 2.5,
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

function renderDetail(id: string) {
  return render(
    <MemoryRouter initialEntries={[`/trade/${id}`]}>
      <Routes>
        <Route path="/trade/:id" element={<TradeDetail />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mockNavigate.mockReset();
  mockGetById.mockReset();
  mockClose.mockReset();
  mockGetSettings
    .mockReset()
    .mockResolvedValue({ currency: 'USD', default_risk_pct: 1, theme: 'light' });
  mockReadChart.mockReset().mockResolvedValue('data:image/png;base64,xxx');
  // Mặc định: currentCapital = capital_at_entry (1000) → không có drift note.
  mockGetCurrentCapital.mockReset().mockResolvedValue(1000);
});

describe('TradeDetail — load', () => {
  test('render OPEN trade với nút Đóng lệnh', async () => {
    mockGetById.mockResolvedValue(makeTrade());
    renderDetail('1');
    await waitFor(() => expect(screen.getByText('XAUUSD')).toBeInTheDocument());
    expect(screen.getByText('Đang mở')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Đóng lệnh/ })).toBeInTheDocument();
  });

  test('render WIN trade → hiện PnLResultCard, không có nút Đóng', async () => {
    mockGetById.mockResolvedValue(
      makeTrade({
        status: 'WIN',
        pnl_pct: 2.5,
        pnl_amount: 25,
        closed_at: Date.UTC(2026, 4, 23, 14),
      }),
    );
    renderDetail('1');
    await waitFor(() => expect(screen.getByText('XAUUSD')).toBeInTheDocument());
    expect(screen.getByText('Kết quả: WIN')).toBeInTheDocument();
    expect(screen.getByText(/\+\$25\.00/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Đóng lệnh/ })).not.toBeInTheDocument();
  });

  test('render CANCELED trade → message "Lệnh đã skip"', async () => {
    mockGetById.mockResolvedValue(
      makeTrade({ decision: 'SKIP', status: 'CANCELED', sl_pct: null, tp_pct: null }),
    );
    renderDetail('1');
    await waitFor(() => expect(screen.getByText('XAUUSD')).toBeInTheDocument());
    expect(screen.getByText(/Lệnh đã skip/)).toBeInTheDocument();
    expect(screen.getByText(/Lệnh không vào/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Đóng lệnh/ })).not.toBeInTheDocument();
  });

  test('id không tồn tại → "Không tìm thấy lệnh"', async () => {
    mockGetById.mockResolvedValue(null);
    renderDetail('9999');
    await waitFor(() => {
      expect(screen.getByText('Không tìm thấy lệnh này')).toBeInTheDocument();
    });
  });

  test('ChartViewer chỉ render khi có chart_images', async () => {
    mockGetById.mockResolvedValue(
      makeTrade({ chart_images: ['C:/charts/chart-1.png'] }),
    );
    renderDetail('1');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Phóng to/ })).toBeInTheDocument(),
    );
    expect(mockReadChart).toHaveBeenCalledWith('C:/charts/chart-1.png');
  });
});

describe('TradeDetail — CloseTradeDialog', () => {
  test('mở dialog → click Hit TP → input fill với tp_pct, preview WIN', async () => {
    mockGetById.mockResolvedValue(makeTrade());
    renderDetail('1');
    await waitFor(() => screen.getByRole('button', { name: /Đóng lệnh/ }));

    fireEvent.click(screen.getByRole('button', { name: /Đóng lệnh/ }));
    expect(screen.getByText('Đóng lệnh #1')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Hit TP' }));
    const input = screen.getByLabelText(/P&L thực tế/) as HTMLInputElement;
    expect(input.value).toBe('2.5');
    // capital 1000, pnl 2.5% → +$25, vốn $1,025 (chờ currentCapital fetch resolve)
    expect(screen.getByText(/\+\$25\.00/)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/\$1,025\.00/)).toBeInTheDocument();
    });
    expect(screen.getByText('WIN')).toBeInTheDocument();
  });

  test('Hit SL → preview LOSS với -sl_pct', async () => {
    mockGetById.mockResolvedValue(makeTrade());
    renderDetail('1');
    await waitFor(() => screen.getByRole('button', { name: /Đóng lệnh/ }));

    fireEvent.click(screen.getByRole('button', { name: /Đóng lệnh/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Hit SL' }));

    const input = screen.getByLabelText(/P&L thực tế/) as HTMLInputElement;
    expect(input.value).toBe('-1');
    expect(screen.getByText(/-\$10\.00/)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/\$990\.00/)).toBeInTheDocument();
    });
    expect(screen.getByText('LOSS')).toBeInTheDocument();
  });

  test('Xác nhận → tradeRepo.close gọi với args đúng + refetch + toast', async () => {
    const openTrade = makeTrade();
    const closedTrade = makeTrade({
      status: 'WIN',
      pnl_pct: 2.5,
      pnl_amount: 25,
      closed_at: Date.UTC(2026, 4, 23, 14),
      close_note: 'Hit TP',
    });
    mockGetById.mockResolvedValueOnce(openTrade).mockResolvedValueOnce(closedTrade);
    mockClose.mockResolvedValue(undefined);

    renderDetail('1');
    await waitFor(() => screen.getByRole('button', { name: /Đóng lệnh/ }));

    fireEvent.click(screen.getByRole('button', { name: /Đóng lệnh/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Hit TP' }));
    fireEvent.change(screen.getByLabelText(/Ghi chú/), { target: { value: 'Hit TP' } });
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận đóng lệnh/ }));

    await waitFor(() => {
      expect(mockClose).toHaveBeenCalledWith(1, 2.5, 'Hit TP');
    });
    await waitFor(() => {
      expect(screen.getByText('Đã đóng lệnh')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText('Kết quả: WIN')).toBeInTheDocument();
    });
  });

  test('close fail → hiện error, KHÔNG đóng dialog', async () => {
    mockGetById.mockResolvedValue(makeTrade());
    mockClose.mockRejectedValue(new Error('DB locked'));

    renderDetail('1');
    await waitFor(() => screen.getByRole('button', { name: /Đóng lệnh/ }));

    fireEvent.click(screen.getByRole('button', { name: /Đóng lệnh/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Hit TP' }));
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận đóng lệnh/ }));

    await waitFor(() => {
      expect(screen.getByText(/DB locked/)).toBeInTheDocument();
    });
    expect(screen.getByText('Đóng lệnh #1')).toBeInTheDocument();
  });

  test('Nhập pnl_pct = 0 → BREAKEVEN', async () => {
    mockGetById.mockResolvedValue(makeTrade());
    renderDetail('1');
    await waitFor(() => screen.getByRole('button', { name: /Đóng lệnh/ }));

    fireEvent.click(screen.getByRole('button', { name: /Đóng lệnh/ }));
    fireEvent.change(screen.getByLabelText(/P&L thực tế/), { target: { value: '0' } });

    expect(screen.getByText('BREAKEVEN')).toBeInTheDocument();
  });

  test('currentCapital drift → "Vốn sau lệnh" = currentCapital + pnl_amount, note hiện', async () => {
    // capital_at_entry = 1000 (vốn lúc vào lệnh), currentCapital = 1060 (sau vài lệnh khác)
    // pnlPct = -3 → pnl_amount = 1000 × -3 / 100 = -30 → vốn sau = 1060 - 30 = 1030
    mockGetById.mockResolvedValue(makeTrade());
    mockGetCurrentCapital.mockResolvedValue(1060);

    renderDetail('1');
    await waitFor(() => screen.getByRole('button', { name: /Đóng lệnh/ }));

    fireEvent.click(screen.getByRole('button', { name: /Đóng lệnh/ }));
    // chờ fetch currentCapital xong
    await waitFor(() => {
      expect(screen.getByText(/Vốn lúc vào lệnh/)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/P&L thực tế/), { target: { value: '-3' } });

    expect(screen.getByText(/-\$30\.00/)).toBeInTheDocument();
    expect(screen.getByText(/\$1,030\.00/)).toBeInTheDocument();
    expect(screen.getByText(/do các lệnh khác/)).toBeInTheDocument();
  });

  test('currentCapital = capital_at_entry → KHÔNG hiện note drift', async () => {
    mockGetById.mockResolvedValue(makeTrade());
    mockGetCurrentCapital.mockResolvedValue(1000);

    renderDetail('1');
    await waitFor(() => screen.getByRole('button', { name: /Đóng lệnh/ }));

    fireEvent.click(screen.getByRole('button', { name: /Đóng lệnh/ }));
    // chờ fetch currentCapital xong (dialog đã sẵn sàng)
    await waitFor(() => screen.getByLabelText(/P&L thực tế/));

    fireEvent.change(screen.getByLabelText(/P&L thực tế/), { target: { value: '2.5' } });

    expect(screen.getByText(/\+\$25\.00/)).toBeInTheDocument();
    expect(screen.getByText(/\$1,025\.00/)).toBeInTheDocument();
    expect(screen.queryByText(/do các lệnh khác/)).not.toBeInTheDocument();
  });
});
