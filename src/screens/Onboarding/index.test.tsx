import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';

// Mock 2 repository — không chạm DB thật trong test.
const { mockAddTransaction, mockUpdateSettings } = vi.hoisted(() => ({
  mockAddTransaction: vi.fn(),
  mockUpdateSettings: vi.fn(),
}));

vi.mock('@/lib/db/repositories/capitalRepo', () => ({
  addTransaction: mockAddTransaction,
}));
vi.mock('@/lib/db/repositories/settingsRepo', () => ({
  updateSettings: mockUpdateSettings,
}));

// Import sau khi mock đã đăng ký.
import { Onboarding } from './index';

function renderScreen() {
  return render(
    <MemoryRouter>
      <Onboarding />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mockAddTransaction.mockReset().mockResolvedValue(1);
  mockUpdateSettings.mockReset().mockResolvedValue(undefined);
});

describe('Onboarding', () => {
  test('render với giá trị mặc định', () => {
    renderScreen();
    expect(screen.getByText('Thiết lập vốn ban đầu')).toBeInTheDocument();
    expect(screen.getByLabelText('Số vốn ban đầu')).toHaveValue('');
    // Chưa nhập vốn → nút submit bị disable
    expect(screen.getByRole('button', { name: /Bắt đầu sử dụng/ })).toBeDisabled();
  });

  test('click quick amount cập nhật ô input', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: '1,000' }));
    expect(screen.getByLabelText('Số vốn ban đầu')).toHaveValue('1,000.00');
  });

  test('click currency cập nhật lựa chọn', () => {
    renderScreen();
    const vndButton = screen.getByRole('button', { name: /VND/ });
    expect(vndButton).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(vndButton);
    expect(vndButton).toHaveAttribute('aria-pressed', 'true');
  });

  test('submit với dữ liệu hợp lệ gọi repo đúng tham số', async () => {
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: '1,000' }));
    fireEvent.click(screen.getByRole('button', { name: /Bắt đầu sử dụng/ }));

    await waitFor(() => {
      expect(mockAddTransaction).toHaveBeenCalledWith('deposit', 1000, 'Vốn ban đầu');
    });
    expect(mockUpdateSettings).toHaveBeenCalledWith({ currency: 'USD', default_risk_pct: 1 });
  });

  test('nút submit bị disable khi chưa có dữ liệu hợp lệ', () => {
    renderScreen();
    expect(screen.getByRole('button', { name: /Bắt đầu sử dụng/ })).toBeDisabled();
    // Không gọi repo nào khi chưa submit hợp lệ
    expect(mockAddTransaction).not.toHaveBeenCalled();
  });
});
