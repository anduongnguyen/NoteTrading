interface MetricCardProps {
  label: string;
  value: string;
  subText?: string;
}

/** Card thống kê tái sử dụng — label trên, số to ở giữa, sub-text bên dưới. */
export function MetricCard({ label, value, subText }: MetricCardProps) {
  return (
    <div className="rounded-md bg-surface-secondary p-3">
      <p className="text-label text-ink-secondary">{label}</p>
      <p className="mt-1 font-mono text-[20px] font-medium leading-tight text-ink">{value}</p>
      {subText && <p className="mt-0.5 text-label text-ink-tertiary">{subText}</p>}
    </div>
  );
}
