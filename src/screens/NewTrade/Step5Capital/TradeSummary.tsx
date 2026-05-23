import { formatAmount, type CurrencyConfig } from '@/lib/calc/format';
import { profitAmount, riskAmount, rrRatio } from '@/lib/trading/calc';

interface TradeSummaryProps {
  slPct: number | null;
  tpPct: number | null;
  currentCapital: number | null;
  currencyConfig: CurrencyConfig;
  isSkip?: boolean;
}

/**
 * Card tóm tắt R:R + vốn dự kiến sau thắng/thua. Mọi calc dùng decimal.js
 * thông qua helpers ở @/lib/trading/calc.
 */
export function TradeSummary({
  slPct,
  tpPct,
  currentCapital,
  currencyConfig,
  isSkip = false,
}: TradeSummaryProps) {
  if (isSkip) {
    return (
      <div className="rounded-md bg-surface-secondary p-3">
        <p className="text-[13px] text-ink-secondary">Lệnh này không ảnh hưởng vốn.</p>
      </div>
    );
  }

  if (slPct === null || tpPct === null || currentCapital === null) {
    return (
      <div className="rounded-md bg-surface-secondary p-3">
        <p className="text-[13px] text-ink-tertiary">Nhập SL và TP để xem tóm tắt</p>
      </div>
    );
  }

  const rr = rrRatio(slPct, tpPct);
  const winAmount = profitAmount(currentCapital, tpPct);
  const lossAmount = riskAmount(currentCapital, slPct);
  const capitalAfterWin = currentCapital + winAmount;
  const capitalAfterLoss = currentCapital - lossAmount;

  const rrColor = rr >= 1 ? 'text-bullish' : 'text-neutral';

  return (
    <div className="space-y-2 rounded-md bg-surface-secondary p-3">
      <Row
        label="Tỷ lệ R:R"
        value={`1 : ${rr.toFixed(1)}`}
        valueClass={`font-mono font-medium ${rrColor}`}
      />
      <Row
        label="Nếu THẮNG → vốn mới"
        value={`${currencyConfig.symbol}${formatAmount(capitalAfterWin, currencyConfig)}`}
        valueClass="font-mono font-medium text-bullish"
        sub={`+${tpPct.toFixed(2)}%`}
      />
      <Row
        label="Nếu THUA → vốn mới"
        value={`${currencyConfig.symbol}${formatAmount(capitalAfterLoss, currencyConfig)}`}
        valueClass="font-mono font-medium text-bearish"
        sub={`-${slPct.toFixed(2)}%`}
      />
    </div>
  );
}

interface RowProps {
  label: string;
  value: string;
  valueClass?: string;
  sub?: string;
}

function Row({ label, value, valueClass, sub }: RowProps) {
  return (
    <div className="flex items-center justify-between gap-2 text-[13px]">
      <span className="text-ink-secondary">{label}</span>
      <span className={valueClass}>
        {value}
        {sub && <span className="ml-1.5 text-[11px] opacity-80">{sub}</span>}
      </span>
    </div>
  );
}
