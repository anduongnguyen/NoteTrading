interface StepIndicatorProps {
  current: number;
  total?: number;
}

/**
 * Chỉ thị tiến trình 5 bước. Render N thanh ngang nhỏ, mỗi thanh đại diện 1 step.
 * Màu:
 *   - done (step đã qua) → bullish
 *   - active (step hiện tại) → info
 *   - todo (chưa tới) → border-hover (gray nhạt)
 */
export function StepIndicator({ current, total = 5 }: StepIndicatorProps) {
  return (
    <div
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={current}
      aria-label={`Bước ${current} trên ${total}`}
      className="flex gap-1"
    >
      {Array.from({ length: total }, (_, i) => {
        const stepNum = i + 1;
        const isDone = current > stepNum;
        const isActive = current === stepNum;
        const colorClass = isDone
          ? 'bg-bullish'
          : isActive
            ? 'bg-info'
            : 'bg-border-hover';
        return (
          <div
            key={stepNum}
            className={`h-[3px] flex-1 rounded-full transition-colors ${colorClass}`}
            aria-hidden
          />
        );
      })}
    </div>
  );
}
