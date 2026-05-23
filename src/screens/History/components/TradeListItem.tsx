import { ImageIcon } from 'lucide-react';
import { formatAmount, formatDateTime, type CurrencyConfig } from '@/lib/calc/format';
import type { Decision, Trade, TradeStatus, Trend } from '@/types/db';

interface TradeListItemProps {
  trade: Trade;
  currencyConfig: CurrencyConfig;
  onClick: () => void;
}

/** Item lệnh trong History — chi tiết hơn TradeRow ở Home (có P&L, chart icon). */
export function TradeListItem({ trade, currencyConfig, onClick }: TradeListItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="block w-full cursor-pointer rounded-md border border-border bg-surface p-3 text-left transition-colors hover:border-border-hover hover:bg-surface-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="font-mono text-body font-medium text-ink">{trade.symbol}</span>
          <SidePill side={trade.decision} />
          {trade.chart_images.length > 0 && (
            <span
              className="flex items-center gap-0.5 text-[11px] text-ink-tertiary"
              title={`${trade.chart_images.length} ảnh`}
            >
              <ImageIcon size={11} aria-hidden />
              {trade.chart_images.length}
            </span>
          )}
        </div>
        <ResultPill
          status={trade.status}
          pnlPct={trade.pnl_pct}
          pnlAmount={trade.pnl_amount}
          currencyConfig={currencyConfig}
        />
      </div>
      <p className="mt-1 truncate text-label text-ink-tertiary">
        {trade.style} · {trendArrow(trade.h4_trend)}
        {trendArrow(trade.h1_trend)}
        {trendArrow(trade.m15_trend)} · {formatDateTime(trade.created_at)}
      </p>
    </button>
  );
}

function SidePill({ side }: { side: Decision }) {
  if (side === 'BUY') {
    return (
      <span className="rounded-pill bg-bullish-bg px-2 py-0.5 text-[11px] font-medium text-bullish">
        BUY
      </span>
    );
  }
  if (side === 'SELL') {
    return (
      <span className="rounded-pill bg-bearish-bg px-2 py-0.5 text-[11px] font-medium text-bearish">
        SELL
      </span>
    );
  }
  return (
    <span className="rounded-pill bg-surface-secondary px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
      SKIP
    </span>
  );
}

function ResultPill({
  status,
  pnlPct,
  pnlAmount,
  currencyConfig,
}: {
  status: TradeStatus;
  pnlPct: number | null;
  pnlAmount: number | null;
  currencyConfig: CurrencyConfig;
}) {
  if (status === 'OPEN') {
    return (
      <span className="shrink-0 rounded-pill bg-warning-bg px-2 py-0.5 text-[11px] font-medium text-warning">
        Đang mở
      </span>
    );
  }
  if (status === 'CANCELED') {
    return (
      <span className="shrink-0 rounded-pill bg-surface-secondary px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
        Skip
      </span>
    );
  }
  if (status === 'BREAKEVEN' || pnlPct === null) {
    return (
      <span className="shrink-0 rounded-pill bg-surface-secondary px-2 py-0.5 font-mono text-[11px] font-medium text-ink-secondary">
        0%
      </span>
    );
  }
  const positive = pnlPct >= 0;
  const pctText = `${positive ? '+' : ''}${pnlPct.toFixed(1)}%`;
  const amountText =
    pnlAmount !== null
      ? `${positive ? '+' : '-'}${currencyConfig.symbol}${formatAmount(
          Math.abs(pnlAmount),
          currencyConfig,
        )}`
      : null;
  const bg = positive ? 'bg-bullish-bg' : 'bg-bearish-bg';
  const color = positive ? 'text-bullish' : 'text-bearish';
  return (
    <div className={`flex shrink-0 flex-col items-end rounded-md ${bg} px-2 py-0.5`}>
      <span className={`font-mono text-[11px] font-medium ${color}`}>{pctText}</span>
      {amountText && (
        <span className={`font-mono text-[10px] ${color} opacity-80`}>{amountText}</span>
      )}
    </div>
  );
}

function trendArrow(t: Trend): string {
  return t === 'UP' ? '↑' : t === 'DOWN' ? '↓' : '→';
}
