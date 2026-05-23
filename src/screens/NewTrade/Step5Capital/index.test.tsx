import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { useDraftTradeStore } from '@/stores/draftTradeStore';

const { mockNavigate, mockGetCapital, mockGetSettings, mockCreateTrade } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  mockGetCapital: vi.fn(),
  mockGetSettings: vi.fn(),
  mockCreateTrade: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('@/lib/db/repositories/capitalRepo', () => ({
  getCurrentCapital: mockGetCapital,
}));

vi.mock('@/lib/db/repositories/settingsRepo', () => ({
  getSettings: mockGetSettings,
}));

vi.mock('@/lib/db/repositories/tradeRepo', () => ({
  create: mockCreateTrade,
}));

import { Step5Capital } from './index';

function renderScreen() {
  return render(
    <MemoryRouter>
      <Step5Capital />
    </MemoryRouter>,
  );
}

/** Đổ store đầy đủ Step 1-4 cho case BUY. */
function fillDraftBuy() {
  const s = useDraftTradeStore.getState();
  s.setStep1('SMC');
  s.setStep2('UP', 'context');
  s.setStep3('UP', 'UP', 'UP');
  s.setStep4('BUY', 'EURUSD', 'BOS giảm vừa quét, FVG tại key level');
}

/** Đổ store cho case SKIP. */
function fillDraftSkip() {
  const s = useDraftTradeStore.getState();
  s.setStep1('SMC');
  s.setStep2('UP', '');
  s.setStep3('UP', 'DOWN', 'SIDEWAYS');
  s.setStep4('SKIP', 'EURUSD', 'Đa khung không đồng thuận, chờ setup rõ hơn');
}

beforeEach(() => {
  mockNavigate.mockReset();
  mockGetCapital.mockReset().mockResolvedValue(1000);
  mockGetSettings
    .mockReset()
    .mockResolvedValue({ currency: 'USD', default_risk_pct: 1, theme: 'light' });
  mockCreateTrade.mockReset().mockResolvedValue(1);
  useDraftTradeStore.getState().reset();
});

