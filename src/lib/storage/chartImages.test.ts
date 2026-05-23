import { beforeEach, describe, expect, test, vi } from 'vitest';

const {
  mockWriteFile,
  mockReadFile,
  mockMkdir,
  mockExists,
  mockRemove,
  mockAppDataDir,
  mockJoin,
} = vi.hoisted(() => ({
  mockWriteFile: vi.fn().mockResolvedValue(undefined),
  mockReadFile: vi.fn(),
  mockMkdir: vi.fn().mockResolvedValue(undefined),
  mockExists: vi.fn().mockResolvedValue(true),
  mockRemove: vi.fn().mockResolvedValue(undefined),
  mockAppDataDir: vi.fn().mockResolvedValue('/test/AppData'),
  mockJoin: vi.fn((...parts: string[]) => parts.join('/')),
}));

vi.mock('@tauri-apps/plugin-fs', () => ({
  writeFile: mockWriteFile,
  readFile: mockReadFile,
  mkdir: mockMkdir,
  exists: mockExists,
  remove: mockRemove,
  BaseDirectory: { AppData: 1 },
}));

vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: mockAppDataDir,
  join: mockJoin,
}));

// pasteChartFromClipboard và pickAndSaveChartImage import từ dialog + clipboard-manager
// — không test trực tiếp ở đây (cần canvas/clipboard runtime), chỉ stub để import không fail.
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));
vi.mock('@tauri-apps/plugin-clipboard-manager', () => ({ readImage: vi.fn() }));

import {
  deleteChartImage,
  readChartImage,
  saveChartFromBase64,
  saveChartImage,
} from './chartImages';

beforeEach(() => {
  mockWriteFile.mockClear();
  mockReadFile.mockReset();
  mockMkdir.mockClear();
  mockExists.mockReset().mockResolvedValue(true);
  mockRemove.mockReset().mockResolvedValue(undefined);
});

describe('saveChartImage', () => {
  test('tạo filename theo pattern chart-{ts}-{rand6}.{ext}', async () => {
    const data = new Uint8Array([1, 2, 3]);
    const path = await saveChartImage(data, 'png');
    expect(path).toMatch(/charts\/chart-\d+-[a-z0-9]{6}\.png$/);
    expect(mockWriteFile).toHaveBeenCalledTimes(1);
  });

  test('normalize extension viết hoa và dấu chấm đầu', async () => {
    const path = await saveChartImage(new Uint8Array(), '.JPG');
    expect(path).toMatch(/\.jpg$/);
  });

  test('mkdir chỉ chạy khi charts/ chưa tồn tại', async () => {
    mockExists.mockResolvedValueOnce(false);
    await saveChartImage(new Uint8Array(), 'png');
    expect(mockMkdir).toHaveBeenCalledWith(
      'charts',
      expect.objectContaining({ recursive: true }),
    );
  });
});

describe('saveChartFromBase64', () => {
  test('parse data URL prefix → detect extension đúng', async () => {
    // "SGVsbG8=" là base64 hợp lệ ("Hello") — payload không quan trọng, chỉ test detect extension
    await saveChartFromBase64('data:image/jpeg;base64,SGVsbG8=');
    const callPath = mockWriteFile.mock.calls[0]?.[0] as string;
    expect(callPath).toMatch(/\.jpeg$/);
  });

  test('không có prefix → mặc định PNG', async () => {
    await saveChartFromBase64('SGVsbG8='); // base64 "Hello"
    const callPath = mockWriteFile.mock.calls[0]?.[0] as string;
    expect(callPath).toMatch(/\.png$/);
  });

  test('parse data URL webp', async () => {
    await saveChartFromBase64('data:image/webp;base64,SGVsbG8=');
    const callPath = mockWriteFile.mock.calls[0]?.[0] as string;
    expect(callPath).toMatch(/\.webp$/);
  });
});

describe('readChartImage', () => {
  test('convert Uint8Array → data URL base64', async () => {
    mockReadFile.mockResolvedValueOnce(new Uint8Array([72, 105])); // "Hi"
    const url = await readChartImage('/abs/path/chart.png');
    expect(url).toBe('data:image/png;base64,SGk=');
  });

  test('detect MIME type từ extension .jpg → image/jpeg', async () => {
    mockReadFile.mockResolvedValueOnce(new Uint8Array([1]));
    const url = await readChartImage('/abs/path/chart.jpg');
    expect(url).toMatch(/^data:image\/jpeg;base64,/);
  });

  test('detect MIME type từ extension .webp', async () => {
    mockReadFile.mockResolvedValueOnce(new Uint8Array([1]));
    const url = await readChartImage('/abs/path/chart.webp');
    expect(url).toMatch(/^data:image\/webp;base64,/);
  });
});

describe('deleteChartImage', () => {
  test('xoá file khi tồn tại', async () => {
    mockExists.mockResolvedValueOnce(true);
    await deleteChartImage('/abs/path/chart.png');
    expect(mockRemove).toHaveBeenCalledWith('/abs/path/chart.png');
  });

  test('idempotent — file không tồn tại không throw', async () => {
    mockExists.mockResolvedValueOnce(false);
    await expect(deleteChartImage('/missing.png')).resolves.toBeUndefined();
    expect(mockRemove).not.toHaveBeenCalled();
  });

  test('idempotent — remove fail không throw', async () => {
    mockExists.mockResolvedValueOnce(true);
    mockRemove.mockRejectedValueOnce(new Error('file busy'));
    await expect(deleteChartImage('/abs/path/chart.png')).resolves.toBeUndefined();
  });
});
