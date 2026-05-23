import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { formatAmount, formatDateTime, type CurrencyConfig } from '@/lib/calc/format';
import type { CapitalTransaction } from '@/types/db';

interface TransactionListProps {
  transactions: CapitalTransaction[];
  currencyConfig: CurrencyConfig;
}

/** Danh sách giao dịch nạp/rút — mới nhất trước, mỗi row có icon + số tiền + note. */
export function TransactionList({ transactions, currencyConfig }: TransactionListProps) {
  if (transactions.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border px-4 py-6 text-center">
        <p className="text-[13px] text-ink-secondary">Chưa có giao dịch vốn nào.</p>
      </div>
    );
  }

  return (
    <ul className="space-y-2">
      {transactions.map((tx) => (
        <li key={tx.id}>
          <Row tx={tx} currencyConfig={currencyConfig} />
        </li>
      ))}
    </ul>
  );
}

function Row({
  tx,
  currencyConfig,
}: {
  tx: CapitalTransaction;
  currencyConfig: CurrencyConfig;
}) {
  const isDeposit = tx.type === 'deposit';
  const sym = currencyConfig.symbol;
  const amountText = `${isDeposit ? '+' : '-'}${sym}${formatAmount(tx.amount, currencyConfig)}`;
  const colorClass = isDeposit ? 'text-bullish' : 'text-bearish';
  const bgClass = isDeposit ? 'bg-bullish-bg' : 'bg-bearish-bg';

  return (
    <div className="flex items-center gap-3 rounded-md border border-border bg-surface p-3">
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-pill ${bgClass}`}
      >
        {isDeposit ? (
          <ArrowDownLeft size={16} className={colorClass} aria-hidden />
        ) : (
          <ArrowUpRight size={16} className={colorClass} aria-hidden />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-ink">
          {isDeposit ? 'Nạp vốn' : 'Rút vốn'}
        </p>
        <p className="truncate text-[11px] text-ink-tertiary">
          {tx.note ? `${tx.note} · ` : ''}
          {formatDateTime(tx.occurred_at)}
        </p>
      </div>
      <p className={`shrink-0 font-mono text-[13px] font-medium ${colorClass}`}>
        {amountText}
      </p>
    </div>
  );
}
