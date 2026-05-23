import { ArrowLeft } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CURRENCY_CONFIG, formatDateTimeLong, type CurrencyConfig } from '@/lib/calc/format';
import * as tradeRepo from '@/lib/db/repositories/tradeRepo';
import { getSettings } from '@/lib/db/repositories/settingsRepo';
import type { Trade } from '@/types/db';
import { ChartViewer } from './components/ChartViewer';
import { CloseTradeDialog } from './components/CloseTradeDialog';
import { PnLResultCard } from './components/PnLResultCard';
import { RiskRewardCard } from './components/RiskRewardCard';
import { TradeContext } from './components/TradeContext';
import { TradeHeader } from './components/TradeHeader';
import { TradeReason } from './components/TradeReason';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'ready'; trade: Trade; currencyConfig: CurrencyConfig }
  | { kind: 'not-found' }
  | { kind: 'error'; message: string };

/**
 * Màn hình chi tiết 1 lệnh — route /trade/:id.
 *
 * Fetch trade + settings song song khi mount; rerun mỗi khi id đổi hoặc sau khi
 * close-dialog báo thành công. Footer thay đổi theo status:
 *   - OPEN → nút "Đóng lệnh"
 *   - WIN/LOSS/BREAKEVEN → ghi thời điểm đóng
 *   - CANCELED → message "Lệnh đã skip"
 */
export function TradeDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const tradeId = id ? Number.parseInt(id, 10) : NaN;

  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [closeOpen, setCloseOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!Number.isFinite(tradeId)) {
      setState({ kind: 'not-found' });
      return;
    }
    try {
      const [trade, settings] = await Promise.all([
        tradeRepo.getById(tradeId),
        getSettings(),
      ]);
      if (!trade) {
        setState({ kind: 'not-found' });
        return;
      }
      setState({
        kind: 'ready',
        trade,
        currencyConfig: CURRENCY_CONFIG[settings.currency],
      });
    } catch (err) {
      setState({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Không tải được lệnh',
      });
    }
  }, [tradeId]);

  useEffect(() => {
    setState({ kind: 'loading' });
    void load();
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const handleClosed = () => {
    setCloseOpen(false);
    setToast('Đã đóng lệnh');
    void load();
  };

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
        <h1 className="text-body font-medium text-ink">Chi tiết lệnh</h1>
      </header>

      <main className="flex-1 px-5 py-4">
        {state.kind === 'loading' && <LoadingState />}
        {state.kind === 'not-found' && <NotFoundState onBack={() => navigate('/home')} />}
        {state.kind === 'error' && <ErrorState message={state.message} onRetry={load} />}
        {state.kind === 'ready' && (
          <div className="space-y-4">
            <TradeHeader trade={state.trade} />
            <TradeContext trade={state.trade} />
            {state.trade.chart_images.length > 0 && (
              <ChartViewer paths={state.trade.chart_images} />
            )}
            <TradeReason reason={state.trade.reason} />
            <RiskRewardCard trade={state.trade} currencyConfig={state.currencyConfig} />
            <PnLResultCard trade={state.trade} currencyConfig={state.currencyConfig} />
          </div>
        )}
      </main>

      {state.kind === 'ready' && (
        <footer className="border-t border-border bg-surface px-5 py-4">
          <ActionArea trade={state.trade} onOpenClose={() => setCloseOpen(true)} />
        </footer>
      )}

      {state.kind === 'ready' && closeOpen && (
        <CloseTradeDialog
          trade={state.trade}
          currencyConfig={state.currencyConfig}
          onClose={() => setCloseOpen(false)}
          onClosed={handleClosed}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-md bg-ink px-4 py-2 text-body text-surface shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

function ActionArea({
  trade,
  onOpenClose,
}: {
  trade: Trade;
  onOpenClose: () => void;
}) {
  if (trade.status === 'OPEN') {
    return (
      <button
        type="button"
        onClick={onOpenClose}
        className="h-12 w-full rounded-md bg-bullish text-body font-medium text-surface transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
      >
        Đóng lệnh
      </button>
    );
  }
  if (trade.status === 'CANCELED') {
    return (
      <p className="text-center text-[13px] text-ink-secondary">
        Lệnh đã skip, không đóng được
      </p>
    );
  }
  if (trade.closed_at !== null) {
    return (
      <p className="text-center text-[13px] text-ink-secondary">
        Đã đóng {formatDateTimeLong(trade.closed_at)}
      </p>
    );
  }
  return null;
}

function LoadingState() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <div
        className="h-7 w-7 animate-spin rounded-pill border-2 border-border border-t-ink"
        aria-hidden
      />
      <p className="text-label text-ink-secondary">Đang tải lệnh…</p>
    </div>
  );
}

function NotFoundState({ onBack }: { onBack: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <p className="text-body text-ink-secondary">Không tìm thấy lệnh này</p>
      <button
        type="button"
        onClick={onBack}
        className="rounded-md border border-border px-4 py-2 text-label font-medium text-ink hover:border-border-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
      >
        Về trang chủ
      </button>
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <p className="text-[13px] text-bearish">{message}</p>
      <button
        type="button"
        onClick={() => void onRetry()}
        className="rounded-md border border-border px-4 py-2 text-label font-medium text-ink hover:border-border-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
      >
        Thử lại
      </button>
    </div>
  );
}
