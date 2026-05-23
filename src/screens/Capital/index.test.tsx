import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { CapitalTransaction } from '@/types/db';

const {
  mockNavigate,
  mockGetCurrentCapital,
  mockGetAllTransactions,
  mockAddTransaction,
  mockGetSettings,
} = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  mockGetCurrentCapital: vi.fn(),
  mockGetAllTransactions: vi.fn(),
  mockAddTransaction: vi.fn(),
  mockGetSettings: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('@/lib/db/repositories/capitalRepo', () => ({
  getCurrentCapital: mockGetCurrentCapital,
  getAllTransactions: mockGetAllTransactions,
  addTransaction: mockAddTransaction,
}));

vi.mock('@/lib/db/repositories/settingsRepo', () => ({
  getSettings: mockGetSettings,
}));

import { Capital } from './index';

function makeTx(overrides: Partial<CapitalTransaction> = {}): CapitalTransaction {
  return {
    id: 1,
    type: 'deposit',
    amount: 1000,
    note: 'Vốn ban đầu',
    occurred_at: Date.UTC(2026, 4, 1, 10),
    created_at: Date.UTC(2026, 4, 1, 10),
    ...overrides,
  };
}

function renderCapital(initialPath = '/capital', state: unknown = null) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: initialPath, state }]}>
      <Capital />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mockNavigate.mockReset();
  mockGetCurrentCapital.mockReset().mockResolvedValue(1000);
  mockGetAllTransactions.mockReset().mockResolvedValue([makeTx()]);
  mockAddTransaction.mockReset().mockResolvedValue(2);
  mockGetSettings
    .mockReset()
    .mockResolvedValue({ currency: 'USD', default_risk_pct: 1, theme: 'light' });
});

