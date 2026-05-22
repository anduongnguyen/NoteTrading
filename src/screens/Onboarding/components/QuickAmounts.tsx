import { CURRENCY_CONFIG } from '@/lib/calc/format';
import type { Currency } from '@/types/db';

/** Các mức vốn gợi ý nhanh. */
const QUICK_AMOUNTS = [100, 500, 1000, 5000, 10000];

interface QuickAmountsProps {
  currency: Currency;
  selected: number | null;
  onSelect: (value: number) => void;
}

/** 5 nút pill chọn nhanh số vốn. */
export function QuickAmounts({ currency, selected, onSelect }: QuickAmountsProps) {
  const { locale } = CURRENCY_CONFIG[currency];

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {QUICK_AMOUNTS.map((value) => {
        const active = selected === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(value)}
            className={`h-11 min-w-[60px] flex-1 rounded-pill border px-2 text-body font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info ${
              active
                ? 'border-ink bg-ink text-surface'
                : 'border-border bg-surface text-ink-secondary hover:border-border-hover'
            }`}
          >
            {value.toLocaleString(locale)}
          </button>
        );
      })}
    </div>
  );
}
