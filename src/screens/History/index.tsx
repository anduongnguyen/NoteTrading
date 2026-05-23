import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { FilterBar } from './components/FilterBar';
import { TradeListItem } from './components/TradeListItem';
import { useHistoryData } from './hooks/useHistoryData';

/**
 * Màn hình Lịch sử lệnh — list đầy đủ với bộ lọc.
 *
 * Filter sống ở `useHistoryData` (debounce symbol 300ms, refetch DB mỗi khi filter đổi).
 * Click 1 item → navigate `/trade/:id`. Back → about previous route.
 */
export function History() {
  const navigate = useNavigate();
  const { data, isLoading, error, filter, setFilter, resetFilter } = useHistoryData();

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
        <h1 className="flex-1 text-body font-medium text-ink">Lịch sử lệnh</h1>
        {data && (
          <span className="text-label text-ink-tertiary">{data.totalCount} lệnh</span>
        )}
      </header>

      <FilterBar
        value={filter}
        onChange={setFilter}
        onReset={resetFilter}
        hasActiveFilter={data?.hasActiveFilter ?? false}
      />

      <main className="flex-1 px-5 py-3">
        {error && !data && <ErrorState message={error} />}
        {isLoading && !data && <LoadingState />}
        {data && data.trades.length === 0 && (
          <EmptyState
            hasFilter={data.hasActiveFilter}
            onResetFilter={resetFilter}
            onNewTrade={() => navigate('/trade/new/step1')}
          />
        )}
        {data && data.trades.length > 0 && (
          <ul className="space-y-2">
            {data.trades.map((t) => (
              <li key={t.id}>
                <TradeListItem
                  trade={t}
                  currencyConfig={data.currencyConfig}
                  onClick={() => navigate(`/trade/${t.id}`)}
                />
              </li>
            ))}
          </ul>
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
      <p className="text-label text-ink-secondary">Đang tải lệnh…</p>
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
  hasFilter,
  onResetFilter,
  onNewTrade,
}: {
  hasFilter: boolean;
  onResetFilter: () => void;
  onNewTrade: () => void;
}) {
  if (hasFilter) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
        <p className="text-body text-ink-secondary">
          Không có lệnh nào khớp với bộ lọc hiện tại
        </p>
        <button
          type="button"
          onClick={onResetFilter}
          className="rounded-md border border-border px-4 py-2 text-label font-medium text-ink hover:border-border-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
        >
          Xoá bộ lọc
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <p className="text-body text-ink-secondary">Chưa có lệnh nào.</p>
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
