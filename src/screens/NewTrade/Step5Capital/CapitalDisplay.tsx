import { formatAmount, type CurrencyConfig } from '@/lib/calc/format';

interface CapitalDisplayProps {
  capital: number | null;
  currencyConfig: CurrencyConfig | null;
}

/** Card read-only hiển thị vốn hiện tại đang được dùng cho lệnh này. */
export function CapitalDisplay({ capital, currencyConfig }: CapitalDisplayProps) {
  return (
    <div className="rounded-md bg-surface-secondary p-3">
      <p className="text-label text-ink-secondary">Vốn áp dụng</p>
      {capital !== null && currencyConfig ? (
        <p className="mt-0.5 font-mono text-[15px] font-medium text-ink">
          {currencyConfig.symbol}
          {formatAmount(capital, currencyConfig)}
        </p>
      ) : (
        <p className="mt-0.5 text-label text-ink-tertiary">Đang tải…</p>
      )}
      <p className="mt-0.5 text-[11px] text-ink-tertiary">Tự động lấy từ số dư hiện tại</p>
    </div>
  );
}
