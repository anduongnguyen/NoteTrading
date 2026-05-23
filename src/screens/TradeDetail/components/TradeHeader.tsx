import { formatDateTimeLong } from '@/lib/calc/format';
import type { Decision, Trade, TradeStatus } from '@/types/db';

interface TradeHeaderProps {
  trade: Trade;
}

const STYLE_LABEL: Record<Trade['style'], string> = {
  SMC: 'SMC',
  ICT: 'ICT',
  PRICE_ACTION: 'Price Action',
  INDICATOR: 'Indicator',
  MIXED: 'Mixed',
};

/** Symbol + decision pill (BUY/SELL/SKIP) + status pill phải. */
export function TradeHeader({ trade }: TradeHeaderProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="font-mono text-heading font-medium text-ink">{trade.symbol}</h2>
          <SidePill side={trade.decision} />
        </div>
        <StatusPill status={trade.status} pnlPct={trade.pnl_pct} />
      </div>
      <p className="text-label text-ink-tertiary">
        {formatDateTimeLong(trade.created_at)} · {STYLE_LABEL[trade.style]}
      </p>
    </div>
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

function StatusPill({ status, pnlPct }: { status: TradeStatus; pnlPct: number | null }) {
  if (status === 'OPEN') {
    return (
      <span className="rounded-pill bg-warning-bg px-2.5 py-1 text-label font-medium text-warning">
        Đang mở
      </span>
    );
  }
  if (status === 'CANCELED') {
    return (
      <span className="rounded-pill bg-surface-secondary px-2.5 py-1 text-label font-medium text-ink-secondary">
        Skip
      </span>
    );
  }
  if (status === 'BREAKEVEN') {
    return (
      <span className="rounded-pill bg-surface-secondary px-2.5 py-1 font-mono text-label font-medium text-ink-secondary">
        0%
      </span>
    );
  }
  if (pnlPct === null) return null;
  const positive = status === 'WIN';
  const text = `${positive ? '+' : ''}${pnlPct.toFixed(1)}%`;
  return positive ? (
    <span className="rounded-pill bg-bullish-bg px-2.5 py-1 font-mono text-label font-medium text-bullish">
      {text}
    </span>
  ) : (
    <span className="rounded-pill bg-bearish-bg px-2.5 py-1 font-mono text-label font-medium text-bearish">
      {text}
    </span>
  );
}
