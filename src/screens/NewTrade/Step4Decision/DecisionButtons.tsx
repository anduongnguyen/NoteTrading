import { ArrowDown, ArrowUp, type LucideIcon, Pause } from 'lucide-react';
import { type KeyboardEvent, useRef } from 'react';
import type { Decision } from '@/types/db';

interface DecisionOption {
  value: Decision;
  label: string;
  icon: LucideIcon;
  active: string;
  inactive: string;
}

const DECISIONS: DecisionOption[] = [
  {
    value: 'BUY',
    label: 'Mua',
    icon: ArrowUp,
    active: 'border-bullish bg-bullish-bg text-bullish',
    inactive: 'border-border bg-surface text-ink-secondary hover:border-border-hover',
  },
  {
    value: 'SELL',
    label: 'Bán',
    icon: ArrowDown,
    active: 'border-bearish bg-bearish-bg text-bearish',
    inactive: 'border-border bg-surface text-ink-secondary hover:border-border-hover',
  },
  {
    value: 'SKIP',
    label: 'Chờ',
    icon: Pause,
    active: 'border-neutral bg-surface-secondary text-neutral',
    inactive: 'border-border bg-surface text-ink-secondary hover:border-border-hover',
  },
];

interface DecisionButtonsProps {
  value: Decision | null;
  onChange: (decision: Decision) => void;
}

/**
 * 3 nút lớn cho quyết định Mua / Bán / Chờ. Roving tabindex + arrow keys giống
 * pattern của TrendSelector, button + role=radio để Space/Enter hoạt động nguyên bản.
 */
export function DecisionButtons({ value, onChange }: DecisionButtonsProps) {
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = (idx - 1 + DECISIONS.length) % DECISIONS.length;
      onChange(DECISIONS[prev].value);
      buttonRefs.current[prev]?.focus();
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = (idx + 1) % DECISIONS.length;
      onChange(DECISIONS[next].value);
      buttonRefs.current[next]?.focus();
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label="Quyết định giao dịch"
      className="grid grid-cols-3 gap-2"
    >
      {DECISIONS.map((option, idx) => {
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
            className={`flex flex-col items-center justify-center gap-1 rounded-md border-2 px-2 py-3.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info ${colorClass}`}
          >
            <Icon size={24} aria-hidden />
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
