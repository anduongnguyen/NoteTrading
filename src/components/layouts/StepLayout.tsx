import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { StepIndicator } from './StepIndicator';

interface StepLayoutProps {
  stepNumber: number;
  title: string;
  subtitle?: string;
  children: ReactNode;
  /** Không truyền onBack ở Step 1 — footer sẽ chỉ có nút Next full-width. */
  onBack?: () => void;
  onNext: () => void;
  /** Gọi khi user bấm nút đóng (X). Consumer chịu trách nhiệm hiển thị confirm dialog. */
  onClose: () => void;
  /** Label nút Next; mặc định "Tiếp tục" (hoặc "Lưu lệnh" nếu isLastStep). */
  nextLabel?: string;
  nextDisabled?: boolean;
  isLastStep?: boolean;
}

/**
 * Layout chung cho 5 step vào lệnh: header có chỉ thị bước + nút đóng,
 * body là `children`, footer là cặp nút Back/Next (hoặc 1 nút Save ở step cuối).
 *
 * TODO (phase sau): confirm dialog khi bấm X — hiện onClose chỉ là callback,
 * consumer (screen của từng step) tự handle. Dialog dự kiến 3 option:
 * "Lưu draft" / "Bỏ" / "Hủy".
 */
export function StepLayout({
  stepNumber,
  title,
  subtitle,
  children,
  onBack,
  onNext,
  onClose,
  nextLabel,
  nextDisabled = false,
  isLastStep = false,
}: StepLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      {/* Header */}
      <header className="border-b border-border px-5 pb-3 pt-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-label font-medium text-ink-secondary">
            Bước {stepNumber}/5
          </span>
          <button
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            className="rounded-md p-1 text-ink-secondary transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
          >
            <X size={20} aria-hidden />
          </button>
        </div>
        <StepIndicator current={stepNumber} total={5} />
        <h1 className="mt-3 text-heading font-medium text-ink">{title}</h1>
        {subtitle && (
          <p className="mt-1 text-[13px] leading-relaxed text-ink-secondary">{subtitle}</p>
        )}
      </header>

      {/* Body */}
      <main className="flex-1 px-5 py-4">{children}</main>

      {/* Footer */}
      <footer className="border-t border-border bg-surface px-5 py-4">
        {onBack ? (
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onBack}
              className="h-12 rounded-md border border-border bg-surface text-body font-medium text-ink transition-colors hover:border-border-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
            >
              Quay lại
            </button>
            <NextButton
              onNext={onNext}
              nextDisabled={nextDisabled}
              isLastStep={isLastStep}
              label={nextLabel}
            />
          </div>
        ) : (
          <NextButton
            onNext={onNext}
            nextDisabled={nextDisabled}
            isLastStep={isLastStep}
            label={nextLabel}
            fullWidth
          />
        )}
      </footer>
    </div>
  );
}

interface NextButtonProps {
  onNext: () => void;
  nextDisabled: boolean;
  isLastStep: boolean;
  label?: string;
  fullWidth?: boolean;
}

/** Nút Next (đen) hoặc Save (xanh lá ở step cuối — quy ước ui-design.md). */
function NextButton({ onNext, nextDisabled, isLastStep, label, fullWidth }: NextButtonProps) {
  const text = label ?? (isLastStep ? 'Lưu lệnh' : 'Tiếp tục');
  const colorClass = isLastStep ? 'bg-bullish' : 'bg-ink';
  return (
    <button
      type="button"
      onClick={onNext}
      disabled={nextDisabled}
      className={`h-12 ${fullWidth ? 'w-full' : ''} rounded-md ${colorClass} text-body font-medium text-surface transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:cursor-not-allowed disabled:opacity-40`}
    >
      {text}
    </button>
  );
}
