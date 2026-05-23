import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { readChartImage } from '@/lib/storage/chartImages';
import { getChartSlotLabel } from '@/types/db';

interface ChartViewerProps {
  paths: string[];
}

/**
 * Hiển thị 0..N ảnh chart (N tối đa 4).
 *   - 0 → return null
 *   - 1 → 1 ảnh full-width (layout cũ, không có label vì single image)
 *   - 2..4 → grid 2x2, mỗi ảnh có pill label slot ở góc
 *
 * Click bất kỳ ảnh → zoom modal full-screen với:
 *   - Pill label slot + counter (1/N)
 *   - Mũi tên trái/phải nếu có >1 ảnh
 *   - Keyboard: ←/→ chuyển ảnh, Esc đóng
 */
export function ChartViewer({ paths }: ChartViewerProps) {
  const [zoomIndex, setZoomIndex] = useState<number | null>(null);

  if (paths.length === 0) return null;

  return (
    <>
      {paths.length === 1 ? (
        <SingleChart path={paths[0]} index={0} onZoom={() => setZoomIndex(0)} />
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {paths.map((p, i) => (
            <GridChart key={i} path={p} index={i} onZoom={() => setZoomIndex(i)} />
          ))}
        </div>
      )}

      {zoomIndex !== null && (
        <ZoomModal
          paths={paths}
          initialIndex={zoomIndex}
          onClose={() => setZoomIndex(null)}
        />
      )}
    </>
  );
}

function useImageUrl(path: string) {
  const [url, setUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setUrl(null);
    void readChartImage(path)
      .then((u) => {
        if (cancelled) return;
        setUrl(u);
        setStatus('ready');
      })
      .catch(() => {
        if (cancelled) return;
        setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [path]);
  return { url, status };
}

function SingleChart({
  path,
  index,
  onZoom,
}: {
  path: string;
  index: number;
  onZoom: () => void;
}) {
  const { url, status } = useImageUrl(path);

  if (status === 'loading') {
    return (
      <div className="flex h-[160px] items-center justify-center rounded-md bg-surface-secondary text-label text-ink-tertiary">
        Đang tải ảnh…
      </div>
    );
  }

  if (status === 'error' || url === null) {
    return (
      <div className="flex h-[120px] items-center justify-center rounded-md bg-warning-bg text-label text-warning">
        Ảnh không khả dụng
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onZoom}
      aria-label={`Phóng to ảnh ${getChartSlotLabel(index)}`}
      className="block w-full overflow-hidden rounded-md border border-border bg-surface-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
    >
      <img
        src={url}
        alt={`Chart ${getChartSlotLabel(index)}`}
        className="block max-h-[260px] w-full cursor-zoom-in object-contain"
      />
    </button>
  );
}

function GridChart({
  path,
  index,
  onZoom,
}: {
  path: string;
  index: number;
  onZoom: () => void;
}) {
  const { url, status } = useImageUrl(path);

  return (
    <div className="relative aspect-[4/3] overflow-hidden rounded-md border border-border bg-surface-secondary">
      <button
        type="button"
        onClick={onZoom}
        aria-label={`Phóng to ảnh ${getChartSlotLabel(index)}`}
        className="block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
      >
        {status === 'loading' && (
          <div className="flex h-full items-center justify-center text-label text-ink-tertiary">
            Đang tải…
          </div>
        )}
        {(status === 'error' || url === null) && status !== 'loading' && (
          <div className="flex h-full items-center justify-center text-label text-warning">
            Không khả dụng
          </div>
        )}
        {status === 'ready' && url && (
          <img
            src={url}
            alt={`Chart ${getChartSlotLabel(index)}`}
            className="h-full w-full cursor-zoom-in object-cover"
          />
        )}
      </button>
      <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-pill bg-black/65 px-2 py-0.5 text-[10px] font-medium text-surface">
        {getChartSlotLabel(index)}
      </span>
    </div>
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
  const { url } = useImageUrl(paths[index]);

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
      <span className="pointer-events-none absolute right-16 top-4 rounded-pill bg-black/65 px-2.5 py-1 font-mono text-label font-medium text-surface">
        {index + 1}/{paths.length}
      </span>
      <button
        type="button"
        aria-label="Đóng"
        onClick={onClose}
        className="absolute right-4 top-4 rounded-pill bg-black/65 p-2 text-surface hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
      >
        <X size={18} aria-hidden />
      </button>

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
