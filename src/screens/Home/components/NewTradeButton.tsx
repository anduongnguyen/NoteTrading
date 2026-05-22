import { Plus } from 'lucide-react';

interface NewTradeButtonProps {
  onClick: () => void;
}

/** Nút lớn màu info "Vào lệnh mới" — bắt đầu quy trình 5 bước. */
export function NewTradeButton({ onClick }: NewTradeButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-12 w-full items-center justify-center gap-2 rounded-md bg-info px-4 text-body font-medium text-surface transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info/50"
    >
      <Plus size={18} aria-hidden />
      Vào lệnh mới (5 bước)
    </button>
  );
}
