import type { Emotion, Trade, Trend } from '@/types/db';

interface TradeContextProps {
  trade: Trade;
}

const TREND_LABEL: Record<Trend, string> = {
  UP: 'Tăng',
  DOWN: 'Giảm',
  SIDEWAYS: 'Ngang',
};

const EMOTION_LABEL: Record<Emotion, string> = {
  CALM: 'Bình tĩnh',
  FOMO: 'FOMO',
  REVENGE: 'Trả đũa',
  CONFIDENT: 'Tự tin',
};

/** Card hiển thị bối cảnh phân tích: xu hướng ngày + đa khung TG + emotion. */
export function TradeContext({ trade }: TradeContextProps) {
  return (
    <div className="space-y-2.5 rounded-md bg-surface-secondary p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-label font-medium text-ink-secondary">Bối cảnh phân tích</h3>
        {trade.emotion && (
          <span className="rounded-pill bg-info-bg px-2 py-0.5 text-[11px] font-medium text-info">
            {EMOTION_LABEL[trade.emotion]}
          </span>
        )}
      </div>
      <Row
        label="Xu hướng ngày"
        value={
          <span className="text-[13px] text-ink">
            {trendArrow(trade.daily_trend)} {TREND_LABEL[trade.daily_trend]}
          </span>
        }
      />
      <Row
        label="Đa khung TG"
        value={
          <span className="font-mono text-[13px] text-ink">
            H4 {trendArrow(trade.h4_trend)} · H1 {trendArrow(trade.h1_trend)} · M15{' '}
            {trendArrow(trade.m15_trend)}
          </span>
        }
      />
      {trade.context_note && (
        <div className="border-t border-border pt-2">
          <p className="mb-0.5 text-label text-ink-secondary">Ghi chú</p>
          <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-ink">
            {trade.context_note}
          </p>
        </div>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 text-[13px]">
      <span className="text-ink-secondary">{label}</span>
      {value}
    </div>
  );
}

function trendArrow(t: Trend): string {
  return t === 'UP' ? '↑' : t === 'DOWN' ? '↓' : '→';
}
