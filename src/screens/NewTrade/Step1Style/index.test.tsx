import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { useDraftTradeStore } from '@/stores/draftTradeStore';

const { mockNavigate } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

import { Step1Style } from './index';

function renderScreen() {
  return render(
    <MemoryRouter>
      <Step1Style />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mockNavigate.mockReset();
  useDraftTradeStore.getState().reset();
});

describe('Step1Style', () => {
  test('render 5 style cards', () => {
    renderScreen();
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(5);
    expect(screen.getByRole('radio', { name: /SMC/ })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Kết hợp/ })).toBeInTheDocument();
  });

  test('mặc định mọi card aria-checked=false', () => {
    renderScreen();
    screen.getAllByRole('radio').forEach((card) => {
      expect(card).toHaveAttribute('aria-checked', 'false');
    });
  });

  test('click 1 card → store update đúng value và aria-checked=true', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('radio', { name: /SMC/ }));
    expect(useDraftTradeStore.getState().style).toBe('SMC');
    expect(screen.getByRole('radio', { name: /SMC/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  test('click card khác → chỉ 1 card selected', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('radio', { name: /SMC/ }));
    fireEvent.click(screen.getByRole('radio', { name: /ICT/ }));
    expect(useDraftTradeStore.getState().style).toBe('ICT');
    expect(screen.getByRole('radio', { name: /SMC/ })).toHaveAttribute(
      'aria-checked',
      'false',
    );
    expect(screen.getByRole('radio', { name: /ICT/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  test('nút "Tiếp tục" bị disable khi chưa chọn', () => {
    renderScreen();
    expect(screen.getByRole('button', { name: 'Tiếp tục' })).toBeDisabled();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  test('chọn xong → nút "Tiếp tục" enable, click navigate /trade/new/step2', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('radio', { name: /SMC/ }));
    const nextBtn = screen.getByRole('button', { name: 'Tiếp tục' });
    expect(nextBtn).not.toBeDisabled();
    fireEvent.click(nextBtn);
    expect(mockNavigate).toHaveBeenCalledWith('/trade/new/step2');
  });

  test('keyboard: focus card + Space → select', async () => {
    const user = userEvent.setup();
    renderScreen();
    const smcCard = screen.getByRole('radio', { name: /SMC/ });
    smcCard.focus();
    expect(smcCard).toHaveFocus();
    await user.keyboard(' ');
    expect(useDraftTradeStore.getState().style).toBe('SMC');
  });

  test('keyboard: focus card + Enter → select', async () => {
    const user = userEvent.setup();
    renderScreen();
    const ictCard = screen.getByRole('radio', { name: /ICT/ });
    ictCard.focus();
    await user.keyboard('{Enter}');
    expect(useDraftTradeStore.getState().style).toBe('ICT');
  });

  test('click "Đóng" navigate /home (draft vẫn còn trong store)', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('radio', { name: /SMC/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Đóng' }));
    expect(mockNavigate).toHaveBeenCalledWith('/home');
    // Store giữ nguyên — phase sau confirm dialog sẽ cho user chọn xoá
    expect(useDraftTradeStore.getState().style).toBe('SMC');
  });

  test('hiển thị title và subtitle', () => {
    renderScreen();
    expect(screen.getByText('Phong cách giao dịch')).toBeInTheDocument();
    expect(screen.getByText('Bạn dùng phương pháp nào?')).toBeInTheDocument();
    expect(screen.getByText('Bước 1/5')).toBeInTheDocument();
  });
});
