import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  formatAmount,
  formatWhileTyping,
  parseAmount,
  type CurrencyConfig,
} from '@/lib/calc/format';
import type { TransactionType } from '@/types/db';

interface TransactionDialogProps {
  initialType: TransactionType;
  currentCapital: number;
  currencyConfig: CurrencyConfig;
  onClose: () => void;
  onSubmit: (type: TransactionType, amount: number, note: string | undefined) => Promise<void>;
}

const NOTE_MAX = 200;
const MAX_AMOUNT = 1_000_000_000;
const WITHDRAW_WARN_RATIO = 0.5; // > 50% → warn

/**
 * Modal nạp/rút vốn. Toggle 2 mode trong cùng dialog, vì user có thể bấm "Rút"
 * rồi đổi ý sang "Nạp" mà không phải đóng/mở lại.
 *
 * Validation:
 *   - amount > 0 và < 1 tỷ
 *   - withdraw > currentCapital → block
 *   - withdraw > 50% currentCapital → warn (không block)
 */
export function TransactionDialog({
  initialType,
  currentCapital,
  currencyConfig,
  onClose,
  onSubmit,
}: TransactionDialogProps) {
  const [mode, setMode] = useState<TransactionType>(initialType);
  const [displayValue, setDisplayValue] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose, submitting]);

  const amount = parseAmount(displayValue, currencyConfig);
  const sym = currencyConfig.symbol;
  const isWithdraw = mode === 'withdraw';

  let validationError: string | null = null;
  let warningMsg: string | null = null;
  if (amount === null || amount <= 0) {
    validationError = null; // chưa nhập → không show error, chỉ disable button
  } else if (amount >= MAX_AMOUNT) {
    validationError = 'Số tiền quá lớn — tối đa 1 tỷ';
  } else if (isWithdraw && amount > currentCapital) {
    validationError = `Không đủ vốn. Vốn hiện tại: ${sym}${formatAmount(currentCapital, currencyConfig)}`;
  } else if (isWithdraw && amount > currentCapital * WITHDRAW_WARN_RATIO) {
    warningMsg = `Bạn đang rút hơn 50% vốn (${sym}${formatAmount(currentCapital, currencyConfig)}). Có chắc không?`;
  }

  const canSubmit =
    !submitting && amount !== null && amount > 0 && validationError === null;

  const handleAmountChange = (input: string) => {
    setDisplayValue(formatWhileTyping(input, currencyConfig));
  };

  const handleAmountBlur = () => {
    if (amount !== null && amount > 0) {
      setDisplayValue(formatAmount(amount, currencyConfig));
    }
  };

  const handleSubmit = () => {
    if (!canSubmit || amount === null) return;
    setSubmitting(true);
    setError(null);
    void (async () => {
      try {
        await onSubmit(mode, amount, note.trim() || undefined);
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Không lưu được giao dịch');
        setSubmitting(false);
      }
    })();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
    >
      <div className="flex max-h-[92vh] w-full max-w-[480px] flex-col overflow-hidden rounded-t-lg bg-surface sm:rounded-lg">
        <header className="flex items-center justify-between border-b border-border px-5 py-3">
          <h2 id="tx-dialog-title" className="text-body font-medium text-ink">
            {isWithdraw ? 'Rút vốn' : 'Nạp vốn'}
          </h2>
          <button
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            disabled={submitting}
            className="rounded-md p-1 text-ink-secondary transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:opacity-40"
          >
            <X size={20} aria-hidden />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div role="radiogroup" aria-label="Loại giao dịch" className="grid grid-cols-2 gap-2">
            <ModeButton
              active={mode === 'deposit'}
              onClick={() => setMode('deposit')}
              disabled={submitting}
              activeClass="bg-bullish text-surface"
            >
              ↑ Nạp vốn
            </ModeButton>
            <ModeButton
              active={mode === 'withdraw'}
              onClick={() => setMode('withdraw')}
              disabled={submitting}
              activeClass="bg-bearish text-surface"
            >
              ↓ Rút vốn
            </ModeButton>
          </div>

          <div>
            <label htmlFor="tx-amount" className="mb-1 block text-label font-medium text-ink">
              Số tiền
            </label>
            <div
              className={`flex items-center gap-1.5 rounded-md border bg-surface px-3 ${
                validationError ? 'border-bearish' : 'border-border focus-within:border-ink'
              }`}
            >
              <span className="text-[18px] font-medium text-ink-tertiary" aria-hidden>
                {sym}
              </span>
              <input
                id="tx-amount"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0"
                value={displayValue}
                onChange={(e) => handleAmountChange(e.target.value)}
                onBlur={handleAmountBlur}
                disabled={submitting}
                className="h-12 w-full bg-transparent font-mono text-[18px] font-medium text-ink outline-none placeholder:text-ink-tertiary disabled:opacity-40"
              />
            </div>
            {validationError && (
              <p className="mt-1.5 text-label text-bearish">{validationError}</p>
            )}
            {!validationError && warningMsg && (
              <p className="mt-1.5 text-label text-warning">{warningMsg}</p>
            )}
            {!isWithdraw && (
              <p className="mt-1.5 text-[11px] text-ink-tertiary">
                Vốn hiện tại: {sym}
                {formatAmount(currentCapital, currencyConfig)}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="tx-note" className="mb-1 block text-label font-medium text-ink">
              Ghi chú (tùy chọn)
            </label>
            <input
              id="tx-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, NOTE_MAX))}
              disabled={submitting}
              maxLength={NOTE_MAX}
              placeholder={
                isWithdraw ? 'VD: rút lãi tháng 5' : 'VD: nạp thêm vốn dài hạn'
              }
              className="h-11 w-full rounded-md border border-border bg-surface px-3 text-[13px] text-ink focus-visible:border-info focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:opacity-40"
            />
            <p className="mt-1 text-right text-[11px] text-ink-tertiary">
              {note.length}/{NOTE_MAX}
            </p>
          </div>

          {error && (
            <div className="rounded-md bg-bearish-bg px-3 py-2.5">
              <p className="text-[13px] text-bearish">{error}</p>
            </div>
          )}
        </div>

        <footer className="grid grid-cols-2 gap-3 border-t border-border bg-surface px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="h-11 rounded-md border border-border bg-surface text-body font-medium text-ink transition-colors hover:border-border-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:opacity-40"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit}
            className={`h-11 rounded-md text-body font-medium text-surface transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:cursor-not-allowed disabled:opacity-40 ${
              isWithdraw ? 'bg-bearish' : 'bg-bullish'
            }`}
          >
            {submitting ? 'Đang lưu…' : isWithdraw ? 'Xác nhận rút' : 'Xác nhận nạp'}
          </button>
        </footer>
      </div>
    </div>
  );
}

function ModeButton({
  active,
  onClick,
  disabled,
  activeClass,
  children,
}: {
  active: boolean;
  onClick: () => void;
  disabled?: boolean;
  activeClass: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      disabled={disabled}
      className={`h-11 rounded-md text-body font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:opacity-40 ${
        active
          ? activeClass
          : 'border border-border bg-surface text-ink-secondary hover:border-border-hover'
      }`}
    >
      {children}
    </button>
  );
}
