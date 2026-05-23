import type { StatsPeriod } from '../hooks/useStatsData';

interface PeriodTabsProps {
  value: StatsPeriod;
  onChange: (next: StatsPeriod) => void;
}

const OPTIONS: { value: StatsPeriod; label: string }[] = [
  { value: '7d', label: '7 ngày' },
  { value: '30d', label: '30 ngày' },
  { value: 'all', label: 'Tất cả' },
];

/** Tab chuyển period — 3 lựa chọn ngắn gọn ở top screen. */
export function PeriodTabs({ value, onChange }: PeriodTabsProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Khoảng thời gian thống kê"
      className="inline-flex gap-1 rounded-md bg-surface-secondary p-1"
    >
      {OPTIONS.map((o) => {
        const active = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`rounded-md px-3 py-1.5 text-label font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info ${
              active ? 'bg-surface text-ink shadow-sm' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
