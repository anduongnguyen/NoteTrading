import { formatAmount, type CurrencyConfig } from '@/lib/calc/format';
import { profitAmount, riskAmount } from '@/lib/trading/calc';

interface SLTPInputProps {
  slInput: string;
  tpInput: string;
  onSLChange: (value: string) => void;
  onTPChange: (value: string) => void;
  currentCapital: number | null;
  currencyConfig: CurrencyConfig;
}

/**
 * 2 input number cạnh nhau cho SL% và TP%. Border màu semantic (bearish/bullish).
 * Dưới mỗi input hiển thị số tiền tương ứng theo currency hiện tại.
 */
export function SLTPInput({
  slInput,
  tpInput,
  onSLChange,
  onTPChange,
  currentCapital,
  currencyConfig,
}: SLTPInputProps) {
  const slPct = Number.parseFloat(slInput);
  const tpPct = Number.parseFloat(tpInput);
  const slValid = Number.isFinite(slPct) && slPct > 0;
  const tpValid = Number.isFinite(tpPct) && tpPct > 0;

  const risk =
    slValid && currentCapital !== null ? riskAmount(currentCapital, slPct) : null;
  const profit =
    tpValid && currentCapital !== null ? profitAmount(currentCapital, tpPct) : null;

  return (
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label
          htmlFor="sl-input"
          className="mb-1.5 block text-[13px] font-medium text-ink-secondary"
        >
          Stop Loss (%) <span className="text-bearish">*</span>
        </label>
        <input
          id="sl-input"
          type="number"
          step="0.1"
          min="0.01"
          inputMode="decimal"
          placeholder="VD: 1.0"
          value={slInput}
          onChange={(e) => onSLChange(e.target.value)}
          className="block h-11 w-full rounded-md border-2 border-bearish-bg bg-surface px-3 font-mono text-body text-ink outline-none transition-colors placeholder:text-ink-tertiary focus:border-bearish focus-visible:ring-2 focus-visible:ring-bearish"
        />
        <p className="mt-1 text-[11px] text-ink-tertiary">
          {risk !== null
            ? `Rủi ro: ${currencyConfig.symbol}${formatAmount(risk, currencyConfig)}`
            : '—'}
        </p>
      </div>
      <div>
        <label
          htmlFor="tp-input"
          className="mb-1.5 block text-[13px] font-medium text-ink-secondary"
        >
          Take Profit (%) <span className="text-bullish">*</span>
        </label>
        <input
          id="tp-input"
          type="number"
          step="0.1"
          min="0.01"
          inputMode="decimal"
          placeholder="VD: 2.5"
          value={tpInput}
          onChange={(e) => onTPChange(e.target.value)}
          className="block h-11 w-full rounded-md border-2 border-bullish-bg bg-surface px-3 font-mono text-body text-ink outline-none transition-colors placeholder:text-ink-tertiary focus:border-bullish focus-visible:ring-2 focus-visible:ring-bullish"
        />
        <p className="mt-1 text-[11px] text-ink-tertiary">
          {profit !== null
            ? `Lợi nhuận: ${currencyConfig.symbol}${formatAmount(profit, currencyConfig)}`
            : '—'}
        </p>
      </div>
    </div>
  );
}
