import { formatAmount, type CurrencyConfig } from '@/lib/calc/format';
import { formatRR, profitAmount, riskAmount } from '@/lib/trading/calc';
import type { Trade } from '@/types/db';

interface RiskRewardCardProps {
  trade: Trade;
  currencyConfig: CurrencyConfig;
}

/** Card SL/TP/R:R + capital_at_entry. SKIP → message; còn lại 4 rows. */
export function RiskRewardCard({ trade, currencyConfig }: RiskRewardCardProps) {
  if (trade.status === 'CANCELED' || trade.sl_pct === null || trade.tp_pct === null) {
    return (
      <div className="rounded-md bg-surface-secondary p-3">
        <p className="mb-1 text-label font-medium text-ink-secondary">Quản lý vốn</p>
        <p className="text-[13px] text-ink-secondary">Lệnh không vào — không có SL/TP</p>
      </div>
    );
  }

  const sl = trade.sl_pct;
  const tp = trade.tp_pct;
  const lossAmount = riskAmount(trade.capital_at_entry, sl);
  const winAmount = profitAmount(trade.capital_at_entry, tp);
  const sym = currencyConfig.symbol;

  return (
    <div className="space-y-2 rounded-md bg-surface-secondary p-3">
      <p className="mb-0.5 text-label font-medium text-ink-secondary">Quản lý vốn</p>
      <Row
        label="Vốn lúc vào lệnh"
        value={`${sym}${formatAmount(trade.capital_at_entry, currencyConfig)}`}
        valueClass="font-mono font-medium text-ink"
      />
      <Row
        label="Stop Loss"
        value={`${sl.toFixed(2)}%`}
        sub={`(${sym}${formatAmount(lossAmount, currencyConfig)})`}
        valueClass="font-mono font-medium text-bearish"
      />
      <Row
        label="Take Profit"
        value={`${tp.toFixed(2)}%`}
        sub={`(${sym}${formatAmount(winAmount, currencyConfig)})`}
        valueClass="font-mono font-medium text-bullish"
      />
      <Row
        label="Tỷ lệ R:R"
        value={formatRR(sl, tp)}
        valueClass="font-mono font-medium text-ink"
      />
    </div>
  );
}

interface RowProps {
  label: string;
  value: string;
  sub?: string;
  valueClass?: string;
}

function Row({ label, value, sub, valueClass }: RowProps) {
  return (
    <div className="flex items-center justify-between gap-2 text-[13px]">
      <span className="text-ink-secondary">{label}</span>
      <span className={valueClass}>
        {value}
        {sub && <span className="ml-1.5 text-[11px] text-ink-tertiary">{sub}</span>}
      </span>
    </div>
  );
}
