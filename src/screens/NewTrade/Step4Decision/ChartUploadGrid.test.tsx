import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

const {
  mockPickAndSave,
  mockReadChart,
  mockDeleteUnused,
  mockPasteClipboard,
  mockSaveFromPath,
} = vi.hoisted(() => ({
  mockPickAndSave: vi.fn(),
  mockReadChart: vi.fn(),
  mockDeleteUnused: vi.fn(),
  mockPasteClipboard: vi.fn(),
  mockSaveFromPath: vi.fn(),
}));

vi.mock('@/lib/storage/chartImages', () => ({
  pickAndSaveChartImage: mockPickAndSave,
  readChartImage: mockReadChart,
  deleteUnusedCharts: mockDeleteUnused,
  pasteChartFromClipboard: mockPasteClipboard,
  saveChartFromPath: mockSaveFromPath,
}));

// Mock getCurrentWindow — không cần listener thật trong test, chỉ cần unlisten function.
vi.mock('@tauri-apps/api/window', () => ({
  getCurrentWindow: () => ({
    onDragDropEvent: () => Promise.resolve(() => {}),
  }),
}));

import { ChartUploadGrid } from './ChartUploadGrid';

beforeEach(() => {
  mockPickAndSave.mockReset();
  mockReadChart.mockReset().mockResolvedValue('data:image/png;base64,xxx');
  mockDeleteUnused.mockReset().mockResolvedValue(undefined);
  mockPasteClipboard.mockReset();
  mockSaveFromPath.mockReset();
});

describe('ChartUploadGrid', () => {
  test('value=[] → render 4 ô trống với label đúng', () => {
    render(<ChartUploadGrid value={[]} onChange={vi.fn()} />);
    expect(screen.getByText('Thêm D1/H4')).toBeInTheDocument();
    expect(screen.getByText('Thêm H1')).toBeInTheDocument();
    expect(screen.getByText('Thêm M15')).toBeInTheDocument();
    expect(screen.getByText('Thêm Markup')).toBeInTheDocument();
    expect(screen.getByText('0/4 ảnh')).toBeInTheDocument();
  });

  test('value=[a,b] → 2 ô đầy + 2 ô trống (M15 + Markup)', () => {
    render(<ChartUploadGrid value={['/p/a.png', '/p/b.png']} onChange={vi.fn()} />);
    expect(screen.getByText('2/4 ảnh')).toBeInTheDocument();
    // 2 ô đầy có pill label
    expect(screen.getAllByText('D1/H4').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('H1').length).toBeGreaterThanOrEqual(1);
    // 2 ô trống còn lại
    expect(screen.getByText('Thêm M15')).toBeInTheDocument();
    expect(screen.getByText('Thêm Markup')).toBeInTheDocument();
    expect(screen.queryByText('Thêm D1/H4')).not.toBeInTheDocument();
  });

  test('click X ô có ảnh → onChange với array thiếu phần tử đó + deleteUnused', () => {
    const onChange = vi.fn();
    render(<ChartUploadGrid value={['/p/a.png', '/p/b.png']} onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: /Xoá ảnh D1\/H4/ }));
    expect(onChange).toHaveBeenCalledWith(['/p/b.png']);
    expect(mockDeleteUnused).toHaveBeenCalledWith(['/p/b.png'], ['/p/a.png']);
  });

  test('click ô trống → file picker → onChange thêm path mới', async () => {
    const onChange = vi.fn();
    mockPickAndSave.mockResolvedValue('/p/new.png');
    render(<ChartUploadGrid value={['/p/a.png']} onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'Thêm ảnh H1' }));

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(['/p/a.png', '/p/new.png']);
    });
  });

  test('value=[a,b] đã đầy 2 slot — drag-drop sẽ fill slot M15 (index 2)', async () => {
    // Test gián tiếp qua append behavior — khi gọi handleAddFromPromise,
    // onChange nhận [...value, newPath] → slot index = value.length (2 = M15)
    const onChange = vi.fn();
    mockPickAndSave.mockResolvedValue('/p/m15.png');
    render(<ChartUploadGrid value={['/p/a.png', '/p/b.png']} onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'Thêm ảnh M15' }));

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(['/p/a.png', '/p/b.png', '/p/m15.png']);
    });
  });

  test('value đầy 4 → vẫn render được nhưng không có ô trống', () => {
    render(
      <ChartUploadGrid
        value={['/p/a.png', '/p/b.png', '/p/c.png', '/p/d.png']}
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByText('4/4 ảnh')).toBeInTheDocument();
    expect(screen.queryByText(/Thêm/)).not.toBeInTheDocument();
  });
});
