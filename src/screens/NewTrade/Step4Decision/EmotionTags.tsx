import type { Emotion } from '@/types/db';

interface EmotionOption {
  value: Emotion;
  label: string;
}

const EMOTIONS: EmotionOption[] = [
  { value: 'CALM', label: 'Bình tĩnh' },
  { value: 'FOMO', label: 'FOMO' },
  { value: 'REVENGE', label: 'Trả thù' },
  { value: 'CONFIDENT', label: 'Tự tin' },
];

interface EmotionTagsProps {
  selected: Emotion | null;
  onChange: (emotion: Emotion | null) => void;
}

/**
 * 4 chip nhỏ chọn 1 cảm xúc lúc vào lệnh. Click lại chip đang chọn → bỏ chọn (toggle off).
 * `aria-pressed` thay vì `aria-checked` vì đây là toggle (có thể null), không phải radio.
 */
export function EmotionTags({ selected, onChange }: EmotionTagsProps) {
  const handleClick = (emotion: Emotion) => {
    onChange(selected === emotion ? null : emotion);
  };

  return (
    <div>
      <p className="text-[13px] font-medium text-ink-secondary">
        Cảm xúc lúc vào lệnh{' '}
        <span className="font-normal text-ink-tertiary">(tùy chọn)</span>
      </p>
      <p className="mt-0.5 text-[11px] text-ink-tertiary">
        Theo dõi cảm xúc giúp bạn nhận diện pattern thua do tâm lý.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {EMOTIONS.map((option) => {
          const isSelected = selected === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={isSelected}
              onClick={() => handleClick(option.value)}
              className={`h-9 rounded-pill border px-3 text-label font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info ${
                isSelected
                  ? 'border-ink bg-ink text-surface'
                  : 'border-border bg-surface text-ink-secondary hover:border-border-hover'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
