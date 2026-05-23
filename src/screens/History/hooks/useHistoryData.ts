import { useCallback, useEffect, useMemo, useState } from 'react';
import { CURRENCY_CONFIG, type CurrencyConfig } from '@/lib/calc/format';
import { getSettings } from '@/lib/db/repositories/settingsRepo';
import { getAll, type TradeFilter } from '@/lib/db/repositories/tradeRepo';
import type { Trade, TradeStatus, TradingStyle } from '@/types/db';

/**
 * Filter state ở UI — superset của `TradeFilter` của repo.
 * `symbolQuery` debounce trước khi chuyển thành `symbol` cho repo (partial LIKE).
 */
export interface HistoryFilter {
  status: TradeStatus | 'ALL';
  style: TradingStyle | 'ALL';
  symbolQuery: string;
  /** YYYY-MM-DD hoặc rỗng. */
  fromDate: string;
  /** YYYY-MM-DD hoặc rỗng. */
  toDate: string;
}

export const EMPTY_FILTER: HistoryFilter = {
  status: 'ALL',
  style: 'ALL',
  symbolQuery: '',
  fromDate: '',
  toDate: '',
};

export interface HistoryData {
  trades: Trade[];
  totalCount: number;
  currencyConfig: CurrencyConfig;
  /** True khi bất kỳ filter nào khác mặc định — dùng để hiện nút "Xoá bộ lọc". */
  hasActiveFilter: boolean;
}

export interface UseHistoryDataResult {
  data: HistoryData | null;
  isLoading: boolean;
  error: string | null;
  filter: HistoryFilter;
  setFilter: (next: HistoryFilter) => void;
  resetFilter: () => void;
  refetch: () => void;
}

const SYMBOL_DEBOUNCE_MS = 300;

/** Convert UI filter → repo filter. fromDate/toDate ISO string → Unix ms. */
function toRepoFilter(f: HistoryFilter): TradeFilter {
  const out: TradeFilter = {};
  if (f.status !== 'ALL') out.status = f.status;
  if (f.style !== 'ALL') out.style = f.style;
  const trimmedSymbol = f.symbolQuery.trim();
  if (trimmedSymbol !== '') out.symbol = trimmedSymbol.toUpperCase();
  if (f.fromDate) {
    const ts = Date.parse(f.fromDate);
    if (Number.isFinite(ts)) out.fromDate = ts;
  }
  if (f.toDate) {
    // toDate inclusive — set tới cuối ngày
    const ts = Date.parse(f.toDate);
    if (Number.isFinite(ts)) out.toDate = ts + 24 * 60 * 60 * 1000 - 1;
  }
  return out;
}

/**
 * Fetch trades + settings, refetch mỗi khi filter thay đổi.
 * symbolQuery debounce 300ms để không hit DB mỗi keystroke.
 */
export function useHistoryData(): UseHistoryDataResult {
  const [filter, setFilterState] = useState<HistoryFilter>(EMPTY_FILTER);
  const [debouncedSymbol, setDebouncedSymbol] = useState('');
  const [data, setData] = useState<HistoryData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fetchId, setFetchId] = useState(0);

  // Debounce symbol query
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSymbol(filter.symbolQuery), SYMBOL_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [filter.symbolQuery]);

  // Depend on individual primitive fields — không phụ thuộc `filter` object reference,
  // vì khi user gõ symbol thì `filter` thay đổi reference mỗi keystroke nhưng các
  // field khác giữ nguyên → effectiveFilter không nên re-create → tránh refetch sớm
  // trước khi debounce xong.
  const effectiveFilter = useMemo<HistoryFilter>(
    () => ({
      status: filter.status,
      style: filter.style,
      symbolQuery: debouncedSymbol,
      fromDate: filter.fromDate,
      toDate: filter.toDate,
    }),
    [filter.status, filter.style, filter.fromDate, filter.toDate, debouncedSymbol],
  );

  const hasActiveFilter = useMemo(
    () =>
      filter.status !== 'ALL' ||
      filter.style !== 'ALL' ||
      filter.symbolQuery.trim() !== '' ||
      filter.fromDate !== '' ||
      filter.toDate !== '',
    [filter],
  );

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    void (async () => {
      try {
        const repoFilter = toRepoFilter(effectiveFilter);
        const [trades, settings] = await Promise.all([getAll(repoFilter), getSettings()]);
        if (cancelled) return;
        setData({
          trades,
          totalCount: trades.length,
          currencyConfig: CURRENCY_CONFIG[settings.currency],
          hasActiveFilter,
        });
        setIsLoading(false);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
        setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [effectiveFilter, hasActiveFilter, fetchId]);

  // Refetch on window focus (Tauri window focus = webview focus)
  useEffect(() => {
    const handler = () => setFetchId((x) => x + 1);
    window.addEventListener('focus', handler);
    return () => window.removeEventListener('focus', handler);
  }, []);

  const setFilter = useCallback((next: HistoryFilter) => setFilterState(next), []);
  const resetFilter = useCallback(() => setFilterState(EMPTY_FILTER), []);
  const refetch = useCallback(() => setFetchId((x) => x + 1), []);

  return { data, isLoading, error, filter, setFilter, resetFilter, refetch };
}
