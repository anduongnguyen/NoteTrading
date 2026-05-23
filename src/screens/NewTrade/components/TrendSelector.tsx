import { ArrowLeftRight, type LucideIcon, TrendingDown, TrendingUp } from 'lucide-react';
import { type KeyboardEvent, useRef } from 'react';
import type { Trend } from '@/types/db';

interface TrendOption {
  value: Trend;
  label: string;
  icon: LucideIcon;
  /** Tailwind class khi option đang được chọn (border + bg + text màu semantic). */
  active: string;
  /** Tailwind class khi option chưa được chọn. */
  inactive: string;
  /** Class màu text khi hiển thị ở pill bên cạnh label (Step 3). */
  pillText: string;
}

const TREND_OPTIONS: TrendOption[] = [
  {
    value: 'UP',
    label: 'Tăng',
    icon: TrendingUp,
    active: 'border-bullish bg-bullish-bg text-bullish',
    inactive: 'border-border bg-surface text-ink-secondary hover:border-border-hover',
    pillText: 'text-bullish',
  },
  {
    value: 'SIDEWAYS',
    label: 'Đi ngang',
    icon: ArrowLeftRight,
    active: 'border-neutral bg-surface-secondary text-neutral',
    inactive: 'border-border bg-surface text-ink-secondary hover:border-border-hover',
    pillText: 'text-neutral',
  },
  {
    value: 'DOWN',
    label: 'Giảm',
    icon: TrendingDown,
    active: 'border-bearish bg-bearish-bg text-bearish',
    inactive: 'border-border bg-surface text-ink-secondary hover:border-border-hover',
    pillText: 'text-bearish',
  },
];

interface TrendSelectorProps {
  value: Trend | null;
  onChange: (trend: Trend) => void;
  /** Label header bên trên (vd "H4" cho Step 3). Bỏ trống nếu không cần header. */
  label?: string;
  /** large = icon + text dọc (Step 2); compact = text gọn ngang (Step 3). */
  size?: 'large' | 'compact';
}

/**
 * Chọn xu hướng từ 3 option: UP / SIDEWAYS / DOWN — dùng chung cho Step 2 (xu hướng ngày)
 * và Step 3 (3 khung H4/H1/M15).
 *
 * - Roving tabindex theo chuẩn WAI-ARIA radio group: chỉ option đang chọn (hoặc
 *   option đầu nếu chưa có) có tabIndex=0; arrow keys chuyển focus + select.
 * - Space/Enter để select dùng hành vi mặc định của `<button>`.
 */
export function TrendSelector({ value, onChange, label, size = 'large' }: TrendSelectorProps) {
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const isCompact = size === 'compact';

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = (idx - 1 + TREND_OPTIONS.length) % TREND_OPTIONS.length;
      onChange(TREND_OPTIONS[prev].value);
      buttonRefs.current[prev]?.focus();
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = (idx + 1) % TREND_OPTIONS.length;
      onChange(TREND_OPTIONS[next].value);
      buttonRefs.current[next]?.focus();
    }
  };

  return (
    <div role="radiogroup" aria-label={label ?? 'Xu hướng'}>
      {label && (
        <div className="mb-1.5 flex items-center justify-between">
          <p className="text-[13px] font-medium text-ink-secondary">{label}</p>
          {value !== null && <TrendPill trend={value} />}
        </div>
      )}
      <div className="grid grid-cols-3 gap-2">
        {TREND_OPTIONS.map((option, idx) => {
          const Icon = option.icon;
          const selected = value === option.value;
          const tabIndex = selected ? 0 : value === null && idx === 0 ? 0 : -1;
          const colorClass = selected ? option.active : option.inactive;
          return (
            <button
              key={option.value}
              ref={(el) => {
                buttonRefs.current[idx] = el;
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={tabIndex}
              onClick={() => onChange(option.value)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`rounded-md border-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info ${colorClass} ${
                isCompact
                  ? 'flex h-11 items-center justify-center px-2 text-label font-medium'
                  : 'flex h-24 flex-col items-center justify-center gap-1.5 px-4 text-body font-medium'
              }`}
            >
              {!isCompact && <Icon size={28} aria-hidden />}
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Pill nhỏ "● Tăng / Giảm / Ngang" hiển thị bên cạnh label H4/H1/M15. */
function TrendPill({ trend }: { trend: Trend }) {
  const cfg = TREND_OPTIONS.find((o) => o.value === trend);
  if (!cfg) return null;
  return (
    <span className={`inline-flex items-center gap-1 text-label font-medium ${cfg.pillText}`}>
      <span className="h-1.5 w-1.5 rounded-pill bg-current" aria-hidden />
      {cfg.label}
    </span>
  );
}