describe('Capital — load + banner', () => {
  test('render banner với vốn hiện tại + ròng nạp + P&L', async () => {
    mockGetCurrentCapital.mockResolvedValue(1100);
    mockGetAllTransactions.mockResolvedValue([
      makeTx({ id: 1, type: 'deposit', amount: 1000 }),
    ]);
    renderCapital();
    await waitFor(() => screen.getByText('Vốn hiện tại'));
    // Vốn hiện tại $1,100 + 1 row trong list cũng có "+$1,000.00"
    expect(screen.getAllByText(/\$1,100\.00/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Vốn ròng nạp')).toBeInTheDocument();
    expect(screen.getByText('Lãi/lỗ tích lũy')).toBeInTheDocument();
    // P&L = 1100 - 1000 = +$100
    expect(screen.getByText(/\+\$100\.00/)).toBeInTheDocument();
  });

  test('hiện lịch sử transaction', async () => {
    mockGetAllTransactions.mockResolvedValue([
      makeTx({ id: 1, type: 'deposit', amount: 1000, note: 'Vốn ban đầu' }),
      makeTx({ id: 2, type: 'withdraw', amount: 200, note: 'rút lãi' }),
    ]);
    renderCapital();
    await waitFor(() => screen.getByText(/Vốn ban đầu/));
    expect(screen.getByText(/rút lãi/)).toBeInTheDocument();
    expect(screen.getByText(/\+\$1,000\.00/)).toBeInTheDocument();
    expect(screen.getByText(/-\$200\.00/)).toBeInTheDocument();
  });

  test('empty transactions → message', async () => {
    mockGetAllTransactions.mockResolvedValue([]);
    renderCapital();
    await waitFor(() => screen.getByText('Chưa có giao dịch vốn nào.'));
  });
});

describe('Capital — Dialog open from action button', () => {
  test('click "Nạp vốn" → mở dialog với mode deposit', async () => {
    renderCapital();
    await waitFor(() => screen.getByRole('button', { name: /Nạp vốn/ }));
    fireEvent.click(screen.getByRole('button', { name: /Nạp vốn/ }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getAllByText('Nạp vốn').length).toBeGreaterThanOrEqual(2);
  });

  test('click "Rút vốn" → mở dialog với mode withdraw', async () => {
    renderCapital();
    await waitFor(() => screen.getByRole('button', { name: /Rút vốn/ }));
    fireEvent.click(screen.getByRole('button', { name: /Rút vốn/ }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  test('disable nút Rút khi vốn = 0', async () => {
    mockGetCurrentCapital.mockResolvedValue(0);
    mockGetAllTransactions.mockResolvedValue([]);
    renderCapital();
    await waitFor(() => screen.getByRole('button', { name: /Rút vốn/ }));
    expect(screen.getByRole('button', { name: /Rút vốn/ })).toBeDisabled();
  });
});

describe('Capital — Auto-open from location state', () => {
  test('navigate với state.action=deposit → tự mở dialog Nạp', async () => {
    renderCapital('/capital', { action: 'deposit' });
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
    // Title của dialog là "Nạp vốn"
    expect(screen.getByRole('heading', { name: 'Nạp vốn' })).toBeInTheDocument();
  });

  test('navigate với state.action=withdraw → tự mở dialog Rút', async () => {
    renderCapital('/capital', { action: 'withdraw' });
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { name: 'Rút vốn' })).toBeInTheDocument();
  });
});

describe('Capital — Dialog submit', () => {
  test('Nạp $500 → addTransaction(deposit, 500) + dialog đóng + refetch', async () => {
    renderCapital();
    await waitFor(() => screen.getByRole('button', { name: /Nạp vốn/ }));
    fireEvent.click(screen.getByRole('button', { name: /Nạp vốn/ }));

    const amountInput = screen.getByLabelText('Số tiền');
    fireEvent.change(amountInput, { target: { value: '500' } });

    fireEvent.click(screen.getByRole('button', { name: /Xác nhận nạp/ }));

    await waitFor(() => {
      expect(mockAddTransaction).toHaveBeenCalledWith('deposit', 500, undefined);
    });
    // Dialog đóng sau khi submit thành công
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  test('Rút $200 với note → addTransaction(withdraw, 200, "rút lãi")', async () => {
    renderCapital();
    await waitFor(() => screen.getByRole('button', { name: /Rút vốn/ }));
    fireEvent.click(screen.getByRole('button', { name: /Rút vốn/ }));

    fireEvent.change(screen.getByLabelText('Số tiền'), { target: { value: '200' } });
    fireEvent.change(screen.getByLabelText('Ghi chú (tùy chọn)'), {
      target: { value: 'rút lãi' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận rút/ }));

    await waitFor(() => {
      expect(mockAddTransaction).toHaveBeenCalledWith('withdraw', 200, 'rút lãi');
    });
  });

  test('Rút > vốn hiện tại → error block + nút Xác nhận disable', async () => {
    mockGetCurrentCapital.mockResolvedValue(1000);
    renderCapital('/capital', { action: 'withdraw' });
    await waitFor(() => screen.getByRole('dialog'));

    fireEvent.change(screen.getByLabelText('Số tiền'), { target: { value: '2000' } });

    expect(screen.getByText(/Không đủ vốn/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Xác nhận rút/ })).toBeDisabled();
  });

  test('Rút > 50% vốn → warning amber (không block)', async () => {
    mockGetCurrentCapital.mockResolvedValue(1000);
    renderCapital('/capital', { action: 'withdraw' });
    await waitFor(() => screen.getByRole('dialog'));

    fireEvent.change(screen.getByLabelText('Số tiền'), { target: { value: '700' } });

    expect(screen.getByText(/hơn 50% vốn/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Xác nhận rút/ })).not.toBeDisabled();
  });

  test('Toggle giữa Nạp/Rút trong dialog', async () => {
    renderCapital();
    await waitFor(() => screen.getByRole('button', { name: /Nạp vốn/ }));
    fireEvent.click(screen.getByRole('button', { name: /Nạp vốn/ }));

    // Bật sang Rút trong dialog (radio role)
    fireEvent.click(screen.getByRole('radio', { name: /Rút vốn/ }));
    expect(screen.getByRole('heading', { name: 'Rút vốn' })).toBeInTheDocument();
  });

  test('Submit fail → error hiện, dialog không đóng', async () => {
    mockAddTransaction.mockRejectedValue(new Error('DB locked'));
    renderCapital();
    await waitFor(() => screen.getByRole('button', { name: /Nạp vốn/ }));
    fireEvent.click(screen.getByRole('button', { name: /Nạp vốn/ }));

    fireEvent.change(screen.getByLabelText('Số tiền'), { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận nạp/ }));

    await waitFor(() => {
      expect(screen.getByText(/DB locked/)).toBeInTheDocument();
    });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
