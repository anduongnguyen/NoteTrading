import { Settings } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { CapitalBanner } from './components/CapitalBanner';
import { NewTradeButton } from './components/NewTradeButton';
import { QuickStats } from './components/QuickStats';
import { RecentTrades } from './components/RecentTrades';
import { useHomeData } from './hooks/useHomeData';

/** Màn hình Trang chủ — tổng quan vốn, thống kê nhanh, lệnh gần đây. */
export function Home() {
  const navigate = useNavigate();
  const { data, isLoading, error, refetch } = useHomeData();

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="flex items-center justify-between px-5 py-3">
        <p className="text-[13px] font-medium text-ink-secondary">Trang chủ</p>
        <button
          type="button"
          aria-label="Cài đặt"
          onClick={() => navigate('/settings')}
          className="rounded-md p-1 text-ink-secondary transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
        >
          <Settings size={20} aria-hidden />
        </button>
      </header>

      <main className="flex-1 space-y-4 px-5 pb-6">
        {isLoading && !data && <LoadingState />}
        {error && !data && <ErrorState message={error} onRetry={refetch} />}
        {data && (
          <>
            <CapitalBanner
              currentCapital={data.currentCapital}
              pnlPct={data.pnlPct}
              firstDeposit={data.firstDeposit}
              currencyConfig={data.currencyConfig}
              onDeposit={() => navigate('/capital', { state: { action: 'deposit' } })}
              onWithdraw={() => navigate('/capital', { state: { action: 'withdraw' } })}
            />
            <QuickStats
              winRate={data.winRate}
              wins={data.wins}
              decided={data.decided}
              totalTrades={data.totalTrades}
              openTrades={data.openTrades}
              onOpenStats={() => navigate('/stats')}
            />
            <NewTradeButton onClick={() => navigate('/trade/new/step1')} />
            <RecentTrades
              trades={data.recentTrades}
              totalCount={data.totalTrades}
              onViewAll={() => navigate('/history')}
              onTradeClick={(id) => navigate(`/trade/${id}`)}
            />
          </>
        )}
      </main>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <div
        className="h-7 w-7 animate-spin rounded-pill border-2 border-border border-t-ink"
        aria-hidden
      />
      <p className="text-label text-ink-secondary">Đang tải dữ liệu…</p>
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <p className="text-[13px] text-bearish">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-md border border-border px-4 py-2 text-label font-medium text-ink hover:border-border-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
      >
        Thử lại
      </button>
    </div>
  );
}
