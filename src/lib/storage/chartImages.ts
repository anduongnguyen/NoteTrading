import { appDataDir, join } from '@tauri-apps/api/path';
import { open } from '@tauri-apps/plugin-dialog';
import {
  BaseDirectory,
  exists,
  mkdir,
  readFile,
  remove,
  writeFile,
} from '@tauri-apps/plugin-fs';
import { readImage } from '@tauri-apps/plugin-clipboard-manager';

/**
 * Lưu / đọc / xoá ảnh chart trong `%APPDATA%/com.notetrading.app/charts/`.
 *
 * Ảnh KHÔNG bao giờ vào DB — chỉ lưu path. Filename theo pattern
 * `chart-{timestamp_ms}-{random6}.{ext}` để tránh collision.
 *
 * Tham chiếu:
 *   - .claude/memory/decisions.md ("Không lưu ảnh chart vào DB")
 *   - .claude/rules/tauri-build.md (Storage paths)
 */

const CHARTS_DIR = 'charts';
const RANDOM_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';

function randomId(length = 6): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += RANDOM_CHARS[Math.floor(Math.random() * RANDOM_CHARS.length)];
  }
  return out;
}

function extensionFromPath(filePath: string): string {
  const match = /\.([a-zA-Z0-9]+)$/.exec(filePath);
  return match ? match[1].toLowerCase() : 'png';
}

function mimeFromExtension(ext: string): string {
  const lower = ext.toLowerCase();
  if (lower === 'jpg' || lower === 'jpeg') return 'image/jpeg';
  return `image/${lower}`;
}

/** Đảm bảo thư mục `charts/` tồn tại trong AppData; trả về path tuyệt đối. */
export async function getChartsDir(): Promise<string> {
  const dirExists = await exists(CHARTS_DIR, { baseDir: BaseDirectory.AppData });
  if (!dirExists) {
    await mkdir(CHARTS_DIR, { baseDir: BaseDirectory.AppData, recursive: true });
  }
  const appData = await appDataDir();
  return join(appData, CHARTS_DIR);
}

/**
 * Lưu binary image vào charts dir. Filename: `chart-{ts}-{rand6}.{ext}`.
 * Trả về path tuyệt đối của file vừa lưu.
 */
export async function saveChartImage(
  data: Uint8Array,
  extension: string,
): Promise<string> {
  await getChartsDir();
  const cleanExt = extension.replace(/^\./, '').toLowerCase() || 'png';
  const filename = `chart-${Date.now()}-${randomId()}.${cleanExt}`;
  const relativePath = `${CHARTS_DIR}/${filename}`;
  await writeFile(relativePath, data, { baseDir: BaseDirectory.AppData });
  const appData = await appDataDir();
  return join(appData, relativePath);
}

/** Giải mã base64 (có/không có data URL prefix) và lưu. */
export async function saveChartFromBase64(base64: string): Promise<string> {
  let payload = base64;
  let mimeExt = 'png';
  const dataUrlMatch = /^data:(image\/[a-zA-Z]+);base64,(.+)$/.exec(base64);
  if (dataUrlMatch) {
    const [, mime, b64] = dataUrlMatch;
    payload = b64;
    mimeExt = mime.split('/')[1] ?? 'png';
  }
  // atob trả về binary string — convert sang Uint8Array
  const binaryString = atob(payload);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return saveChartImage(bytes, mimeExt);
}

/** Lưu image từ Blob (vd: từ drag-drop của browser hoặc fetch). */
export async function saveChartFromBlob(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const mime = blob.type || 'image/png';
  const ext = mime.split('/')[1] ?? 'png';
  return saveChartImage(bytes, ext);
}

/** Đọc file từ path tuyệt đối → save vào charts dir. Dùng cho drag-drop của Tauri. */
export async function saveChartFromPath(absolutePath: string): Promise<string> {
  const data = await readFile(absolutePath);
  const ext = extensionFromPath(absolutePath);
  return saveChartImage(data, ext);
}

/** Mở dialog chọn file, lưu vào charts dir. Trả về null nếu user cancel. */
export async function pickAndSaveChartImage(): Promise<string | null> {
  const selected = await open({
    multiple: false,
    filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }],
  });
  if (!selected || Array.isArray(selected)) return null;
  return saveChartFromPath(selected);
}

/**
 * Đọc ảnh từ clipboard và lưu. Trả về null nếu clipboard không có ảnh.
 * Clipboard API trả về raw RGBA — encode lại thành PNG qua OffscreenCanvas.
 */
export async function pasteChartFromClipboard(): Promise<string | null> {
  try {
    const image = await readImage();
    if (!image) return null;
    const rgba = await image.rgba();
    const { width, height } = await image.size();

    // Mã hoá RGBA → PNG qua canvas
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Không tạo được canvas context');
    const imageData = new ImageData(new Uint8ClampedArray(rgba), width, height);
    ctx.putImageData(imageData, 0, 0);
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    return saveChartImage(bytes, 'png');
  } catch {
    return null;
  }
}

/** Đọc file và trả về data URL để hiển thị `<img src={url}>`. */
export async function readChartImage(absolutePath: string): Promise<string> {
  const data = await readFile(absolutePath);
  const ext = extensionFromPath(absolutePath);
  const mime = mimeFromExtension(ext);
  // Convert Uint8Array → base64 (chunked để tránh stack overflow với ảnh lớn)
  const CHUNK = 0x8000;
  let binary = '';
  for (let i = 0; i < data.length; i += CHUNK) {
    binary += String.fromCharCode.apply(
      null,
      Array.from(data.subarray(i, Math.min(i + CHUNK, data.length))),
    );
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

/** Xoá file. Idempotent — không throw nếu file không tồn tại. */
export async function deleteChartImage(absolutePath: string): Promise<void> {
  try {
    const fileExists = await exists(absolutePath);
    if (!fileExists) return;
    await remove(absolutePath);
  } catch {
    // Idempotent — silent fail
  }
}

/**
 * Xoá các file trong `previousPaths` mà không còn xuất hiện trong `currentPaths`.
 * Dùng khi user thay/xoá slot ảnh — tránh leak file trên disk.
 *
 * Idempotent + best-effort: lỗi ở 1 file không chặn các file khác.
 */
export async function deleteUnusedCharts(
  currentPaths: readonly string[],
  previousPaths: readonly string[],
): Promise<void> {
  const keep = new Set(currentPaths);
  const toDelete = previousPaths.filter((p) => p && !keep.has(p));
  await Promise.all(toDelete.map((p) => deleteChartImage(p)));
}
