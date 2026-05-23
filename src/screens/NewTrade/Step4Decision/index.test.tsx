import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { useDraftTradeStore } from '@/stores/draftTradeStore';

const { mockNavigate } = vi.hoisted(() => ({ mockNavigate: vi.fn() }));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

// Stub ChartUpload — tránh load Tauri APIs trong test env. Logic chi tiết test ở ChartUpload.test.tsx.
vi.mock('./ChartUpload', () => ({
  ChartUpload: ({ value }: { value: string | null }) => (
    <div data-testid="chart-upload-stub">{value ? `chart:${value}` : 'no-chart'}</div>
  ),
}));

import { Step4Decision } from './index';

function renderScreen() {
  return render(
    <MemoryRouter>
      <Step4Decision />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mockNavigate.mockReset();
  useDraftTradeStore.getState().reset();
});

describe('Step4Decision', () => {
  test('render 3 nút quyết định Mua / Bán / Chờ', () => {
    renderScreen();
    expect(screen.getByRole('radio', { name: /Mua/ })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Bán/ })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Chờ/ })).toBeInTheDocument();
  });

  test('chưa chọn → Next disable, form không hiện', () => {
    renderScreen();
    expect(screen.getByRole('button', { name: 'Tiếp tục' })).toBeDisabled();
    expect(screen.queryByLabelText(/Cặp tiền/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Lý do/)).not.toBeInTheDocument();
  });

  test('click MUA → symbol + reason input hiện ra', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('radio', { name: /Mua/ }));
    expect(screen.getByLabelText(/Cặp tiền/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Lý do vào lệnh/)).toBeInTheDocument();
  });

  test('click CHỜ → chỉ hiện textarea optional, ẩn symbol', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('radio', { name: /Chờ/ }));
    expect(screen.queryByLabelText(/Cặp tiền/)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Lý do không vào lệnh/)).toBeInTheDocument();
  });

  test('symbol auto-uppercase khi gõ', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('radio', { name: /Mua/ }));
    const input = screen.getByLabelText(/Cặp tiền/);
    fireEvent.change(input, { target: { value: 'eurusd' } });
    expect(input).toHaveValue('EURUSD');
    expect(useDraftTradeStore.getState().symbol).toBe('EURUSD');
  });

  test('reason character count cập nhật đúng', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('radio', { name: /Mua/ }));
    fireEvent.change(screen.getByLabelText(/Lý do vào lệnh/), {
      target: { value: 'hello' },
    });
    expect(screen.getByText(/5\/2000/)).toBeInTheDocument();
  });

  test('Next disable khi MUA nhưng symbol/reason rỗng', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('radio', { name: /Mua/ }));
    expect(screen.getByRole('button', { name: 'Tiếp tục' })).toBeDisabled();
  });

  test('Next enable khi MUA + symbol + reason đủ', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('radio', { name: /Mua/ }));
    fireEvent.change(screen.getByLabelText(/Cặp tiền/), { target: { value: 'EURUSD' } });
    fireEvent.change(screen.getByLabelText(/Lý do vào lệnh/), {
      target: { value: 'BOS giảm vừa quét, FVG tại key level' },
    });
    expect(screen.getByRole('button', { name: 'Tiếp tục' })).not.toBeDisabled();
  });

  test('Next enable khi CHỜ (không cần fill)', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('radio', { name: /Chờ/ }));
    expect(screen.getByRole('button', { name: 'Tiếp tục' })).not.toBeDisabled();
  });

  test('conflict warning hiện khi MUA + advice=SELL (3 trend đều DOWN)', () => {
    useDraftTradeStore.getState().setStep3('DOWN', 'DOWN', 'DOWN');
    renderScreen();
    fireEvent.click(screen.getByRole('radio', { name: /Mua/ }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/đa khung gợi ý BÁN/i)).toBeInTheDocument();
  });

  test('conflict KHÔNG hiện khi MUA + advice=BUY (3 trend đều UP)', () => {
    useDraftTradeStore.getState().setStep3('UP', 'UP', 'UP');
    renderScreen();
    fireEvent.click(screen.getByRole('radio', { name: /Mua/ }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('conflict amber (WAIT) khi MUA + advice=WAIT (UP/DOWN/SIDEWAYS)', () => {
    useDraftTradeStore.getState().setStep3('UP', 'DOWN', 'SIDEWAYS');
    renderScreen();
    fireEvent.click(screen.getByRole('radio', { name: /Mua/ }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/không rõ xu hướng/i)).toBeInTheDocument();
  });

  test('conflict KHÔNG hiện khi Step 3 chưa hoàn tất (chưa đủ 3 khung)', () => {
    useDraftTradeStore.getState().setField('h4Trend', 'UP');
    renderScreen();
    fireEvent.click(screen.getByRole('radio', { name: /Mua/ }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('conflict KHÔNG hiện khi CHỜ (kể cả trend đều DOWN)', () => {
    useDraftTradeStore.getState().setStep3('DOWN', 'DOWN', 'DOWN');
    renderScreen();
    fireEvent.click(screen.getByRole('radio', { name: /Chờ/ }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('emotion tag toggle: click FOMO → selected, click again → bỏ chọn', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('radio', { name: /Mua/ }));
    const fomo = screen.getByRole('button', { name: 'FOMO' });
    fireEvent.click(fomo);
    expect(useDraftTradeStore.getState().emotion).toBe('FOMO');
    expect(fomo).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(fomo);
    expect(useDraftTradeStore.getState().emotion).toBeNull();
    expect(fomo).toHaveAttribute('aria-pressed', 'false');
  });

  test('chuyển emotion từ FOMO sang CONFIDENT chỉ giữ 1 selected', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('radio', { name: /Mua/ }));
    fireEvent.click(screen.getByRole('button', { name: 'FOMO' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tự tin' }));
    expect(useDraftTradeStore.getState().emotion).toBe('CONFIDENT');
    expect(screen.getByRole('button', { name: 'FOMO' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(screen.getByRole('button', { name: 'Tự tin' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test('Next click → navigate /trade/new/step5', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('radio', { name: /Chờ/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    expect(mockNavigate).toHaveBeenCalledWith('/trade/new/step5');
  });

  test('Back → navigate /trade/new/step3', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: 'Quay lại' }));
    expect(mockNavigate).toHaveBeenCalledWith('/trade/new/step3');
  });
});
