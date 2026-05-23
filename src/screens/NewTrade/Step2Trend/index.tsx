import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { StepLayout } from '@/components/layouts/StepLayout';
import { useDraftTradeStore } from '@/stores/draftTradeStore';
import { TrendSelector } from '../components/TrendSelector';

/**
 * Step 2 — Xu hướng ngày.
 *
 * UI: 3 nút trend lớn + textarea ghi chú bối cảnh (optional).
 * Textarea dùng local state + debounce 300ms để tránh re-render store quá nhiều
 * trong khi user gõ. Mọi navigation (Next/Back/Close) đều flush note ngay
 * để không mất dữ liệu nếu user thoát giữa khi đang debounce.
 */
export function Step2Trend() {
  const navigate = useNavigate();
  const dailyTrend = useDraftTradeStore((s) => s.dailyTrend);
  const setField = useDraftTradeStore((s) => s.setField);

  // Local state cho textarea — không subscribe vào store.contextNote
  // để mỗi keystroke không re-render component.
  const [noteLocal, setNoteLocal] = useState(
    () => useDraftTradeStore.getState().contextNote,
  );

  // Debounce 300ms ghi vào store. Bỏ qua nếu giá trị giống store hiện tại
  // (vd: mount lần đầu, hoặc sau khi store vừa được set bởi chính debounce này).
  useEffect(() => {
    const storeValue = useDraftTradeStore.getState().contextNote;
    if (noteLocal === storeValue) return;
    const timer = setTimeout(() => {
      useDraftTradeStore.getState().setField('contextNote', noteLocal);
    }, 300);
    return () => clearTimeout(timer);
  }, [noteLocal]);

  /** Lưu note ngay (không đợi debounce) — gọi trước mọi điều hướng. */
  const flushNote = () => {
    useDraftTradeStore.getState().setField('contextNote', noteLocal);
  };

  const handleNext = () => {
    if (!dailyTrend) return;
    flushNote();
    navigate('/trade/new/step3');
  };

  const handleBack = () => {
    flushNote();
    navigate('/trade/new/step1');
  };

  // TODO (phase sau): confirm dialog "Lưu draft / Bỏ / Hủy".
  const handleClose = () => {
    flushNote();
    navigate('/home');
  };

  return (
    <StepLayout
      stepNumber={2}
      title="Xu hướng ngày"
      subtitle="Bối cảnh tổng quan thế nào?"
      onBack={handleBack}
      onClose={handleClose}
      onNext={handleNext}
      nextDisabled={!dailyTrend}
    >
      <TrendSelector
        value={dailyTrend}
        onChange={(t) => setField('dailyTrend', t)}
        size="large"
      />

      <div className="mt-6">
        <label
          htmlFor="context-note"
          className="mb-1.5 block text-[13px] font-medium text-ink-secondary"
        >
          Ghi chú bối cảnh <span className="font-normal text-ink-tertiary">(tùy chọn)</span>
        </label>
        <textarea
          id="context-note"
          value={noteLocal}
          onChange={(e) => setNoteLocal(e.target.value)}
          placeholder="Ví dụ: Daily đang trong sóng tăng, gần vùng kháng cự lớn..."
          className="block min-h-[70px] w-full resize-y rounded-md border border-border bg-surface px-3 py-2 text-body text-ink outline-none transition-colors placeholder:text-ink-tertiary focus:border-ink focus-visible:ring-2 focus-visible:ring-info"
        />
      </div>
    </StepLayout>
  );
}
