import { Lightbulb } from 'lucide-react';
import { useDraftTradeStore } from '@/stores/draftTradeStore';

/**
 * Hiển thị gợi ý đồng thuận đa khung dựa trên `getMultiTimeframeAdvice` trong store.
 *
 * Đây là GỢI Ý, không phải khuyến nghị bắt buộc. Tone phải nhẹ nhàng — không alarm:
 *   - BUY/SELL → khung info-bg (xanh nhạt) + icon đèn.
 *   - WAIT → khung surface-secondary (xám nhạt).
 *   - Chưa đủ 3 khung → nhắc nhở mềm, không hiện advice.
 */
export function ConsensusHint() {
  const h4Trend = useDraftTradeStore((s) => s.h4Trend);
  const h1Trend = useDraftTradeStore((s) => s.h1Trend);
  const m15Trend = useDraftTradeStore((s) => s.m15Trend);

  const allSet = h4Trend !== null && h1Trend !== null && m15Trend !== null;

  // Component chỉ re-render khi 1 trong 3 trend đổi (do subscribed selectors phía trên),
  // nên gọi helper trực tiếp ở mỗi render là rẻ — không cần useMemo.
  const advice = useDraftTradeStore.getState().getMultiTimeframeAdvice();

  if (!allSet) {
    return (
      <div className="rounded-md bg-surface-secondary px-3 py-2.5 text-center">
        <p className="text-[13px] text-ink-tertiary">
          Chọn xu hướng cho cả 3 khung để xem gợi ý
        </p>
      </div>
    );
  }

  const isActionable = advice.suggest === 'BUY' || advice.suggest === 'SELL';
  const bgClass = isActionable ? 'bg-info-bg' : 'bg-surface-secondary';
  const textClass = isActionable ? 'text-info' : 'text-ink-secondary';

  const starCount =
    advice.strength === 'STRONG' ? 3 : advice.strength === 'MEDIUM' ? 2 : 1;
  const stars = '★'.repeat(starCount) + '☆'.repeat(3 - starCount);

  return (
    <div className={`rounded-md px-3 py-3 ${bgClass}`}>
      <div className="flex items-start gap-2.5">
        <Lightbulb size={16} className={`mt-0.5 shrink-0 ${textClass}`} aria-hidden />
        <div className="flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className={`text-[13px] font-medium ${textClass}`}>Đồng thuận đa khung</p>
            <span
              className={`text-label tracking-wider ${textClass}`}
              aria-label={`Mức độ ${advice.strength}`}
            >
              {stars}
            </span>
          </div>
          <p className={`mt-0.5 text-label leading-relaxed ${textClass}`}>{advice.note}</p>
        </div>
      </div>
    </div>
  );
}
