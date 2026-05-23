import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

// Mock chartImages — chứa toàn bộ ranh giới Tauri
const {
  mockPick,
  mockPaste,
  mockDelete,
  mockRead,
  mockSaveFromPath,
} = vi.hoisted(() => ({
  mockPick: vi.fn(),
  mockPaste: vi.fn(),
  mockDelete: vi.fn().mockResolvedValue(undefined),
  mockRead: vi.fn(),
  mockSaveFromPath: vi.fn(),
}));

vi.mock('@/lib/storage/chartImages', () => ({
  pickAndSaveChartImage: mockPick,
  pasteChartFromClipboard: mockPaste,
  deleteChartImage: mockDelete,
  readChartImage: mockRead,
  saveChartFromPath: mockSaveFromPath,
}));

// Mock Tauri window — drag-drop listener
const { mockUnlisten, mockOnDragDrop } = vi.hoisted(() => ({
  mockUnlisten: vi.fn(),
  mockOnDragDrop: vi.fn(),
}));

vi.mock('@tauri-apps/api/window', () => ({
  getCurrentWindow: () => ({
    onDragDropEvent: mockOnDragDrop,
  }),
}));

import { ChartUpload } from './ChartUpload';

beforeEach(() => {
  mockPick.mockReset();
  mockPaste.mockReset();
  mockDelete.mockClear();
  mockRead.mockReset().mockResolvedValue('data:image/png;base64,stub');
  mockSaveFromPath.mockReset();
  mockOnDragDrop.mockReset().mockResolvedValue(mockUnlisten);
  mockUnlisten.mockReset();
});

describe('ChartUpload — State A (chưa có ảnh)', () => {
  test('render upload area với 2 nút', () => {
    render(<ChartUpload value={null} onChange={vi.fn()} />);
    expect(screen.getByText(/Bấm để chọn ảnh/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chọn file' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Paste từ clipboard' })).toBeInTheDocument();
  });

  test('click "Chọn file" → gọi pickAndSave + onChange', async () => {
    mockPick.mockResolvedValueOnce('/abs/saved/chart.png');
    const onChange = vi.fn();
    render(<ChartUpload value={null} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Chọn file' }));
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith('/abs/saved/chart.png');
    });
  });

  test('click "Chọn file" mà user cancel dialog (null) → không onChange', async () => {
    mockPick.mockResolvedValueOnce(null);
    const onChange = vi.fn();
    render(<ChartUpload value={null} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Chọn file' }));
    await waitFor(() => {
      expect(mockPick).toHaveBeenCalled();
    });
    expect(onChange).not.toHaveBeenCalled();
  });

  test('click "Paste" thành công → onChange', async () => {
    mockPaste.mockResolvedValueOnce('/abs/from-clipboard.png');
    const onChange = vi.fn();
    render(<ChartUpload value={null} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Paste từ clipboard' }));
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith('/abs/from-clipboard.png');
    });
  });

  test('click "Paste" mà clipboard không có ảnh → hiện thông báo lỗi nhẹ', async () => {
    mockPaste.mockResolvedValueOnce(null);
    const onChange = vi.fn();
    render(<ChartUpload value={null} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Paste từ clipboard' }));
    await waitFor(() => {
      expect(screen.getByText(/Clipboard không có ảnh/)).toBeInTheDocument();
    });
    expect(onChange).not.toHaveBeenCalled();
  });

  test('drag-drop listener được đăng ký khi mount', () => {
    render(<ChartUpload value={null} onChange={vi.fn()} />);
    expect(mockOnDragDrop).toHaveBeenCalledTimes(1);
  });
});

describe('ChartUpload — State B (đã có ảnh)', () => {
  test('render preview img + 2 nút Thay ảnh / Xóa', async () => {
    render(<ChartUpload value="/abs/chart.png" onChange={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByAltText('Chart preview')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Thay ảnh' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Xóa/ })).toBeInTheDocument();
  });

  test('hiển thị filename rút gọn dưới preview', async () => {
    render(<ChartUpload value="/abs/path/to/chart-12345-abcdef.png" onChange={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText('chart-12345-abcdef.png')).toBeInTheDocument();
    });
  });

  test('click "Xóa" → gọi deleteChartImage + onChange(null)', async () => {
    const onChange = vi.fn();
    render(<ChartUpload value="/abs/chart.png" onChange={onChange} />);
    await waitFor(() => screen.getByRole('button', { name: /Xóa/ }));
    fireEvent.click(screen.getByRole('button', { name: /Xóa/ }));
    await waitFor(() => {
      expect(mockDelete).toHaveBeenCalledWith('/abs/chart.png');
      expect(onChange).toHaveBeenCalledWith(null);
    });
  });

  test('click "Thay ảnh" → pickAndSave + xoá ảnh cũ + onChange ảnh mới', async () => {
    mockPick.mockResolvedValueOnce('/abs/new-chart.png');
    const onChange = vi.fn();
    render(<ChartUpload value="/abs/old-chart.png" onChange={onChange} />);
    await waitFor(() => screen.getByRole('button', { name: 'Thay ảnh' }));
    fireEvent.click(screen.getByRole('button', { name: 'Thay ảnh' }));
    await waitFor(() => {
      expect(mockDelete).toHaveBeenCalledWith('/abs/old-chart.png');
      expect(onChange).toHaveBeenCalledWith('/abs/new-chart.png');
    });
  });
});
