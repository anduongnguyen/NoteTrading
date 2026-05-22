import { CURRENCY_CONFIG } from '@/lib/calc/format';
import type { Currency } from '@/types/db';

const CURRENCIES: Currency[] = ['USD', 'VND', 'EUR'];

interface CurrencySelectorProps {
  selected: Currency;
  onSelect: (currency: Currency) => void;
}

/** Lưới 3 cột chọn đơn vị tiền tệ. */
export function CurrencySelector({ selected, onSelect }: CurrencySelectorProps) {
  return (
    <div className="mt-2 grid grid-cols-3 gap-2">
      {CURRENCIES.map((currency) => {
        const active = selected === currency;
        return (
          <button
            key={currency}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(currency)}
            className={`flex h-12 items-center justify-center gap-1.5 rounded-md border text-body transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info ${
              active
                ? 'border-ink bg-surface-secondary font-medium text-ink'
                : 'border-border bg-surface text-ink-secondary hover:border-border-hover'
            }`}
          >
            <span aria-hidden className="text-ink-tertiary">
              {CURRENCY_CONFIG[currency].symbol}
            </span>
            {currency}
          </button>
        );
      })}
    </div>
  );
}
