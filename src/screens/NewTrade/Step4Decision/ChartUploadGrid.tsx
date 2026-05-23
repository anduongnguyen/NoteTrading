import { getCurrentWindow } from '@tauri-apps/api/window';
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  deleteUnusedCharts,
  pasteChartFromClipboard,
  pickAndSaveChartImage,
  readChartImage,
  saveChartFromPath,
} from '@/lib/storage/chartImages';
import { CHART_SLOT_COUNT, getChartSlotLabel } from '@/types/db';

interface ChartUploadGridProps {
  /** Mảng path (0..CHART_SLOT_COUNT). Mỗi index map tới 1 slot label. */
  value: string[];
  onChange: (paths: string[]) => void;
}

/**
 * Grid 2x2 — tối đa 4 ảnh chart đa khung. Slot index → label suy ra từ
 * `CHART_SLOT_LABELS` (0=D1/H4, 1=H1, 2=M15, 3=Markup).
 *
 * 3 cách upload:
 *   1. Click slot trống cụ thể → file picker (lưu vào slot đó)
 *   2. Drag-drop file vào cửa sổ → fill slot trống đầu tiên (auto)
 *   3. Paste clipboard (Ctrl+V global) → fill slot trống đầu tiên (auto)
 *
 * Click ảnh đã có → zoom modal có navigation (arrow keys).
 * Click nút X trên ảnh → xoá file + dồn array (giữ slot trống ở cuối).
 */
