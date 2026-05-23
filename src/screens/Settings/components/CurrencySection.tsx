import type { Currency } from '@/types/db';

interface CurrencySectionProps {
  value: Currency;
  onChange: (next: Currency) => void;
  disabled?: boolean;
}

const OPTIONS: { value: Currency; label: string; sub: string }[] = [
  { value: 'USD', label: 'USD $', sub: 'Đô la Mỹ' },
  { value: 'EUR', label: 'EUR €', sub: 'Euro' },
  { value: 'VND', label: 'VND ₫', sub: 'Việt Nam Đồng' },
];

/** Section chọn đơn vị tiền tệ — 3 thẻ ngang. */
export function CurrencySection({ value, onChange, disabled }: CurrencySectionProps) {
  return (
    <section>
      <h2 className="mb-1 text-label font-medium text-ink">Đơn vị tiền tệ</h2>
      <p className="mb-2 text-[11px] text-ink-tertiary">
        Áp dụng cho hiển thị mọi nơi (vốn, P&L, thống kê).
      </p>
      <div role="radiogroup" aria-label="Đơn vị tiền tệ" className="grid grid-cols-3 gap-2">
        {OPTIONS.map((opt) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => onChange(opt.value)}
              className={`rounded-md border px-2 py-2.5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:opacity-40 ${
                active
                  ? 'border-ink bg-surface-secondary'
                  : 'border-border bg-surface hover:border-border-hover'
              }`}
            >
              <p className="font-mono text-[13px] font-medium text-ink">{opt.label}</p>
              <p className="text-[11px] text-ink-tertiary">{opt.sub}</p>
            </button>
          );
        })}
      </div>
    </section>
  );
}
