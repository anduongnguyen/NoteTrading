import { formatAmount, formatDateTimeLong, type CurrencyConfig } from '@/lib/calc/format';
import type { Trade } from '@/types/db';

interface PnLResultCardProps {
  trade: Trade;
  currencyConfig: CurrencyConfig;
}

/** Chỉ render khi trade đã đóng (WIN/LOSS/BREAKEVEN). CANCELED dùng RiskRewardCard. */
export function PnLResultCard({ trade, currencyConfig }: PnLResultCardProps) {
  if (
    trade.status === 'OPEN' ||
    trade.status === 'CANCELED' ||
    trade.pnl_pct === null ||
    trade.pnl_amount === null ||
    trade.closed_at === null
  ) {
    return null;
  }

  const bgClass =
    trade.status === 'WIN'
      ? 'bg-bullish-bg'
      : trade.status === 'LOSS'
        ? 'bg-bearish-bg'
        : 'bg-surface-secondary';
  const textClass =
    trade.status === 'WIN'
      ? 'text-bullish'
      : trade.status === 'LOSS'
        ? 'text-bearish'
        : 'text-ink-secondary';
  const label =
    trade.status === 'WIN' ? 'WIN' : trade.status === 'LOSS' ? 'LOSS' : 'BREAKEVEN';
  const sym = currencyConfig.symbol;
  const pnlAmount = trade.pnl_amount;
  const pnlText =
    pnlAmount > 0
      ? `+${sym}${formatAmount(pnlAmount, currencyConfig)}`
      : pnlAmount < 0
        ? `-${sym}${formatAmount(Math.abs(pnlAmount), currencyConfig)}`
        : `${sym}${formatAmount(0, currencyConfig)}`;
  const pctSign = trade.pnl_pct > 0 ? '+' : '';
  const capitalAfter = trade.capital_at_entry + pnlAmount;

  return (
    <div className={`space-y-2 rounded-md p-3 ${bgClass}`}>
      <div className="flex items-center justify-between gap-2">
        <p className={`text-body font-medium ${textClass}`}>Kết quả: {label}</p>
        <p className={`font-mono text-body font-medium ${textClass}`}>
          {pctSign}
          {trade.pnl_pct.toFixed(2)}%
        </p>
      </div>
      <Row
        label="P&L"
        value={pnlText}
        valueClass={`font-mono font-medium ${textClass}`}
      />
      <Row
        label="Vốn sau lệnh"
        value={`${sym}${formatAmount(capitalAfter, currencyConfig)}`}
        valueClass="font-mono font-medium text-ink"
      />
      <Row
        label="Đóng lúc"
        value={formatDateTimeLong(trade.closed_at)}
        valueClass="text-ink-secondary"
      />
      {trade.close_note && (
        <div className="border-t border-border pt-2">
          <p className="mb-0.5 text-label text-ink-secondary">Ghi chú</p>
          <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-ink">
            {trade.close_note}
          </p>
        </div>
      )}
    </div>
  );
}

function Row({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2 text-[13px]">
      <span className="text-ink-secondary">{label}</span>
      <span className={valueClass}>{value}</span>
    </div>
  );
}
