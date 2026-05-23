import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { useDraftTradeStore } from '@/stores/draftTradeStore';

const { mockNavigate } = vi.hoisted(() => ({ mockNavigate: vi.fn() }));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

import { Step2Trend } from './index';

function renderScreen() {
  return render(
    <MemoryRouter>
      <Step2Trend />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mockNavigate.mockReset();
  useDraftTradeStore.getState().reset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Step2Trend', () => {
  test('render 3 trend option + textarea', () => {
    renderScreen();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole('textbox')).toBeInTheDocument();
    expect(screen.getByLabelText(/Ghi chú bối cảnh/)).toBeInTheDocument();
  });

  test('click "Tăng" → store.dailyTrend = UP', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('radio', { name: 'Tăng' }));
    expect(useDraftTradeStore.getState().dailyTrend).toBe('UP');
  });

  test('click "Giảm" sau "Tăng" → store đổi sang DOWN, chỉ 1 selected', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('radio', { name: 'Tăng' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Giảm' }));
    expect(useDraftTradeStore.getState().dailyTrend).toBe('DOWN');
    expect(screen.getByRole('radio', { name: 'Tăng' })).toHaveAttribute(
      'aria-checked',
      'false',
    );
    expect(screen.getByRole('radio', { name: 'Giảm' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  test('gõ textarea → debounce 300ms → store.contextNote update', () => {
    vi.useFakeTimers();
    renderScreen();
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'note bối cảnh' },
    });
    // Trước 300ms — store vẫn rỗng
    expect(useDraftTradeStore.getState().contextNote).toBe('');
    // Tua thời gian
    act(() => vi.advanceTimersByTime(300));
    expect(useDraftTradeStore.getState().contextNote).toBe('note bối cảnh');
  });

  test('Next disabled khi chưa chọn trend', () => {
    renderScreen();
    expect(screen.getByRole('button', { name: 'Tiếp tục' })).toBeDisabled();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  test('Next enable + navigate /trade/new/step3', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('radio', { name: 'Tăng' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    expect(mockNavigate).toHaveBeenCalledWith('/trade/new/step3');
  });

  test('Back → navigate /trade/new/step1', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: 'Quay lại' }));
    expect(mockNavigate).toHaveBeenCalledWith('/trade/new/step1');
  });

  test('Next flush note vào store ngay cả khi debounce chưa xong', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('radio', { name: 'Tăng' }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'flush' } });
    // KHÔNG đợi 300ms — bấm Next luôn
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    expect(useDraftTradeStore.getState().contextNote).toBe('flush');
    expect(mockNavigate).toHaveBeenCalledWith('/trade/new/step3');
  });

  test('mở lại sau khi đã có note trong store → textarea hiển thị note cũ', () => {
    useDraftTradeStore.getState().setField('contextNote', 'note cũ');
    renderScreen();
    expect(screen.getByRole('textbox')).toHaveValue('note cũ');
  });
});
