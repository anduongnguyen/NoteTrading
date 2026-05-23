import { useCallback, useEffect, useMemo, useState } from 'react';
import { CURRENCY_CONFIG, type CurrencyConfig } from '@/lib/calc/format';
import { getAllTransactions } from '@/lib/db/repositories/capitalRepo';
import { getSettings } from '@/lib/db/repositories/settingsRepo';
import { getAll } from '@/lib/db/repositories/tradeRepo';
import {
  equityCurve,
  filterByPeriod,
  groupByStyle,
  groupBySymbol,
  overallStats,
  type EquityPoint,
  type OverallStats,
  type StyleStats,
  type SymbolStats,
} from '@/lib/stats/calc';
import type { CapitalTransaction, Trade } from '@/types/db';

export type StatsPeriod = '7d' | '30d' | 'all';

export interface StatsData {
  period: StatsPeriod;
  /** Trades sau khi lọc theo period. */
  trades: Trade[];
  overall: OverallStats;
  byStyle: StyleStats[];
  bySymbol: SymbolStats[];
  equity: EquityPoint[];
  currencyConfig: CurrencyConfig;
}

export interface UseStatsDataResult {
  data: StatsData | null;
  isLoading: boolean;
  error: string | null;
  period: StatsPeriod;
  setPeriod: (p: StatsPeriod) => void;
  refetch: () => void;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function periodWindow(period: StatsPeriod): { from?: number; to?: number } {
  if (period === 'all') return {};
  const days = period === '7d' ? 7 : 30;
  return { from: Date.now() - days * MS_PER_DAY };
}

/**
 * Fetch toàn bộ trades + transactions một lần, compute stats client-side với period filter.
 *
 * Period filter chỉ ảnh hưởng `trades` (closed_at / created_at trong window) và
 * range của equity curve hiển thị; transactions vẫn dùng toàn bộ để tính cumulative
 * capital từ thời điểm đầu tiên (giữ chính xác absolute value trên curve).
 */
export function useStatsData(): UseStatsDataResult {
  const [allTrades, setAllTrades] = useState<Trade[]>([]);
  const [allTransactions, setAllTransactions] = useState<CapitalTransaction[]>([]);
  const [currencyConfig, setCurrencyConfig] = useState<CurrencyConfig | null>(null);
  const [period, setPeriod] = useState<StatsPeriod>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fetchId, setFetchId] = useState(0);

  const refetch = useCallback(() => setFetchId((x) => x + 1), []);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    void (async () => {
      try {
        const [trades, txs, settings] = await Promise.all([
          getAll(),
          getAllTransactions(),
          getSettings(),
        ]);
        if (cancelled) return;
        setAllTrades(trades);
        setAllTransactions(txs);
        setCurrencyConfig(CURRENCY_CONFIG[settings.currency]);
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
  }, [fetchId]);

  useEffect(() => {
    const handler = () => refetch();
    window.addEventListener('focus', handler);
    return () => window.removeEventListener('focus', handler);
  }, [refetch]);

  const data = useMemo<StatsData | null>(() => {
    if (!currencyConfig) return null;
    const { from, to } = periodWindow(period);
    const trades = filterByPeriod(allTrades, from, to);
    return {
      period,
      trades,
      overall: overallStats(trades),
      byStyle: groupByStyle(trades),
      bySymbol: groupBySymbol(trades),
      equity: equityCurve(allTransactions, allTrades, from, to),
      currencyConfig,
    };
  }, [allTrades, allTransactions, currencyConfig, period]);

  return { data, isLoading, error, period, setPeriod, refetch };
}