export function ChartUploadGrid({ value, onChange }: ChartUploadGridProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [zoomIndex, setZoomIndex] = useState<number | null>(null);

  // Listen window-level drag-drop + global paste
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
          if (paths.length > 0 && value.length < CHART_SLOT_COUNT) {
            void handleAddFromPromise(saveChartFromPath(paths[0]));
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
  }, [value]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && /input|textarea/i.test(target.tagName)) return;
      if (value.length >= CHART_SLOT_COUNT) return;
      e.preventDefault();
      void (async () => {
        const result = await pasteChartFromClipboard();
        if (result === null) {
          setErrorMsg('Clipboard không có ảnh — hãy screenshot rồi paste.');
          return;
        }
        await handleAddFromPromise(Promise.resolve(result));
      })();
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const handleAddFromPromise = async (pathPromise: Promise<string | null>) => {
    setIsProcessing(true);
    setErrorMsg(null);
    try {
      const newPath = await pathPromise;
      if (!newPath) return;
      onChange([...value, newPath]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không lưu được ảnh');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleClickEmptySlot = () => void handleAddFromPromise(pickAndSaveChartImage());

  const handleRemoveSlot = (index: number) => {
    const removed = value[index];
    const next = value.filter((_, i) => i !== index);
    onChange(next);
    if (removed) void deleteUnusedCharts(next, [removed]);
  };

  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between">
        <p className="text-[13px] font-medium text-ink-secondary">Ảnh biểu đồ TradingView</p>
        <p className="text-[11px] text-ink-tertiary">
          {value.length}/{CHART_SLOT_COUNT} ảnh
        </p>
      </div>
      <p className="mb-2 text-[11px] text-ink-tertiary">
        Tối đa {CHART_SLOT_COUNT} ảnh · Bấm để chọn, kéo thả, hoặc paste
      </p>

      <div
        className={`grid grid-cols-2 gap-2 ${isDragOver ? 'rounded-md ring-2 ring-info' : ''}`}
      >
        {Array.from({ length: CHART_SLOT_COUNT }, (_, i) => {
          const path = value[i] ?? null;
          if (path !== null) {
            return (
              <FilledSlot
                key={i}
                index={i}
                path={path}
                onZoom={() => setZoomIndex(i)}
                onRemove={() => handleRemoveSlot(i)}
                disabled={isProcessing}
              />
            );
          }
          return (
            <EmptySlot
              key={i}
              index={i}
              onClick={handleClickEmptySlot}
              disabled={isProcessing}
            />
          );
        })}
      </div>

      {errorMsg && <p className="mt-1.5 text-label text-bearish">{errorMsg}</p>}

      {zoomIndex !== null && (
        <ZoomModal
          paths={value}
          initialIndex={zoomIndex}
          onClose={() => setZoomIndex(null)}
        />
      )}
    </div>
  );
}

function FilledSlot({
  index,
  path,
  onZoom,
  onRemove,
  disabled,
}: {
  index: number;
  path: string;
  onZoom: () => void;
  onRemove: () => void;
  disabled?: boolean;
}) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    void readChartImage(path)
      .then((u) => {
        if (!cancelled) setUrl(u);
      })
      .catch(() => {
        if (!cancelled) setUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [path]);

  return (
    <div className="relative aspect-[4/3] overflow-hidden rounded-md border border-border bg-surface-secondary">
      <button
        type="button"
        onClick={onZoom}
        aria-label={`Phóng to ảnh ${getChartSlotLabel(index)}`}
        className="block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
      >
        {url ? (
          <img
            src={url}
            alt={`Chart ${getChartSlotLabel(index)}`}
            className="h-full w-full cursor-zoom-in object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-label text-ink-tertiary">
            Đang tải…
          </div>
        )}
      </button>
      <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-pill bg-black/65 px-2 py-0.5 text-[10px] font-medium text-surface">
        {getChartSlotLabel(index)}
      </span>
      <button
        type="button"
        onClick={onRemove}
        disabled={disabled}
        aria-label={`Xoá ảnh ${getChartSlotLabel(index)}`}
        className="absolute right-1.5 top-1.5 flex h-[22px] w-[22px] items-center justify-center rounded-pill bg-black/65 text-surface transition-colors hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:opacity-40"
      >
        <X size={12} aria-hidden />
      </button>
    </div>
  );
}

function EmptySlot({
  index,
  onClick,
  disabled,
}: {
  index: number;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={`Thêm ảnh ${getChartSlotLabel(index)}`}
      className="flex aspect-[4/3] flex-col items-center justify-center gap-1 rounded-md border border-dashed border-border bg-transparent text-ink-tertiary transition-colors hover:border-border-hover hover:bg-surface-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:opacity-40"
    >
      <Plus size={22} aria-hidden />
      <span className="text-[12px] font-medium text-ink-secondary">
        Thêm {getChartSlotLabel(index)}
      </span>
      <span className="text-[10px] text-ink-tertiary">Bấm hoặc Ctrl+V</span>
    </button>
  );
}

function ZoomModal({
  paths,
  initialIndex,
  onClose,
}: {
  paths: string[];
  initialIndex: number;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(initialIndex);
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setUrl(null);
    void readChartImage(paths[index])
      .then((u) => {
        if (!cancelled) setUrl(u);
      })
      .catch(() => {
        if (!cancelled) setUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [paths, index]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') setIndex((i) => (i - 1 + paths.length) % paths.length);
      else if (e.key === 'ArrowRight') setIndex((i) => (i + 1) % paths.length);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose, paths.length]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ảnh chart phóng to"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
    >
      <span className="pointer-events-none absolute left-4 top-4 rounded-pill bg-black/65 px-2.5 py-1 text-label font-medium text-surface">
        {getChartSlotLabel(index)}
      </span>
      <span className="pointer-events-none absolute right-4 top-4 rounded-pill bg-black/65 px-2.5 py-1 text-label font-medium text-surface">
        {index + 1}/{paths.length}
      </span>
      {paths.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Ảnh trước"
            onClick={(e) => {
              e.stopPropagation();
              setIndex((i) => (i - 1 + paths.length) % paths.length);
            }}
            className="absolute left-4 top-1/2 -translate-y-1/2 rounded-pill bg-black/65 p-2 text-surface hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
          >
            <ChevronLeft size={20} aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Ảnh sau"
            onClick={(e) => {
              e.stopPropagation();
              setIndex((i) => (i + 1) % paths.length);
            }}
            className="absolute right-4 top-1/2 -translate-y-1/2 rounded-pill bg-black/65 p-2 text-surface hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
          >
            <ChevronRight size={20} aria-hidden />
          </button>
        </>
      )}
      {url ? (
        <img
          src={url}
          alt={`Chart ${getChartSlotLabel(index)} phóng to`}
          onClick={(e) => e.stopPropagation()}
          className="max-h-full max-w-full object-contain"
        />
      ) : (
        <p className="text-label text-surface">Đang tải ảnh…</p>
      )}
    </div>
  );
}
