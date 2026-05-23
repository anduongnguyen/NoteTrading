import { formatAmount, type CurrencyConfig } from '@/lib/calc/format';
import type { OverallStats } from '@/lib/stats/calc';

interface OverviewCardsProps {
  stats: OverallStats;
  currencyConfig: CurrencyConfig;
}

/** 4 thẻ chính: Win rate, Profit factor, Expectancy, Avg R:R. */
export function OverviewCards({ stats, currencyConfig }: OverviewCardsProps) {
  const sym = currencyConfig.symbol;
  return (
    <div className="grid grid-cols-2 gap-2">
      <Card
        label="Tỷ lệ thắng"
        value={
          stats.winRate === null ? '—' : `${stats.winRate.toFixed(1)}%`
        }
        sub={stats.decided > 0 ? `${stats.wins} / ${stats.decided} lệnh` : 'Chưa có lệnh đóng'}
        emphasis={stats.winRate !== null && stats.winRate >= 50 ? 'bullish' : null}
      />
      <Card
        label="Profit factor"
        value={formatProfitFactor(stats.profitFactor)}
        sub={profitFactorSub(stats.profitFactor)}
        emphasis={
          stats.profitFactor === null
            ? null
            : stats.profitFactor >= 1
              ? 'bullish'
              : 'bearish'
        }
      />
      <Card
        label="Expectancy"
        value={
          stats.expectancy === null
            ? '—'
            : `${stats.expectancy >= 0 ? '+' : '-'}${sym}${formatAmount(
                Math.abs(stats.expectancy),
                currencyConfig,
              )}`
        }
        sub="kỳ vọng / lệnh"
        emphasis={
          stats.expectancy === null
            ? null
            : stats.expectancy >= 0
              ? 'bullish'
              : 'bearish'
        }
      />
      <Card
        label="R:R trung bình"
        value={stats.avgRR === null ? '—' : `1 : ${stats.avgRR.toFixed(1)}`}
        sub="theo SL/TP đặt ra"
        emphasis={stats.avgRR !== null && stats.avgRR >= 1 ? 'bullish' : null}
      />
    </div>
  );
}

function formatProfitFactor(pf: number | null): string {
  if (pf === null) return '—';
  if (pf === Number.POSITIVE_INFINITY) return '∞';
  return pf.toFixed(2);
}

function profitFactorSub(pf: number | null): string {
  if (pf === null) return 'Chưa có data';
  if (pf === Number.POSITIVE_INFINITY) return 'Chưa có lệnh thua';
  if (pf >= 2) return 'Rất tốt';
  if (pf >= 1) return 'Có lãi';
  return 'Lỗ kỳ vọng';
}

function Card({
  label,
  value,
  sub,
  emphasis,
}: {
  label: string;
  value: string;
  sub: string;
  emphasis: 'bullish' | 'bearish' | null;
}) {
  const valueColor =
    emphasis === 'bullish'
      ? 'text-bullish'
      : emphasis === 'bearish'
        ? 'text-bearish'
        : 'text-ink';
  return (
    <div className="rounded-md bg-surface-secondary p-3">
      <p className="text-[11px] text-ink-tertiary">{label}</p>
      <p className={`mt-0.5 font-mono text-heading font-medium ${valueColor}`}>{value}</p>
      <p className="mt-0.5 text-[11px] text-ink-tertiary">{sub}</p>
    </div>
  );
}
