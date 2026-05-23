import { AlertTriangle } from 'lucide-react';
import { useDraftTradeStore } from '@/stores/draftTradeStore';

/**
 * Cảnh báo khi quyết định BUY/SELL ngược lại gợi ý đa khung.
 * KHÔNG block user — chỉ là nhắc nhở mềm.
 *
 * - decision='BUY' + advice='SELL' (hoặc ngược lại) → đỏ (mâu thuẫn rõ).
 * - decision=BUY/SELL + advice='WAIT' (đa khung không rõ) → amber (cảnh báo nhẹ).
 * - decision=SKIP → ẩn (không có gì mâu thuẫn).
 * - Chưa đủ 3 trend (Step 3 chưa hoàn tất) → ẩn (tránh noise).
 */
export function ConflictWarning() {
  const decision = useDraftTradeStore((s) => s.decision);
  const h4Trend = useDraftTradeStore((s) => s.h4Trend);
  const h1Trend = useDraftTradeStore((s) => s.h1Trend);
  const m15Trend = useDraftTradeStore((s) => s.m15Trend);

  if (decision !== 'BUY' && decision !== 'SELL') return null;
  if (h4Trend === null || h1Trend === null || m15Trend === null) return null;

  const advice = useDraftTradeStore.getState().getMultiTimeframeAdvice();

  let severity: 'red' | 'amber' | null = null;
  let message = '';

  if (decision === 'BUY' && advice.suggest === 'SELL') {
    severity = 'red';
    message = 'Bạn đang quyết định MUA nhưng đa khung gợi ý BÁN. Có chắc không?';
  } else if (decision === 'SELL' && advice.suggest === 'BUY') {
    severity = 'red';
    message = 'Bạn đang quyết định BÁN nhưng đa khung gợi ý MUA. Có chắc không?';
  } else if (advice.suggest === 'WAIT') {
    severity = 'amber';
    const action = decision === 'BUY' ? 'MUA' : 'BÁN';
    message = `Bạn đang quyết định ${action} nhưng đa khung không rõ xu hướng. Có chắc không?`;
  }

  if (severity === null) return null;

  const bgClass = severity === 'red' ? 'bg-bearish-bg' : 'bg-warning-bg';
  const textClass = severity === 'red' ? 'text-bearish' : 'text-warning';

  return (
    <div className={`flex gap-2.5 rounded-md px-3 py-2.5 ${bgClass}`} role="alert">
      <AlertTriangle size={16} className={`mt-0.5 shrink-0 ${textClass}`} aria-hidden />
      <p className={`text-[13px] leading-relaxed ${textClass}`}>{message}</p>
    </div>
  );
}
