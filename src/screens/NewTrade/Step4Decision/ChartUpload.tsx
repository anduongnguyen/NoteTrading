import { getCurrentWindow } from '@tauri-apps/api/window';
import { CloudUpload, ImageIcon, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  deleteChartImage,
  pasteChartFromClipboard,
  pickAndSaveChartImage,
  readChartImage,
  saveChartFromPath,
} from '@/lib/storage/chartImages';

interface ChartUploadProps {
  value: string | null;
  onChange: (path: string | null) => void;
}

/**
 * Upload / preview / xoá ảnh chart. 3 cách upload:
 *   1. File picker (`pickAndSaveChartImage`)
 *   2. Paste clipboard (`pasteChartFromClipboard`)
 *   3. Drag-drop file vào cửa sổ (Tauri `onDragDropEvent`)
 *
 * Lưu ý: drag-drop bắt ở mức cửa sổ — drop ở bất cứ đâu trong cửa sổ đều upload
 * (Tauri `dragDropEnabled=true` mặc định khiến HTML5 drag-drop events không fire).
 *
 * Khi chuyển/xóa ảnh — file cũ trong AppData/charts/ bị xoá để không leak.
 * Khi store reset (sau finalize trade) → KHÔNG xoá vì ảnh đã link tới DB record.
 */
export function ChartUpload({ value, onChange }: ChartUploadProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Load preview khi value đổi
  useEffect(() => {
    if (!value) {
      setPreviewUrl(null);
      return;
    }
    let cancelled = false;
    void readChartImage(value)
      .then((url) => {
        if (!cancelled) setPreviewUrl(url);
      })
      .catch(() => {
        if (!cancelled) setPreviewUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [value]);

  // Listen Tauri drag-drop ở mức cửa sổ
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    void getCurrentWindow()
      .onDragDropEvent((event) => {
        if (event.payload.type === 'over') {
          setIsDragOver(true);
        } else if (event.payload.type === 'leave') {
          setIsDragOver(false);
        } else if (event.payload.type === 'drop') {
          setIsDragOver(false);
          const paths = event.payload.paths;
          if (paths.length > 0) {
            void handleNewPath(saveChartFromPath(paths[0]));
          }
        }
      })
      .then((u) => {
        unlisten = u;
      });
    return () => {
      if (unlisten) unlisten();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Centralized: nhận Promise tạo path mới, xoá path cũ nếu có, gọi onChange. */
  const handleNewPath = async (newPathPromise: Promise<string | null>) => {
    setIsProcessing(true);
    setErrorMsg(null);
    try {
      const newPath = await newPathPromise;
      if (!newPath) return;
      if (value && value !== newPath) {
        await deleteChartImage(value);
      }
      onChange(newPath);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không lưu được ảnh');
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePickFile = () => void handleNewPath(pickAndSaveChartImage());

  const handlePaste = () =>
    void (async () => {
      const result = await pasteChartFromClipboard();
      if (result === null) {
        setErrorMsg('Clipboard không có ảnh — hãy screenshot rồi paste.');
        return;
      }
      await handleNewPath(Promise.resolve(result));
    })();

  const handleDelete = () =>
    void (async () => {
      if (!value) return;
      setIsProcessing(true);
      try {
        await deleteChartImage(value);
        onChange(null);
      } finally {
        setIsProcessing(false);
      }
    })();

  // State B: đã có ảnh
  if (value !== null) {
    const filename = value.split(/[/\\]/).pop() ?? value;
    return (
      <div>
        <div className="overflow-hidden rounded-md border border-border bg-surface-secondary">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Chart preview"
              className="block max-h-[200px] w-full object-contain"
            />
          ) : (
            <div className="flex h-[120px] items-center justify-center text-label text-ink-tertiary">
              Đang tải ảnh…
            </div>
          )}
        </div>
        <div className="mt-2 flex items-center justify-between gap-2">
          <p className="truncate font-mono text-[11px] text-ink-tertiary" title={filename}>
            <ImageIcon size={11} className="mr-1 inline" aria-hidden />
            {filename}
          </p>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={handlePickFile}
              disabled={isProcessing}
              className="h-8 rounded-md border border-border bg-surface px-2 text-label font-medium text-ink hover:border-border-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:opacity-40"
            >
              Thay ảnh
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={isProcessing}
              className="flex h-8 items-center gap-1 rounded-md border border-bearish-bg bg-bearish-bg px-2 text-label font-medium text-bearish hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:opacity-40"
            >
              <Trash2 size={12} aria-hidden />
              Xóa
            </button>
          </div>
        </div>
        {errorMsg && <p className="mt-1.5 text-label text-bearish">{errorMsg}</p>}
      </div>
    );
  }

  // State A: chưa có ảnh
  const borderClass = isDragOver
    ? 'border-info bg-info-bg'
    : 'border-border bg-surface-secondary';
  return (
    <div>
      <div
        className={`flex flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed px-4 py-6 text-center transition-colors ${borderClass}`}
      >
        <CloudUpload size={28} className="text-ink-tertiary" aria-hidden />
        <p className="text-[13px] leading-relaxed text-ink-secondary">
          Bấm để chọn ảnh, kéo thả, hoặc paste (Ctrl+V)
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={handlePickFile}
            disabled={isProcessing}
            className="h-9 rounded-md border border-border bg-surface px-3 text-label font-medium text-ink hover:border-border-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:opacity-40"
          >
            {isProcessing ? 'Đang lưu…' : 'Chọn file'}
          </button>
          <button
            type="button"
            onClick={handlePaste}
            disabled={isProcessing}
            className="h-9 rounded-md border border-border bg-surface px-3 text-label font-medium text-ink hover:border-border-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:opacity-40"
          >
            Paste từ clipboard
          </button>
        </div>
      </div>
      {errorMsg && <p className="mt-1.5 text-label text-bearish">{errorMsg}</p>}
    </div>
  );
}
