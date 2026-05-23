import type { StyleOption } from '../styleOptions';

interface StyleCardProps {
  option: StyleOption;
  selected: boolean;
  onClick: () => void;
}

/**
 * Card chọn 1 phong cách giao dịch.
 *
 * Dùng `<button role="radio">` + `aria-checked` — Space/Enter để select hoạt động
 * nguyên bản nhờ button. Border luôn là 2px (transparent → info) để tránh shift
 * layout khi đổi trạng thái selected.
 */
export function StyleCard({ option, selected, onClick }: StyleCardProps) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={`block w-full rounded-md border-2 px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info ${
        selected
          ? 'border-info bg-info-bg'
          : 'border-border bg-surface hover:border-border-hover hover:bg-surface-secondary'
      }`}
    >
      <p
        className={`text-body font-medium ${selected ? 'text-info' : 'text-ink'}`}
      >
        {option.label}
      </p>
      <p
        className={`mt-0.5 text-label ${selected ? 'text-info' : 'text-ink-secondary'}`}
      >
        {option.description}
      </p>
    </button>
  );
}
