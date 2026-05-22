import { useCallback, useEffect, useState } from 'react';
import { CURRENCY_CONFIG, type CurrencyConfig } from '@/lib/calc/format';
import { getAllTransactions, getCurrentCapital } from '@/lib/db/repositories/capitalRepo';
import { getSettings } from '@/lib/db/repositories/settingsRepo';
import { getAll, getStats } from '@/lib/db/repositories/tradeRepo';
import type { Currency, Trade } from '@/types/db';

export interface HomeData {
  currency: Currency;
  currencyConfig: CurrencyConfig;
  currentCapital: number;
  netDeposits: number;
  /** % lãi/lỗ so với vốn nạp ròng — null khi chưa có lệnh đóng hoặc netDeposits = 0. */
  pnlPct: number | null;
  /** Giao dịch nạp đầu tiên — null nếu chưa onboarding. */
  firstDeposit: { amount: number; date: number } | null;
  /** Tỷ lệ thắng — null khi chưa có lệnh decided (WIN + LOSS). */
  winRate: number | null;
  totalTrades: number;
  openTrades: number;
  wins: number;
  decided: number;
  recentTrades: Trade[];
}

export interface UseHomeDataResult {
  data: HomeData | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => void;
}

/**
 * Fetch song song toàn bộ data cho Trang chủ:
 *   currentCapital, transactions, trade stats, recent trades, settings.
 *
 * Tự refetch khi window focus — webview focus tương đương Tauri window focus.
 */
export function useHomeData(): UseHomeDataResult {
  const [data, setData] = useState<HomeData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fetchId, setFetchId] = useState(0);

  const refetch = useCallback(() => setFetchId((x) => x + 1), []);

  useEffect(() => {
    let cancelled = false;
    setError(null);

    void (async () => {
      try {
        const [currentCapital, transactions, stats, recentTrades, settings] = await Promise.all([
          getCurrentCapital(),
          getAllTransactions(),
          getStats(),
          getAll({ limit: 3 }),
          getSettings(),
        ]);
        if (cancelled) return;

        const netDeposits = transactions.reduce(
          (sum, t) => sum + (t.type === 'deposit' ? t.amount : -t.amount),
          0,
        );
        const deposits = transactions
          .filter((t) => t.type === 'deposit')
          .sort((a, b) => a.occurred_at - b.occurred_at);
        const firstDeposit = deposits[0]
          ? { amount: deposits[0].amount, date: deposits[0].occurred_at }
          : null;

        const closed = stats.total - stats.open;
        const pnlPct =
          closed > 0 && netDeposits > 0
            ? ((currentCapital - netDeposits) / netDeposits) * 100
            : null;

        const winRate = stats.decided > 0 ? (stats.wins / stats.decided) * 100 : null;

        setData({
          currency: settings.currency,
          currencyConfig: CURRENCY_CONFIG[settings.currency],
          currentCapital,
          netDeposits,
          pnlPct,
          firstDeposit,
          winRate,
          totalTrades: stats.total,
          openTrades: stats.open,
          wins: stats.wins,
          decided: stats.decided,
          recentTrades,
        });
        setIsLoading(false);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
          setIsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [fetchId]);

  // Refetch khi window focus — Webview focus = Tauri window focus.
  useEffect(() => {
    const handler = () => refetch();
    window.addEventListener('focus', handler);
    return () => window.removeEventListener('focus', handler);
  }, [refetch]);

  return { data, isLoading, error, refetch };
}
