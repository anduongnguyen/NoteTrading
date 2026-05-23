import { useNavigate } from 'react-router-dom';
import { StepLayout } from '@/components/layouts/StepLayout';
import { useDraftTradeStore } from '@/stores/draftTradeStore';
import { TRADING_STYLES } from '../styleOptions';
import { StyleCard } from './StyleCard';

/** Step 1 — chọn phong cách giao dịch. */
export function Step1Style() {
  const navigate = useNavigate();
  const style = useDraftTradeStore((s) => s.style);
  const setStep1 = useDraftTradeStore((s) => s.setStep1);

  const handleNext = () => {
    if (style) navigate('/trade/new/step2');
  };

  // TODO (phase sau): confirm dialog "Lưu draft / Bỏ / Hủy".
  // Tạm: thoát về Home, store vẫn giữ draft (persist).
  const handleClose = () => navigate('/home');

  return (
    <StepLayout
      stepNumber={1}
      title="Phong cách giao dịch"
      subtitle="Bạn dùng phương pháp nào?"
      onClose={handleClose}
      onNext={handleNext}
      nextDisabled={!style}
    >
      <div
        role="radiogroup"
        aria-label="Phong cách giao dịch"
        className="flex flex-col gap-2"
      >
        {TRADING_STYLES.map((option) => (
          <StyleCard
            key={option.value}
            option={option}
            selected={style === option.value}
            onClick={() => setStep1(option.value)}
          />
        ))}
      </div>
    </StepLayout>
  );
}
