import { formatAmount, type CurrencyConfig } from '@/lib/calc/format';

interface CapitalBannerProps {
  currentCapital: number;
  netDeposits: number;
  totalPnl: number;
  currencyConfig: CurrencyConfig;
}

/**
 * Banner ở top màn Capital: vốn hiện tại nổi bật, dưới là 2 số phụ
 * (vốn ròng nạp + P&L từ trading).
 */
export function CapitalBanner({
  currentCapital,
  netDeposits,
  totalPnl,
  currencyConfig,
}: CapitalBannerProps) {
  const sym = currencyConfig.symbol;
  const pnlColor =
    totalPnl > 0 ? 'text-bullish' : totalPnl < 0 ? 'text-bearish' : 'text-ink-secondary';
  const pnlPrefix = totalPnl > 0 ? '+' : totalPnl < 0 ? '-' : '';
  const pnlText = `${pnlPrefix}${sym}${formatAmount(Math.abs(totalPnl), currencyConfig)}`;

  return (
    <div className="rounded-lg bg-surface-secondary px-5 py-4">
      <p className="text-label text-ink-secondary">Vốn hiện tại</p>
      <p className="mt-0.5 font-mono text-heading font-medium text-ink">
        {sym}
        {formatAmount(currentCapital, currencyConfig)}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3 border-t border-border pt-3">
        <div>
          <p className="text-[11px] text-ink-tertiary">Vốn ròng nạp</p>
          <p className="mt-0.5 font-mono text-[13px] font-medium text-ink">
            {sym}
            {formatAmount(netDeposits, currencyConfig)}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-ink-tertiary">Lãi/lỗ tích lũy</p>
          <p className={`mt-0.5 font-mono text-[13px] font-medium ${pnlColor}`}>{pnlText}</p>
        </div>
      </div>
    </div>
  );
}
