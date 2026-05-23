import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { WinRateByStyle, WinRateBySymbol } from './components/BreakdownBars';
import { EquityCurveChart } from './components/EquityCurveChart';
import { OverviewCards } from './components/OverviewCards';
import { PeriodTabs } from './components/PeriodTabs';
import { useStatsData } from './hooks/useStatsData';

/**
 * Màn hình Thống kê — overview + equity curve + win rate breakdown.
 *
 * Period filter (7d / 30d / Tất cả) áp dụng cho trades và range equity curve.
 * Refetch trades/transactions khi window focus.
 */
export function Stats() {
  const navigate = useNavigate();
  const { data, isLoading, error, period, setPeriod } = useStatsData();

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
        <h1 className="flex-1 text-body font-medium text-ink">Thống kê</h1>
      </header>

      <main className="flex-1 space-y-4 px-5 py-4">
        <PeriodTabs value={period} onChange={setPeriod} />

        {error && !data && <ErrorState message={error} />}
        {isLoading && !data && <LoadingState />}
        {data && data.trades.length === 0 && (
          <EmptyState
            period={period}
            onNewTrade={() => navigate('/trade/new/step1')}
            onChangePeriod={() => setPeriod('all')}
          />
        )}
        {data && data.trades.length > 0 && (
          <>
            <OverviewCards stats={data.overall} currencyConfig={data.currencyConfig} />
            <EquityCurveChart points={data.equity} currencyConfig={data.currencyConfig} />
            <WinRateByStyle data={data.byStyle} currencyConfig={data.currencyConfig} />
            <WinRateBySymbol data={data.bySymbol} currencyConfig={data.currencyConfig} />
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
      <p className="text-label text-ink-secondary">Đang tính thống kê…</p>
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

function EmptyState({
  period,
  onNewTrade,
  onChangePeriod,
}: {
  period: 'all' | '7d' | '30d';
  onNewTrade: () => void;
  onChangePeriod: () => void;
}) {
  if (period === 'all') {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
        <p className="text-body text-ink-secondary">Chưa có lệnh nào để thống kê.</p>
        <button
          type="button"
          onClick={onNewTrade}
          className="rounded-md bg-ink px-4 py-2 text-label font-medium text-surface transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
        >
          Vào lệnh mới
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <p className="text-body text-ink-secondary">
        Chưa có lệnh trong khoảng {period === '7d' ? '7 ngày' : '30 ngày'} gần nhất.
      </p>
      <button
        type="button"
        onClick={onChangePeriod}
        className="rounded-md border border-border px-4 py-2 text-label font-medium text-ink hover:border-border-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
      >
        Xem tất cả
      </button>
    </div>
  );
}
