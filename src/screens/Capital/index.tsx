import { ArrowDownLeft, ArrowLeft, ArrowUpRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { TransactionType } from '@/types/db';
import { CapitalBanner } from './components/CapitalBanner';
import { TransactionDialog } from './components/TransactionDialog';
import { TransactionList } from './components/TransactionList';
import { useCapitalData } from './hooks/useCapitalData';

interface LocationState {
  action?: TransactionType;
}

/**
 * Màn hình Quản lý vốn — banner vốn hiện tại + 2 quick action + history.
 *
 * Khi navigate tới với `location.state.action`, auto-mở dialog với mode tương ứng
 * (vd: từ Home banner click "Nạp" → mở dialog deposit ngay).
 */
export function Capital() {
  const navigate = useNavigate();
  const location = useLocation();
  const { data, isLoading, error, addTransaction } = useCapitalData();

  const [dialogMode, setDialogMode] = useState<TransactionType | null>(null);

  // Auto-open dialog từ location state (chỉ chạy 1 lần khi mount)
  useEffect(() => {
    const state = location.state as LocationState | null;
    if (state?.action) {
      setDialogMode(state.action);
      // Clear state để refresh không re-mở dialog
      navigate(location.pathname, { replace: true, state: null });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="flex items-center gap-2 border-b border-border px-3 py-3">
        <button
          type="button"
          aria-label="Quay lại"
          onClick={() => navigate(-1)}
          className="rounded-md p-2 text-ink-secondary transition-colors hover:bg-surface-secondary hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
        >
          <ArrowLeft size={20} aria-hidden />
        </button>
        <h1 className="text-body font-medium text-ink">Quản lý vốn</h1>
      </header>

      <main className="flex-1 space-y-4 px-5 py-4">
        {error && !data && <ErrorState message={error} />}
        {isLoading && !data && <LoadingState />}
        {data && (
          <>
            <CapitalBanner
              currentCapital={data.currentCapital}
              netDeposits={data.netDeposits}
              totalPnl={data.totalPnl}
              currencyConfig={data.currencyConfig}
            />

            <div className="grid grid-cols-2 gap-2">
              <ActionButton
                onClick={() => setDialogMode('deposit')}
                variant="bullish"
                icon={<ArrowDownLeft size={18} aria-hidden />}
              >
                Nạp vốn
              </ActionButton>
              <ActionButton
                onClick={() => setDialogMode('withdraw')}
                variant="bearish"
                icon={<ArrowUpRight size={18} aria-hidden />}
                disabled={data.currentCapital <= 0}
              >
                Rút vốn
              </ActionButton>
            </div>

            <section>
              <h2 className="mb-2 text-[13px] font-medium text-ink-secondary">
                Lịch sử nạp/rút
              </h2>
              <TransactionList
                transactions={data.transactions}
                currencyConfig={data.currencyConfig}
              />
            </section>
          </>
        )}
      </main>

      {dialogMode !== null && data && (
        <TransactionDialog
          initialType={dialogMode}
          currentCapital={data.currentCapital}
          currencyConfig={data.currencyConfig}
          onClose={() => setDialogMode(null)}
          onSubmit={addTransaction}
        />
      )}
    </div>
  );
}

function ActionButton({
  onClick,
  variant,
  icon,
  children,
  disabled,
}: {
  onClick: () => void;
  variant: 'bullish' | 'bearish';
  icon: React.ReactNode;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  const colorClass = variant === 'bullish' ? 'bg-bullish' : 'bg-bearish';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex h-11 items-center justify-center gap-2 rounded-md ${colorClass} text-body font-medium text-surface transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:cursor-not-allowed disabled:opacity-40`}
    >
      {icon}
      {children}
    </button>
  );
}

function LoadingState() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <div
        className="h-7 w-7 animate-spin rounded-pill border-2 border-border border-t-ink"
        aria-hidden
      />
      <p className="text-label text-ink-secondary">Đang tải vốn…</p>
    </div>
  );
}

function ErrorState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <p className="text-[13px] text-bearish">{message}</p>
    </div>
  );
}
