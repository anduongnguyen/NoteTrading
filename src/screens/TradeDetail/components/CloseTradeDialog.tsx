import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatAmount, type CurrencyConfig } from '@/lib/calc/format';
import { getCurrentCapital } from '@/lib/db/repositories/capitalRepo';
import { profitAmount } from '@/lib/trading/calc';
import * as tradeRepo from '@/lib/db/repositories/tradeRepo';
import type { Trade } from '@/types/db';

interface CloseTradeDialogProps {
  trade: Trade;
  currencyConfig: CurrencyConfig;
  onClose: () => void;
  onClosed: () => void;
}

const PNL_MIN = -100;
const PNL_MAX = 1000;
const NOTE_MAX = 1000;

/**
 * Modal đóng lệnh: 3 preset (Hit TP / Hit SL / Đóng sớm) + nhập P&L thực + ghi chú.
 * Live preview pnl_amount, vốn sau lệnh, status (WIN/LOSS/BREAKEVEN).
 *
 * Quy ước UX: không có toast dramatic ("🎉 You won!") — đây là journal, không phải game.
 */
export function CloseTradeDialog({
  trade,
  currencyConfig,
  onClose,
  onClosed,
}: CloseTradeDialogProps) {
  const [pnlInput, setPnlInput] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Fetch currentCapital riêng — KHÔNG dùng capital_at_entry vì giữa lúc vào lệnh
  // và lúc đóng, user có thể đã có nhiều lệnh khác đóng → currentCapital ≠ capital_at_entry.
  const [currentCapital, setCurrentCapital] = useState<number | null>(null);

  // Esc → đóng
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose, submitting]);

  useEffect(() => {
    let cancelled = false;
    void getCurrentCapital()
      .then((cap) => {
        if (!cancelled) setCurrentCapital(cap);
      })
      .catch(() => {
        // Fallback: vẫn cho user đóng lệnh — preview "Vốn sau lệnh" sẽ ẩn cho an toàn.
        if (!cancelled) setCurrentCapital(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const parsed = Number.parseFloat(pnlInput);
  const isValid =
    Number.isFinite(parsed) && parsed >= PNL_MIN && parsed <= PNL_MAX;
  const pnlPct = isValid ? parsed : null;

  const sym = currencyConfig.symbol;
  // pnl_amount LUÔN tính trên capital_at_entry vì SL/TP và risk được set lúc vào lệnh —
  // pnl% là % so với vốn lúc đó, không phải so với vốn hiện tại.
  const pnlAmount = pnlPct === null ? null : profitAmount(trade.capital_at_entry, pnlPct);
  // Vốn sau lệnh THỰC TẾ = vốn hiện tại + pnl_amount (do các lệnh đóng khác trong khoảng giữa).
  const capitalAfter =
    pnlAmount === null || currentCapital === null ? null : currentCapital + pnlAmount;
  const resultLabel =
    pnlPct === null ? null : pnlPct > 0 ? 'WIN' : pnlPct < 0 ? 'LOSS' : 'BREAKEVEN';
  const capitalDrifted =
    currentCapital !== null && currentCapital !== trade.capital_at_entry;

  const handlePreset = (preset: 'TP' | 'SL' | 'EARLY') => {
    if (preset === 'TP' && trade.tp_pct !== null) {
      setPnlInput(String(trade.tp_pct));
    } else if (preset === 'SL' && trade.sl_pct !== null) {
      setPnlInput(String(-trade.sl_pct));
    } else if (preset === 'EARLY') {
      setPnlInput('');
    }
  };

  const handleConfirm = () => {
    if (pnlPct === null || submitting) return;
    setSubmitting(true);
    setError(null);
    void (async () => {
      try {
        await tradeRepo.close(trade.id, pnlPct, note.trim() || undefined);
        onClosed();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Không đóng được lệnh');
        setSubmitting(false);
      }
    })();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="close-trade-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
    >
      <div className="flex max-h-[92vh] w-full max-w-[480px] flex-col overflow-hidden rounded-t-lg bg-surface sm:rounded-lg">
        <header className="flex items-center justify-between border-b border-border px-5 py-3">
          <h2 id="close-trade-title" className="text-body font-medium text-ink">
            Đóng lệnh #{trade.id}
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
          {trade.sl_pct !== null && trade.tp_pct !== null && (
            <div className="grid grid-cols-3 gap-2">
              <PresetButton onClick={() => handlePreset('TP')} disabled={submitting}>
                Hit TP
              </PresetButton>
              <PresetButton onClick={() => handlePreset('SL')} disabled={submitting}>
                Hit SL
              </PresetButton>
              <PresetButton onClick={() => handlePreset('EARLY')} disabled={submitting}>
                Đóng sớm
              </PresetButton>
            </div>
          )}

          <div>
            <label htmlFor="pnl-pct" className="mb-1 block text-label font-medium text-ink">
              P&amp;L thực tế (%)
            </label>
            <input
              id="pnl-pct"
              type="number"
              step="0.1"
              min={PNL_MIN}
              max={PNL_MAX}
              value={pnlInput}
              onChange={(e) => setPnlInput(e.target.value)}
              disabled={submitting}
              placeholder="Ví dụ: 2.5 hoặc -1.2"
              className="h-11 w-full rounded-md border border-border bg-surface px-3 font-mono text-body text-ink focus-visible:border-info focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:opacity-40"
            />
            <p className="mt-1 text-[11px] text-ink-tertiary">
              Dương = lãi, âm = lỗ, 0 = hoà vốn
            </p>
          </div>

          <div className="space-y-2 rounded-md bg-surface-secondary p-3">
            <PreviewRow
              label="Số tiền P&L"
              value={pnlAmount === null ? '—' : formatSignedAmount(pnlAmount, sym, currencyConfig)}
              valueClass={
                pnlAmount === null
                  ? 'text-ink-tertiary'
                  : pnlAmount > 0
                    ? 'font-mono font-medium text-bullish'
                    : pnlAmount < 0
                      ? 'font-mono font-medium text-bearish'
                      : 'font-mono font-medium text-ink-secondary'
              }
            />
            <PreviewRow
              label="Vốn sau lệnh"
              value={
                capitalAfter === null
                  ? '—'
                  : `${sym}${formatAmount(capitalAfter, currencyConfig)}`
              }
              valueClass={
                capitalAfter === null
                  ? 'text-ink-tertiary'
                  : 'font-mono font-medium text-ink'
              }
            />
            <PreviewRow
              label="Kết quả"
              value={resultLabel ?? '—'}
              valueClass={
                resultLabel === 'WIN'
                  ? 'font-medium text-bullish'
                  : resultLabel === 'LOSS'
                    ? 'font-medium text-bearish'
                    : resultLabel === 'BREAKEVEN'
                      ? 'font-medium text-ink-secondary'
                      : 'text-ink-tertiary'
              }
            />
            {capitalDrifted && currentCapital !== null && (
              <p className="border-t border-border pt-2 text-[11px] leading-relaxed text-ink-tertiary">
                Vốn lúc vào lệnh: {sym}
                {formatAmount(trade.capital_at_entry, currencyConfig)} · Vốn hiện tại:{' '}
                {sym}
                {formatAmount(currentCapital, currencyConfig)} (do các lệnh khác)
              </p>
            )}
          </div>

          <div>
            <label htmlFor="close-note" className="mb-1 block text-label font-medium text-ink">
              Ghi chú khi đóng (tùy chọn)
            </label>
            <textarea
              id="close-note"
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, NOTE_MAX))}
              disabled={submitting}
              placeholder="Ví dụ: hit TP đúng kỳ vọng, hoặc giá đảo chiều mạnh..."
              rows={3}
              className="w-full resize-y rounded-md border border-border bg-surface px-3 py-2 text-[13px] text-ink focus-visible:border-info focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:opacity-40"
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
            onClick={handleConfirm}
            disabled={pnlPct === null || submitting}
            className="h-11 rounded-md bg-bullish text-body font-medium text-surface transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitting ? 'Đang đóng…' : 'Xác nhận đóng lệnh'}
          </button>
        </footer>
      </div>
    </div>
  );
}

function PresetButton({
  children,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="h-10 rounded-md border border-border bg-surface text-label font-medium text-ink hover:border-border-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:opacity-40"
    >
      {children}
    </button>
  );
}

/** Format số tiền có dấu: dương → "+$10.00", âm → "-$10.00" (không phải "$-10.00"). */
function formatSignedAmount(amount: number, sym: string, config: CurrencyConfig): string {
  if (amount > 0) return `+${sym}${formatAmount(amount, config)}`;
  if (amount < 0) return `-${sym}${formatAmount(Math.abs(amount), config)}`;
  return `${sym}${formatAmount(0, config)}`;
}

function PreviewRow({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2 text-[13px]">
      <span className="text-ink-secondary">{label}</span>
      <span className={valueClass}>{value}</span>
    </div>
  );
}
