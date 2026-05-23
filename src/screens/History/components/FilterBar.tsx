import { ChevronDown, Search, X } from 'lucide-react';
import { useState } from 'react';
import type { TradeStatus, TradingStyle } from '@/types/db';
import type { HistoryFilter } from '../hooks/useHistoryData';

interface FilterBarProps {
  value: HistoryFilter;
  onChange: (next: HistoryFilter) => void;
  onReset: () => void;
  hasActiveFilter: boolean;
}

const STATUS_OPTIONS: { value: HistoryFilter['status']; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'OPEN', label: 'Đang mở' },
  { value: 'WIN', label: 'Thắng' },
  { value: 'LOSS', label: 'Thua' },
  { value: 'BREAKEVEN', label: 'Hoà' },
  { value: 'CANCELED', label: 'Skip' },
];

const STYLE_OPTIONS: { value: HistoryFilter['style']; label: string }[] = [
  { value: 'ALL', label: 'Tất cả phong cách' },
  { value: 'SMC', label: 'SMC' },
  { value: 'ICT', label: 'ICT' },
  { value: 'PRICE_ACTION', label: 'Price Action' },
  { value: 'INDICATOR', label: 'Indicator' },
  { value: 'MIXED', label: 'Mixed' },
];

/**
 * Bộ lọc lệnh — 2 hàng chính + 1 hàng mở rộng (date range).
 *   1. Status pills (horizontal scroll trên mobile)
 *   2. Style dropdown + Symbol search
 *   3. (Mở rộng) Date from / to
 *
 * Click "Xoá bộ lọc" → reset về EMPTY_FILTER, đóng panel mở rộng.
 */
export function FilterBar({ value, onChange, onReset, hasActiveFilter }: FilterBarProps) {
  const [expanded, setExpanded] = useState(false);

  const update = <K extends keyof HistoryFilter>(key: K, v: HistoryFilter[K]) =>
    onChange({ ...value, [key]: v });

  return (
    <div className="space-y-2 border-b border-border bg-surface px-5 py-3">
      <div
        role="radiogroup"
        aria-label="Lọc theo trạng thái"
        className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1"
      >
        {STATUS_OPTIONS.map((opt) => {
          const active = value.status === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => update('status', opt.value as TradeStatus | 'ALL')}
              className={`shrink-0 rounded-pill px-3 py-1.5 text-label font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info ${
                active
                  ? 'bg-ink text-surface'
                  : 'bg-surface-secondary text-ink-secondary hover:text-ink'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="relative">
          <select
            aria-label="Lọc theo phong cách"
            value={value.style}
            onChange={(e) => update('style', e.target.value as TradingStyle | 'ALL')}
            className="h-10 w-full appearance-none rounded-md border border-border bg-surface px-3 pr-8 text-label text-ink focus-visible:border-info focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
          >
            {STYLE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <ChevronDown
            size={14}
            aria-hidden
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-tertiary"
          />
        </div>

        <div className="relative">
          <Search
            size={14}
            aria-hidden
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-tertiary"
          />
          <input
            type="text"
            aria-label="Tìm theo symbol"
            placeholder="EURUSD, XAU…"
            value={value.symbolQuery}
            onChange={(e) => update('symbolQuery', e.target.value)}
            spellCheck={false}
            autoComplete="off"
            className="h-10 w-full rounded-md border border-border bg-surface pl-8 pr-3 font-mono text-label text-ink placeholder:font-sans placeholder:text-ink-tertiary focus-visible:border-info focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((x) => !x)}
          aria-expanded={expanded}
          className="flex items-center gap-1 text-[11px] font-medium text-info hover:underline focus-visible:outline-none focus-visible:underline"
        >
          {expanded ? 'Ẩn' : 'Lọc'} theo ngày
          <ChevronDown
            size={12}
            aria-hidden
            className={`transition-transform ${expanded ? 'rotate-180' : ''}`}
          />
        </button>
        {hasActiveFilter && (
          <button
            type="button"
            onClick={onReset}
            className="flex items-center gap-1 text-[11px] font-medium text-bearish hover:underline focus-visible:outline-none focus-visible:underline"
          >
            <X size={12} aria-hidden />
            Xoá bộ lọc
          </button>
        )}
      </div>

      {expanded && (
        <div className="grid grid-cols-2 gap-2 pt-1">
          <div>
            <label htmlFor="from-date" className="mb-1 block text-[11px] text-ink-tertiary">
              Từ ngày
            </label>
            <input
              id="from-date"
              type="date"
              value={value.fromDate}
              onChange={(e) => update('fromDate', e.target.value)}
              max={value.toDate || undefined}
              className="h-10 w-full rounded-md border border-border bg-surface px-3 text-label text-ink focus-visible:border-info focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
            />
          </div>
          <div>
            <label htmlFor="to-date" className="mb-1 block text-[11px] text-ink-tertiary">
              Đến ngày
            </label>
            <input
              id="to-date"
              type="date"
              value={value.toDate}
              onChange={(e) => update('toDate', e.target.value)}
              min={value.fromDate || undefined}
              className="h-10 w-full rounded-md border border-border bg-surface px-3 text-label text-ink focus-visible:border-info focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
            />
          </div>
        </div>
      )}
    </div>
  );
}
