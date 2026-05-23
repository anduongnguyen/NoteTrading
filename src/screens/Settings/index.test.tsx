import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { UserSettings } from '@/types/db';

const { mockNavigate, mockGetSettings, mockUpdateSettings } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  mockGetSettings: vi.fn(),
  mockUpdateSettings: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('@/lib/db/repositories/settingsRepo', () => ({
  getSettings: mockGetSettings,
  updateSettings: mockUpdateSettings,
}));

import { Settings } from './index';

function makeSettings(overrides: Partial<UserSettings> = {}): UserSettings {
  return {
    id: 1,
    currency: 'USD',
    default_risk_pct: 1,
    claude_api_key: null,
    theme: 'light',
    language: 'vi',
    created_at: 0,
    updated_at: 0,
    ...overrides,
  };
}

function renderSettings() {
  return render(
    <MemoryRouter>
      <Settings />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mockNavigate.mockReset();
  mockGetSettings.mockReset().mockResolvedValue(makeSettings());
  mockUpdateSettings.mockReset().mockResolvedValue(undefined);
});

describe('Settings — render', () => {
  test('hiện 4 section: currency, risk, theme, api key', async () => {
    renderSettings();
    await waitFor(() => screen.getByText('Đơn vị tiền tệ'));
    expect(screen.getByText('Rủi ro mặc định / lệnh')).toBeInTheDocument();
    expect(screen.getByText('Giao diện')).toBeInTheDocument();
    expect(screen.getByText('Claude API key')).toBeInTheDocument();
    expect(screen.getByText(/Về NoteTrading/)).toBeInTheDocument();
  });

  test('default values từ DB → UI sync', async () => {
    mockGetSettings.mockResolvedValue(
      makeSettings({
        currency: 'EUR',
        default_risk_pct: 2,
        theme: 'dark',
        claude_api_key: 'sk-ant-xxx',
      }),
    );
    renderSettings();
    await waitFor(() => screen.getByRole('radio', { name: /EUR/ }));
    expect(screen.getByRole('radio', { name: /EUR/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: '2%' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: /Tối/ })).toHaveAttribute('aria-checked', 'true');
  });
});

describe('Settings — autosave', () => {
  test('đổi currency → updateSettings({currency}) + toast "Đã lưu"', async () => {
    renderSettings();
    await waitFor(() => screen.getByRole('radio', { name: /VND/ }));

    fireEvent.click(screen.getByRole('radio', { name: /VND/ }));

    await waitFor(() => {
      expect(mockUpdateSettings).toHaveBeenCalledWith({ currency: 'VND' });
    });
    await waitFor(() => {
      expect(screen.getByText('Đã lưu')).toBeInTheDocument();
    });
  });

  test('đổi risk preset → updateSettings({default_risk_pct})', async () => {
    renderSettings();
    await waitFor(() => screen.getByRole('radio', { name: '2%' }));

    fireEvent.click(screen.getByRole('radio', { name: '2%' }));

    await waitFor(() => {
      expect(mockUpdateSettings).toHaveBeenCalledWith({ default_risk_pct: 2 });
    });
  });

  test('đổi theme → updateSettings({theme})', async () => {
    renderSettings();
    await waitFor(() => screen.getByRole('radio', { name: /Tối/ }));

    fireEvent.click(screen.getByRole('radio', { name: /Tối/ }));

    await waitFor(() => {
      expect(mockUpdateSettings).toHaveBeenCalledWith({ theme: 'dark' });
    });
  });

  test('save fail → revert UI + hiện error', async () => {
    mockUpdateSettings.mockRejectedValueOnce(new Error('DB locked'));
    renderSettings();
    await waitFor(() => screen.getByRole('radio', { name: /VND/ }));

    fireEvent.click(screen.getByRole('radio', { name: /VND/ }));

    await waitFor(() => {
      expect(screen.getByText(/DB locked/)).toBeInTheDocument();
    });
    // Revert: VND không còn được chọn
    expect(screen.getByRole('radio', { name: /VND/ })).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('radio', { name: /USD/ })).toHaveAttribute('aria-checked', 'true');
  });
});

describe('Settings — API key', () => {
  test('gõ API key → debounce → updateSettings({claude_api_key})', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderSettings();
    await waitFor(() => screen.getByPlaceholderText('sk-ant-...'));

    mockUpdateSettings.mockClear();
    fireEvent.change(screen.getByPlaceholderText('sk-ant-...'), {
      target: { value: 'sk-ant-abc123' },
    });

    await act(async () => {
      vi.advanceTimersByTime(600);
    });

    await waitFor(() => {
      expect(mockUpdateSettings).toHaveBeenCalledWith({
        claude_api_key: 'sk-ant-abc123',
      });
    });
    vi.useRealTimers();
  });

  test('toggle eye icon → input type đổi giữa password ↔ text', async () => {
    renderSettings();
    await waitFor(() => screen.getByPlaceholderText('sk-ant-...'));

    const input = screen.getByPlaceholderText('sk-ant-...') as HTMLInputElement;
    expect(input.type).toBe('password');

    fireEvent.click(screen.getByRole('button', { name: 'Hiện API key' }));
    expect(input.type).toBe('text');

    fireEvent.click(screen.getByRole('button', { name: 'Ẩn API key' }));
    expect(input.type).toBe('password');
  });

  test('Xoá toàn bộ key → save null', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    mockGetSettings.mockResolvedValue(makeSettings({ claude_api_key: 'sk-existing' }));
    renderSettings();
    await waitFor(() => screen.getByDisplayValue('sk-existing'));

    mockUpdateSettings.mockClear();
    fireEvent.change(screen.getByDisplayValue('sk-existing'), {
      target: { value: '' },
    });

    await act(async () => {
      vi.advanceTimersByTime(600);
    });

    await waitFor(() => {
      expect(mockUpdateSettings).toHaveBeenCalledWith({ claude_api_key: null });
    });
    vi.useRealTimers();
  });
});

describe('Settings — navigation', () => {
  test('click back → navigate(-1)', async () => {
    renderSettings();
    await waitFor(() => screen.getByText('Đơn vị tiền tệ'));
    fireEvent.click(screen.getByRole('button', { name: 'Quay lại' }));
    expect(mockNavigate).toHaveBeenCalledWith(-1);
  });
});
