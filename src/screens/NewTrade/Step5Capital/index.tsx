import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { StepLayout } from '@/components/layouts/StepLayout';
import { CURRENCY_CONFIG, type CurrencyConfig } from '@/lib/calc/format';
import { getCurrentCapital } from '@/lib/db/repositories/capitalRepo';
import { getSettings } from '@/lib/db/repositories/settingsRepo';
import { create as createTrade, type NewTrade } from '@/lib/db/repositories/tradeRepo';
import { useDraftTradeStore } from '@/stores/draftTradeStore';
import { CapitalDisplay } from './CapitalDisplay';
import { SLTPInput } from './SLTPInput';
import { TradeSummary } from './TradeSummary';
import { ValidationWarnings } from './ValidationWarnings';
import { computeWarnings, hasBlocking } from './validationLogic';

/**
 * Step 5 — Vốn + SL/TP + Final submit.
 *
 * BUY/SELL: yêu cầu nhập SL%/TP%, hiển thị calc real-time + warnings.
 * SKIP: bỏ qua SL/TP, hiện info card, vẫn submit (status=CANCELED) để ghi nhật ký.
 *
 * Submit:
 *   - Build payload từ store + capital snapshot từ DB
 *   - tradeRepo.create()
 *   - store.reset() (xoá luôn localStorage qua persist.clearStorage)
 *   - navigate('/home')
 *
 * Lỗi submit → giữ user ở Step 5, hiện submitError; KHÔNG navigate, KHÔNG reset.
 */
export function Step5Capital() {
  const navigate = useNavigate();
  const decision = useDraftTradeStore((s) => s.decision);
  const isSkip = decision === 'SKIP';

  const [currentCapital, setCurrentCapital] = useState<number | null>(null);
  const [currencyConfig, setCurrencyConfig] = useState<CurrencyConfig | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // SL/TP local state — đồng bộ sang store sau khi parse thành công.
  const [slInput, setSlInput] = useState(() => {
    const v = useDraftTradeStore.getState().slPct;
    return v === null ? '' : String(v);
  });
  const [tpInput, setTpInput] = useState(() => {
    const v = useDraftTradeStore.getState().tpPct;
    return v === null ? '' : String(v);
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const slParsed = Number.parseFloat(slInput);
  const tpParsed = Number.parseFloat(tpInput);
  const slValid = Number.isFinite(slParsed) && slParsed > 0 ? slParsed : null;
  const tpValid = Number.isFinite(tpParsed) && tpParsed > 0 ? tpParsed : null;

  // Sync local → store mỗi khi parse thay đổi
  useEffect(() => {
    useDraftTradeStore.getState().setField('slPct', slValid);
  }, [slValid]);
  useEffect(() => {
    useDraftTradeStore.getState().setField('tpPct', tpValid);
  }, [tpValid]);

  // Fetch capital + settings 1 lần khi mount
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [cap, settings] = await Promise.all([getCurrentCapital(), getSettings()]);
        if (cancelled) return;
        setCurrentCapital(cap);
        setCurrencyConfig(CURRENCY_CONFIG[settings.currency]);
      } catch (err) {
        if (!cancelled) {
          setFetchError(err instanceof Error ? err.message : 'Không lấy được vốn');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const warnings = computeWarnings(slValid, tpValid, currentCapital);
  const sltpReady = isSkip || (slValid !== null && tpValid !== null);
  const blocking = !isSkip && hasBlocking(warnings);
  const nextDisabled = !sltpReady || blocking || isSubmitting || currentCapital === null;

  const handleSubmit = () => {
    if (nextDisabled || currentCapital === null) return;

    const draft = useDraftTradeStore.getState();

    // Defensive validate — phòng case user URL-navigate trực tiếp tới Step 5
    if (
      !draft.style ||
      !draft.dailyTrend ||
      !draft.h4Trend ||
      !draft.h1Trend ||
      !draft.m15Trend ||
      !draft.decision
    ) {
      setSubmitError('Draft chưa đủ thông tin các bước trước. Vui lòng quay lại.');
      return;
    }
    if (!isSkip && (!draft.symbol.trim() || !draft.reason.trim())) {
      setSubmitError('Step 4 chưa đủ — quay lại điền symbol và lý do.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    const payload: NewTrade = {
      style: draft.style,
      daily_trend: draft.dailyTrend,
      context_note: draft.contextNote.trim() || null,
      h4_trend: draft.h4Trend,
      h1_trend: draft.h1Trend,
      m15_trend: draft.m15Trend,
      decision: draft.decision,
      symbol: draft.symbol,
      reason: draft.reason,
      chart_image_path: draft.chartImagePath,
      capital_at_entry: currentCapital,
      sl_pct: isSkip ? null : slValid,
      tp_pct: isSkip ? null : tpValid,
      emotion: draft.emotion,
      status: isSkip ? 'CANCELED' : 'OPEN',
    };

    void (async () => {
      try {
        await createTrade(payload);
        // Sau khi commit thành công → reset draft (clear localStorage)
        draft.reset();
        navigate('/home');
      } catch (err) {
        setSubmitError(err instanceof Error ? err.message : 'Không lưu được lệnh');
        setIsSubmitting(false);
      }
    })();
  };

  const handleBack = () => navigate('/trade/new/step4');
  const handleClose = () => navigate('/home');

  return (
    <StepLayout
      stepNumber={5}
      title="Quản lý vốn"
      subtitle={isSkip ? 'Xác nhận lưu lệnh SKIP' : 'SL & TP cho lệnh này'}
      onBack={handleBack}
      onClose={handleClose}
      onNext={handleSubmit}
      nextDisabled={nextDisabled}
      nextLabel={isSubmitting ? 'Đang lưu…' : '✓ Lưu lệnh'}
      isLastStep
    >
      <div className="space-y-4">
        <CapitalDisplay capital={currentCapital} currencyConfig={currencyConfig} />

        {fetchError && (
          <div className="rounded-md bg-bearish-bg px-3 py-2.5">
            <p className="text-[13px] text-bearish">{fetchError}</p>
          </div>
        )}

        {!isSkip && currencyConfig && (
          <>
            <SLTPInput
              slInput={slInput}
              tpInput={tpInput}
              onSLChange={setSlInput}
              onTPChange={setTpInput}
              currentCapital={currentCapital}
              currencyConfig={currencyConfig}
            />
            <TradeSummary
              slPct={slValid}
              tpPct={tpValid}
              currentCapital={currentCapital}
              currencyConfig={currencyConfig}
            />
            <ValidationWarnings warnings={warnings} />
          </>
        )}

        {isSkip && (
          <div className="rounded-md bg-info-bg px-3 py-3">
            <p className="text-[13px] leading-relaxed text-info">
              Đây là lệnh <strong>SKIP</strong> — không cần SL/TP. Quyết định không vào
              lệnh sẽ được lưu để học hỏi (status: CANCELED, không trừ vốn).
            </p>
          </div>
        )}

        {submitError && (
          <div className="rounded-md bg-bearish-bg px-3 py-2.5">
            <p className="text-[13px] text-bearish">{submitError}</p>
          </div>
        )}
      </div>
    </StepLayout>
  );
}
