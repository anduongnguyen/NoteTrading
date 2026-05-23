import { useNavigate } from 'react-router-dom';
import { StepLayout } from '@/components/layouts/StepLayout';
import { useDraftTradeStore } from '@/stores/draftTradeStore';
import { TrendSelector } from '../components/TrendSelector';
import { ConsensusHint } from './ConsensusHint';

/**
 * Step 3 — Đa khung thời gian.
 * 3 TrendSelector compact cho H4 / H1 / M15 + ConsensusHint hiển thị gợi ý đồng thuận.
 */
export function Step3Timeframes() {
  const navigate = useNavigate();
  const h4Trend = useDraftTradeStore((s) => s.h4Trend);
  const h1Trend = useDraftTradeStore((s) => s.h1Trend);
  const m15Trend = useDraftTradeStore((s) => s.m15Trend);
  const setField = useDraftTradeStore((s) => s.setField);

  const allSet = h4Trend !== null && h1Trend !== null && m15Trend !== null;

  const handleNext = () => {
    if (allSet) navigate('/trade/new/step4');
  };

  // TODO (phase sau): confirm dialog "Lưu draft / Bỏ / Hủy".
  return (
    <StepLayout
      stepNumber={3}
      title="Đa khung thời gian"
      subtitle="Phân tích H4, H1, M15"
      onBack={() => navigate('/trade/new/step2')}
      onClose={() => navigate('/home')}
      onNext={handleNext}
      nextDisabled={!allSet}
    >
      <div className="space-y-4">
        <TrendSelector
          value={h4Trend}
          onChange={(t) => setField('h4Trend', t)}
          label="H4"
          size="compact"
        />
        <TrendSelector
          value={h1Trend}
          onChange={(t) => setField('h1Trend', t)}
          label="H1"
          size="compact"
        />
        <TrendSelector
          value={m15Trend}
          onChange={(t) => setField('m15Trend', t)}
          label="M15"
          size="compact"
        />
      </div>

      <div className="mt-6">
        <ConsensusHint />
      </div>
    </StepLayout>
  );
}
