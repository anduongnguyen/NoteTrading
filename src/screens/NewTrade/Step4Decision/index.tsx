import { type ChangeEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { StepLayout } from '@/components/layouts/StepLayout';
import { useDraftTradeStore } from '@/stores/draftTradeStore';
import { ChartUpload } from './ChartUpload';
import { ConflictWarning } from './ConflictWarning';
import { DecisionButtons } from './DecisionButtons';
import { EmotionTags } from './EmotionTags';

const REASON_MAX = 2000;

/**
 * Step 4 — Quyết định.
 *
 * BUY/SELL: yêu cầu symbol + reason (cả 2 phải có ký tự non-whitespace).
 * SKIP: tất cả optional — nút Tiếp tục luôn enable; nếu có lý do thì lưu vào field `reason`
 * (dùng chung 1 cột DB, label UI khác nhau).
 *
 * Symbol viết hoa tự động ngay khi gõ. Reason dùng debounce 300ms như Step 2 để
 * không re-render mỗi keystroke; flush vào store ngay trước mọi navigate.
 */
export function Step4Decision() {
  const navigate = useNavigate();
  const decision = useDraftTradeStore((s) => s.decision);
  const symbol = useDraftTradeStore((s) => s.symbol);
  const emotion = useDraftTradeStore((s) => s.emotion);
  const chartImagePath = useDraftTradeStore((s) => s.chartImagePath);
  const setField = useDraftTradeStore((s) => s.setField);

  const [reasonLocal, setReasonLocal] = useState(
    () => useDraftTradeStore.getState().reason,
  );

  useEffect(() => {
    const storeValue = useDraftTradeStore.getState().reason;
    if (reasonLocal === storeValue) return;
    const timer = setTimeout(() => {
      useDraftTradeStore.getState().setField('reason', reasonLocal);
    }, 300);
    return () => clearTimeout(timer);
  }, [reasonLocal]);

  const flushReason = () => {
    useDraftTradeStore.getState().setField('reason', reasonLocal);
  };

  const isAction = decision === 'BUY' || decision === 'SELL';
  const nextDisabled =
    decision === null ||
    (isAction && (symbol.trim() === '' || reasonLocal.trim() === ''));

  const handleNext = () => {
    if (nextDisabled) return;
    flushReason();
    navigate('/trade/new/step5');
  };

  const handleBack = () => {
    flushReason();
    navigate('/trade/new/step3');
  };

  // TODO (phase sau): confirm dialog "Lưu draft / Bỏ / Hủy".
  const handleClose = () => {
    flushReason();
    navigate('/home');
  };

  const onSymbolChange = (e: ChangeEvent<HTMLInputElement>) => {
    setField('symbol', e.target.value.toUpperCase());
  };

  return (
    <StepLayout
      stepNumber={4}
      title="Quyết định"
      subtitle="Mua, bán, hay đứng ngoài?"
      onBack={handleBack}
      onClose={handleClose}
      onNext={handleNext}
      nextDisabled={nextDisabled}
    >
      <DecisionButtons value={decision} onChange={(d) => setField('decision', d)} />

      {isAction && (
        <div className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="symbol-input"
              className="mb-1.5 block text-[13px] font-medium text-ink-secondary"
            >
              Cặp tiền / Mã <span className="text-bearish">*</span>
            </label>
            <input
              id="symbol-input"
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="VD: EURUSD, XAUUSD, BTCUSD"
              value={symbol}
              onChange={onSymbolChange}
              className="block h-11 w-full rounded-md border border-border bg-surface px-3 font-mono text-body text-ink outline-none transition-colors placeholder:text-ink-tertiary focus:border-ink"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-baseline justify-between">
              <label
                htmlFor="reason-input"
                className="block text-[13px] font-medium text-ink-secondary"
              >
                Lý do vào lệnh <span className="text-bearish">*</span>
              </label>
              <span className="text-[11px] text-ink-tertiary">
                {reasonLocal.length}/{REASON_MAX}
              </span>
            </div>
            <textarea
              id="reason-input"
              value={reasonLocal}
              onChange={(e) => setReasonLocal(e.target.value)}
              maxLength={REASON_MAX}
              placeholder="VD: BOS giảm vừa quét, FVG tại key level, giá đang test lại..."
              className="block min-h-[80px] w-full resize-y rounded-md border border-border bg-surface px-3 py-2 text-body text-ink outline-none transition-colors placeholder:text-ink-tertiary focus:border-ink"
            />
          </div>

          <div>
            <p className="mb-1.5 text-[13px] font-medium text-ink-secondary">
              Ảnh biểu đồ TradingView{' '}
              <span className="font-normal text-ink-tertiary">(tùy chọn)</span>
            </p>
            <ChartUpload
              value={chartImagePath}
              onChange={(path) => setField('chartImagePath', path)}
            />
          </div>

          <EmotionTags selected={emotion} onChange={(e) => setField('emotion', e)} />

          <ConflictWarning />
        </div>
      )}

      {decision === 'SKIP' && (
        <div className="mt-6">
          <label
            htmlFor="skip-reason-input"
            className="mb-1.5 block text-[13px] font-medium text-ink-secondary"
          >
            Lý do không vào lệnh{' '}
            <span className="font-normal text-ink-tertiary">(tùy chọn)</span>
          </label>
          <textarea
            id="skip-reason-input"
            value={reasonLocal}
            onChange={(e) => setReasonLocal(e.target.value)}
            maxLength={REASON_MAX}
            placeholder="VD: Đa khung không đồng thuận, chờ setup rõ hơn..."
            className="block min-h-[80px] w-full resize-y rounded-md border border-border bg-surface px-3 py-2 text-body text-ink outline-none transition-colors placeholder:text-ink-tertiary focus:border-ink"
          />
          <p className="mt-1.5 text-[11px] text-ink-tertiary">
            Ghi lại lý do bỏ qua giúp học từ các setup không phù hợp.
          </p>
        </div>
      )}
    </StepLayout>
  );
}