describe('Step5Capital — BUY', () => {
  test('render CapitalDisplay + SLTPInput sau khi fetch xong', async () => {
    fillDraftBuy();
    renderScreen();
    expect(screen.getByText('Vốn áp dụng')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/\$1,000\.00/)).toBeInTheDocument();
    });
    expect(screen.getByLabelText(/Stop Loss/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Take Profit/)).toBeInTheDocument();
  });

  test('nhập SL=1, TP=2.5 → TradeSummary hiện R:R 1:2.5, +25', async () => {
    fillDraftBuy();
    renderScreen();
    await waitFor(() => screen.getByLabelText(/Stop Loss/));

    fireEvent.change(screen.getByLabelText(/Stop Loss/), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText(/Take Profit/), { target: { value: '2.5' } });

    expect(screen.getByText('1 : 2.5')).toBeInTheDocument();
    // Vốn 1000, TP 2.5% → +25. Banner sẽ hiện $1,025.00
    expect(screen.getByText(/\$1,025\.00/)).toBeInTheDocument();
    expect(screen.getByText(/\$990\.00/)).toBeInTheDocument(); // SL 1% → -10 → 990
  });

  test('SL=6% → amber warning "Rủi ro cao"', async () => {
    fillDraftBuy();
    renderScreen();
    await waitFor(() => screen.getByLabelText(/Stop Loss/));
    fireEvent.change(screen.getByLabelText(/Stop Loss/), { target: { value: '6' } });
    fireEvent.change(screen.getByLabelText(/Take Profit/), { target: { value: '12' } });
    expect(screen.getByText(/Rủi ro cao/)).toBeInTheDocument();
  });

  test('SL=11% (vốn 1000) → red blocking + Next disabled', async () => {
    fillDraftBuy();
    renderScreen();
    await waitFor(() => screen.getByLabelText(/Stop Loss/));
    fireEvent.change(screen.getByLabelText(/Stop Loss/), { target: { value: '11' } });
    fireEvent.change(screen.getByLabelText(/Take Profit/), { target: { value: '20' } });
    expect(screen.getByText(/> 10% capital/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lưu lệnh/ })).toBeDisabled();
  });

  test('R:R < 1 (SL=2, TP=1) → amber warning', async () => {
    fillDraftBuy();
    renderScreen();
    await waitFor(() => screen.getByLabelText(/Stop Loss/));
    fireEvent.change(screen.getByLabelText(/Stop Loss/), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText(/Take Profit/), { target: { value: '1' } });
    expect(screen.getByText(/thắng vẫn lỗ về kỳ vọng/)).toBeInTheDocument();
  });

  test('SL = TP → amber warning "R:R = 1"', async () => {
    fillDraftBuy();
    renderScreen();
    await waitFor(() => screen.getByLabelText(/Stop Loss/));
    fireEvent.change(screen.getByLabelText(/Stop Loss/), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText(/Take Profit/), { target: { value: '2' } });
    expect(screen.getByText(/SL và TP bằng nhau/)).toBeInTheDocument();
  });

  test('Next disabled khi SL/TP rỗng', async () => {
    fillDraftBuy();
    renderScreen();
    await waitFor(() => screen.getByLabelText(/Stop Loss/));
    expect(screen.getByRole('button', { name: /Lưu lệnh/ })).toBeDisabled();
  });

  test('Submit thành công → createTrade(payload) + reset + navigate /home', async () => {
    fillDraftBuy();
    renderScreen();
    await waitFor(() => screen.getByLabelText(/Stop Loss/));

    fireEvent.change(screen.getByLabelText(/Stop Loss/), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText(/Take Profit/), { target: { value: '2.5' } });

    fireEvent.click(screen.getByRole('button', { name: /Lưu lệnh/ }));

    await waitFor(() => {
      expect(mockCreateTrade).toHaveBeenCalled();
    });

    const payload = mockCreateTrade.mock.calls[0]?.[0];
    expect(payload).toMatchObject({
      style: 'SMC',
      daily_trend: 'UP',
      decision: 'BUY',
      symbol: 'EURUSD',
      capital_at_entry: 1000,
      sl_pct: 1,
      tp_pct: 2.5,
      status: 'OPEN',
    });

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/home');
    });

    // Store đã reset
    expect(useDraftTradeStore.getState().style).toBeNull();
    expect(useDraftTradeStore.getState().decision).toBeNull();
  });

  test('Submit fail → submitError hiện, KHÔNG navigate, KHÔNG reset', async () => {
    fillDraftBuy();
    mockCreateTrade.mockRejectedValueOnce(new Error('DB locked'));
    renderScreen();
    await waitFor(() => screen.getByLabelText(/Stop Loss/));

    fireEvent.change(screen.getByLabelText(/Stop Loss/), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText(/Take Profit/), { target: { value: '2' } });

    fireEvent.click(screen.getByRole('button', { name: /Lưu lệnh/ }));

    await waitFor(() => {
      expect(screen.getByText(/DB locked/)).toBeInTheDocument();
    });
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(useDraftTradeStore.getState().style).toBe('SMC');
  });
});

describe('Step5Capital — SKIP', () => {
  test('render info card, không có SL/TP input', async () => {
    fillDraftSkip();
    renderScreen();
    await waitFor(() => screen.getByText(/lệnh SKIP/));
    expect(screen.queryByLabelText(/Stop Loss/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Take Profit/)).not.toBeInTheDocument();
  });

  test('Next enable ngay (không cần SL/TP)', async () => {
    fillDraftSkip();
    renderScreen();
    await waitFor(() => screen.getByText(/lệnh SKIP/));
    expect(screen.getByRole('button', { name: /Lưu lệnh/ })).not.toBeDisabled();
  });

  test('Submit SKIP → createTrade với status=CANCELED, sl_pct=null, tp_pct=null', async () => {
    fillDraftSkip();
    renderScreen();
    await waitFor(() => screen.getByText(/lệnh SKIP/));

    fireEvent.click(screen.getByRole('button', { name: /Lưu lệnh/ }));

    await waitFor(() => {
      expect(mockCreateTrade).toHaveBeenCalled();
    });

    const payload = mockCreateTrade.mock.calls[0]?.[0];
    expect(payload).toMatchObject({
      decision: 'SKIP',
      status: 'CANCELED',
      sl_pct: null,
      tp_pct: null,
    });

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/home');
    });
  });
});

describe('Step5Capital — Navigation', () => {
  test('Back → navigate /trade/new/step4', async () => {
    fillDraftBuy();
    renderScreen();
    await waitFor(() => screen.getByLabelText(/Stop Loss/));
    fireEvent.click(screen.getByRole('button', { name: 'Quay lại' }));
    expect(mockNavigate).toHaveBeenCalledWith('/trade/new/step4');
  });
});
