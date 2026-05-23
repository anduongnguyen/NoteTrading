import { useCallback, useEffect, useState } from 'react';
import { CURRENCY_CONFIG, type CurrencyConfig } from '@/lib/calc/format';
import {
  addTransaction as addTx,
  getAllTransactions,
  getCurrentCapital,
} from '@/lib/db/repositories/capitalRepo';
import { getSettings } from '@/lib/db/repositories/settingsRepo';
import type { CapitalTransaction, TransactionType } from '@/types/db';

export interface CapitalData {
  currentCapital: number;
  netDeposits: number;
  totalPnl: number;
  transactions: CapitalTransaction[];
  currencyConfig: CurrencyConfig;
}

export interface UseCapitalDataResult {
  data: CapitalData | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => void;
  addTransaction: (type: TransactionType, amount: number, note?: string) => Promise<void>;
}

/**
 * Fetch song song vốn hiện tại + transactions + settings.
 * Refetch on window focus (đồng nhất với Home/History).
 */
export function useCapitalData(): UseCapitalDataResult {
  const [data, setData] = useState<CapitalData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fetchId, setFetchId] = useState(0);

  const refetch = useCallback(() => setFetchId((x) => x + 1), []);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    void (async () => {
      try {
        const [currentCapital, transactions, settings] = await Promise.all([
          getCurrentCapital(),
          getAllTransactions(),
          getSettings(),
        ]);
        if (cancelled) return;
        const netDeposits = transactions.reduce(
          (sum, t) => sum + (t.type === 'deposit' ? t.amount : -t.amount),
          0,
        );
        const totalPnl = currentCapital - netDeposits;
        setData({
          currentCapital,
          netDeposits,
          totalPnl,
          transactions,
          currencyConfig: CURRENCY_CONFIG[settings.currency],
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
  }, [fetchId]);

  useEffect(() => {
    const handler = () => refetch();
    window.addEventListener('focus', handler);
    return () => window.removeEventListener('focus', handler);
  }, [refetch]);

  const addTransaction = useCallback(
    async (type: TransactionType, amount: number, note?: string) => {
      await addTx(type, amount, note);
      refetch();
    },
    [refetch],
  );

  return { data, isLoading, error, refetch, addTransaction };
}
