import { Minus, Plus, TrendingDown, TrendingUp } from 'lucide-react';
import { formatAmount, formatDate, type CurrencyConfig } from '@/lib/calc/format';

interface CapitalBannerProps {
  currentCapital: number;
  pnlPct: number | null;
  firstDeposit: { amount: number; date: number } | null;
  currencyConfig: CurrencyConfig;
  onDeposit: () => void;
  onWithdraw: () => void;
}

/** Banner đen lớn hiển thị vốn hiện tại + nút Nạp/Rút. */
export function CapitalBanner({
  currentCapital,
  pnlPct,
  firstDeposit,
  currencyConfig,
  onDeposit,
  onWithdraw,
}: CapitalBannerProps) {
  return (
    <div className="overflow-hidden rounded-lg bg-ink text-surface">
      <div className="p-4">
        <p className="text-label opacity-70">Vốn hiện tại</p>
        <div className="mt-1 flex items-baseline justify-between gap-3">
          <p className="font-mono text-[28px] font-medium leading-none">
            {currencyConfig.symbol}
            {formatAmount(currentCapital, currencyConfig)}
          </p>
          {pnlPct !== null && <PnLBadge pct={pnlPct} />}
        </div>
        {firstDeposit && (
          <p className="mt-2 text-[11px] opacity-60">
            Vốn gốc: {currencyConfig.symbol}
            {formatAmount(firstDeposit.amount, currencyConfig)} · Bắt đầu{' '}
            {formatDate(firstDeposit.date)}
          </p>
        )}
      </div>
      <div className="grid grid-cols-2 border-t border-white/10">
        <button
          type="button"
          onClick={onDeposit}
          className="flex h-12 items-center justify-center gap-1.5 bg-white/10 text-body font-medium text-surface transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/40"
        >
          <Plus size={16} aria-hidden />
          Nạp
        </button>
        <button
          type="button"
          onClick={onWithdraw}
          className="flex h-12 items-center justify-center gap-1.5 border-l border-white/10 bg-white/10 text-body font-medium text-surface transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/40"
        >
          <Minus size={16} aria-hidden />
          Rút
        </button>
      </div>
    </div>
  );
}

/** Pill hiển thị % lãi/lỗ trên nền tối — màu sáng để đủ tương phản. */
function PnLBadge({ pct }: { pct: number }) {
  const positive = pct >= 0;
  const Icon = positive ? TrendingUp : TrendingDown;
  const sign = positive ? '+' : '';
  // Light green / light red — đủ tương phản với nền đen, kèm icon cho người mù màu.
  const color = positive ? 'text-[#86E97A]' : 'text-[#FF8B8B]';
  return (
    <span className={`inline-flex items-center gap-1 font-mono text-[13px] font-medium ${color}`}>
      <Icon size={14} aria-hidden />
      {sign}
      {pct.toFixed(1)}%
    </span>
  );
}
