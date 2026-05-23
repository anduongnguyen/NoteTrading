import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { useDraftTradeStore } from '@/stores/draftTradeStore';

const { mockNavigate } = vi.hoisted(() => ({ mockNavigate: vi.fn() }));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

import { Step3Timeframes } from './index';

function renderScreen() {
  return render(
    <MemoryRouter>
      <Step3Timeframes />
    </MemoryRouter>,
  );
}

/** Chọn trend cho 1 trong 3 timeframe (idx 0=H4, 1=H1, 2=M15). */
function selectTrend(timeframeIdx: number, trendLabel: 'Tăng' | 'Đi ngang' | 'Giảm') {
  const groups = screen.getAllByRole('radiogroup');
  fireEvent.click(within(groups[timeframeIdx]).getByRole('radio', { name: trendLabel }));
}

beforeEach(() => {
  mockNavigate.mockReset();
  useDraftTradeStore.getState().reset();
});

describe('Step3Timeframes', () => {
  test('render 3 radiogroup với aria-label H4/H1/M15', () => {
    renderScreen();
    const groups = screen.getAllByRole('radiogroup');
    expect(groups).toHaveLength(3);
    expect(groups[0]).toHaveAttribute('aria-label', 'H4');
    expect(groups[1]).toHaveAttribute('aria-label', 'H1');
    expect(groups[2]).toHaveAttribute('aria-label', 'M15');
  });

  test('mỗi radiogroup có 3 radio Tăng/Ngang/Giảm', () => {
    renderScreen();
    const groups = screen.getAllByRole('radiogroup');
    groups.forEach((g) => {
      expect(within(g).getAllByRole('radio')).toHaveLength(3);
    });
  });

  test('chưa đủ 3 khung → hint "Chọn xu hướng cho cả 3 khung"', () => {
    renderScreen();
    expect(screen.getByText(/Chọn xu hướng cho cả 3 khung/)).toBeInTheDocument();
  });

  test('chọn UP/UP/UP → ConsensusHint hiển thị STRONG BUY', () => {
    renderScreen();
    selectTrend(0, 'Tăng');
    selectTrend(1, 'Tăng');
    selectTrend(2, 'Tăng');
    expect(screen.getByText('Đồng thuận đa khung')).toBeInTheDocument();
    expect(screen.getByText('Tất cả khung đều tăng')).toBeInTheDocument();
    // STRONG = 3 sao đầy
    expect(screen.getByText('★★★')).toBeInTheDocument();
  });

  test('chọn UP/UP/SIDEWAYS → MEDIUM BUY (note "2/3 khung tăng")', () => {
    renderScreen();
    selectTrend(0, 'Tăng');
    selectTrend(1, 'Tăng');
    selectTrend(2, 'Đi ngang');
    expect(screen.getByText('2/3 khung tăng')).toBeInTheDocument();
    expect(screen.getByText('★★☆')).toBeInTheDocument();
  });

  test('chọn UP/DOWN/SIDEWAYS → WAIT WEAK', () => {
    renderScreen();
    selectTrend(0, 'Tăng');
    selectTrend(1, 'Giảm');
    selectTrend(2, 'Đi ngang');
    expect(screen.getByText('Tín hiệu không rõ ràng')).toBeInTheDocument();
    expect(screen.getByText('★☆☆')).toBeInTheDocument();
  });

  test('store được set đúng từng field h4Trend/h1Trend/m15Trend', () => {
    renderScreen();
    selectTrend(0, 'Tăng');
    selectTrend(1, 'Giảm');
    selectTrend(2, 'Đi ngang');
    const s = useDraftTradeStore.getState();
    expect(s.h4Trend).toBe('UP');
    expect(s.h1Trend).toBe('DOWN');
    expect(s.m15Trend).toBe('SIDEWAYS');
  });

  test('Next disabled khi chưa đủ 3 khung', () => {
    renderScreen();
    selectTrend(0, 'Tăng');
    selectTrend(1, 'Tăng');
    // M15 chưa chọn
    expect(screen.getByRole('button', { name: 'Tiếp tục' })).toBeDisabled();
  });

  test('Next enable + navigate /trade/new/step4 khi đủ 3 khung', () => {
    renderScreen();
    selectTrend(0, 'Tăng');
    selectTrend(1, 'Tăng');
    selectTrend(2, 'Tăng');
    const nextBtn = screen.getByRole('button', { name: 'Tiếp tục' });
    expect(nextBtn).not.toBeDisabled();
    fireEvent.click(nextBtn);
    expect(mockNavigate).toHaveBeenCalledWith('/trade/new/step4');
  });

  test('Back → navigate /trade/new/step2', () => {
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: 'Quay lại' }));
    expect(mockNavigate).toHaveBeenCalledWith('/trade/new/step2');
  });
});
