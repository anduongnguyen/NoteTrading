import { formatDateTime } from '@/lib/calc/format';
import type { Decision, Trade, TradeStatus, Trend } from '@/types/db';

interface RecentTradesProps {
  trades: Trade[];
  totalCount: number;
  onViewAll: () => void;
  onTradeClick: (id: number) => void;
}

/** Danh sách 3 lệnh gần đây + link "Xem tất cả" nếu còn lệnh khác. */
export function RecentTrades({ trades, totalCount, onViewAll, onTradeClick }: RecentTradesProps) {
  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-[13px] font-medium text-ink-secondary">Lệnh gần đây</h2>
        {totalCount > 3 && (
          <button
            type="button"
            onClick={onViewAll}
            className="text-label font-medium text-info hover:underline focus-visible:underline focus-visible:outline-none"
          >
            Xem tất cả →
          </button>
        )}
      </div>
      {trades.length === 0 ? (
        <EmptyState />
      ) : (
        <ul className="space-y-2">
          {trades.map((trade) => (
            <li key={trade.id}>
              <TradeRow trade={trade} onClick={() => onTradeClick(trade.id)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TradeRow({ trade, onClick }: { trade: Trade; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="block w-full cursor-pointer rounded-md border border-border bg-surface p-3 text-left transition-colors hover:border-border-hover hover:bg-surface-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-body font-medium text-ink">{trade.symbol}</span>
          <SidePill side={trade.decision} />
        </div>
        <ResultPill status={trade.status} pnlPct={trade.pnl_pct} />
      </div>
      <p className="mt-1.5 text-label text-ink-tertiary">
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

function ResultPill({ status, pnlPct }: { status: TradeStatus; pnlPct: number | null }) {
  if (status === 'OPEN') {
    return (
      <span className="rounded-pill bg-warning-bg px-2 py-0.5 text-[11px] font-medium text-warning">
        Đang mở
      </span>
    );
  }
  if (status === 'CANCELED') {
    return (
      <span className="rounded-pill bg-surface-secondary px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
        Đã hủy
      </span>
    );
  }
  if (pnlPct === null) {
    return null;
  }
  const positive = pnlPct >= 0;
  const text = `${positive ? '+' : ''}${pnlPct.toFixed(1)}%`;
  return positive ? (
    <span className="rounded-pill bg-bullish-bg px-2 py-0.5 font-mono text-[11px] font-medium text-bullish">
      {text}
    </span>
  ) : (
    <span className="rounded-pill bg-bearish-bg px-2 py-0.5 font-mono text-[11px] font-medium text-bearish">
      {text}
    </span>
  );
}

function trendArrow(t: Trend): string {
  return t === 'UP' ? '↑' : t === 'DOWN' ? '↓' : '→';
}

function EmptyState() {
  return (
    <div className="rounded-lg border border-dashed border-border px-4 py-6 text-center">
      <p className="text-[13px] text-ink-secondary">
        Chưa có lệnh nào. Bấm{' '}
        <span className="font-medium text-ink">&quot;Vào lệnh mới&quot;</span> để bắt đầu.
      </p>
    </div>
  );
}
