import { formatAmount, type CurrencyConfig } from '@/lib/calc/format';
import type { StyleStats, SymbolStats } from '@/lib/stats/calc';

type Row = {
  key: string;
  label: string;
  total: number;
  decided: number;
  wins: number;
  winRate: number | null;
  totalPnl: number;
};

interface BreakdownBarsProps {
  title: string;
  rows: Row[];
  currencyConfig: CurrencyConfig;
  /** Hiện text này khi mảng rows rỗng. */
  emptyMessage?: string;
}

/**
 * Horizontal bar chart custom (không dùng recharts) — đơn giản, ít DOM hơn.
 * Mỗi row: label + winrate bar fill % + totals + pnl.
 */
function BreakdownBarsBase({ title, rows, currencyConfig, emptyMessage }: BreakdownBarsProps) {
  return (
    <div className="rounded-md bg-surface-secondary p-3">
      <p className="mb-2 text-label font-medium text-ink-secondary">{title}</p>
      {rows.length === 0 ? (
        <p className="py-2 text-[13px] text-ink-tertiary">
          {emptyMessage ?? 'Chưa có dữ liệu'}
        </p>
      ) : (
        <ul className="space-y-2.5">
          {rows.map((row) => (
            <BarRow key={row.key} row={row} currencyConfig={currencyConfig} />
          ))}
        </ul>
      )}
    </div>
  );
}

function BarRow({ row, currencyConfig }: { row: Row; currencyConfig: CurrencyConfig }) {
  const sym = currencyConfig.symbol;
  const wr = row.winRate;
  const pnlColor =
    row.totalPnl > 0 ? 'text-bullish' : row.totalPnl < 0 ? 'text-bearish' : 'text-ink-secondary';
  const pnlText =
    row.totalPnl === 0
      ? `${sym}0`
      : `${row.totalPnl > 0 ? '+' : '-'}${sym}${formatAmount(Math.abs(row.totalPnl), currencyConfig)}`;

  return (
    <li>
      <div className="mb-1 flex items-baseline justify-between gap-2 text-[12px]">
        <span className="font-medium text-ink">{row.label}</span>
        <span className="font-mono text-ink-tertiary">
          {row.decided > 0 ? `${row.wins}/${row.decided}` : `${row.total} lệnh`}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <div className="h-2 flex-1 overflow-hidden rounded-pill bg-surface">
          {wr !== null ? (
            <div
              className="h-full rounded-pill bg-bullish"
              style={{ width: `${Math.max(2, wr)}%` }}
              aria-hidden
            />
          ) : (
            <div className="h-full w-1 rounded-pill bg-border" aria-hidden />
          )}
        </div>
        <span className="w-12 shrink-0 text-right font-mono text-[11px] text-ink">
          {wr === null ? '—' : `${wr.toFixed(0)}%`}
        </span>
        <span className={`w-20 shrink-0 text-right font-mono text-[11px] ${pnlColor}`}>
          {pnlText}
        </span>
      </div>
    </li>
  );
}

export function WinRateByStyle({
  data,
  currencyConfig,
}: {
  data: StyleStats[];
  currencyConfig: CurrencyConfig;
}) {
  const rows: Row[] = data.map((s) => ({
    key: s.style,
    label: STYLE_LABEL[s.style] ?? s.style,
    total: s.total,
    decided: s.decided,
    wins: s.wins,
    winRate: s.winRate,
    totalPnl: s.totalPnl,
  }));
  return (
    <BreakdownBarsBase
      title="Tỷ lệ thắng theo phong cách"
      rows={rows}
      currencyConfig={currencyConfig}
    />
  );
}

export function WinRateBySymbol({
  data,
  currencyConfig,
}: {
  data: SymbolStats[];
  currencyConfig: CurrencyConfig;
}) {
  const rows: Row[] = data.map((s) => ({
    key: s.symbol,
    label: s.symbol,
    total: s.total,
    decided: s.decided,
    wins: s.wins,
    winRate: s.winRate,
    totalPnl: s.totalPnl,
  }));
  return (
    <BreakdownBarsBase
      title="Tỷ lệ thắng theo symbol"
      rows={rows}
      currencyConfig={currencyConfig}
    />
  );
}

const STYLE_LABEL: Record<string, string> = {
  SMC: 'SMC',
  ICT: 'ICT',
  PRICE_ACTION: 'Price Action',
  INDICATOR: 'Indicator',
  MIXED: 'Mixed',
};
