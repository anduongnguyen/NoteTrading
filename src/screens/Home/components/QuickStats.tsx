import { MetricCard } from './MetricCard';

interface QuickStatsProps {
  winRate: number | null;
  wins: number;
  decided: number;
  totalTrades: number;
  openTrades: number;
}

/** Grid 2 cột chứa MetricCard cho Win rate và Tổng lệnh. */
export function QuickStats({
  winRate,
  wins,
  decided,
  totalTrades,
  openTrades,
}: QuickStatsProps) {
  // Empty-state special: khi chưa có lệnh decided, hiện "—" thay vì "0%".
  const winRateValue = winRate === null ? '—' : `${winRate.toFixed(0)}%`;
  const winRateSub = decided === 0 ? 'Chưa có lệnh đóng' : `${wins}/${decided} lệnh`;

  return (
    <div className="grid grid-cols-2 gap-3">
      <MetricCard label="Tỷ lệ thắng" value={winRateValue} subText={winRateSub} />
      <MetricCard
        label="Tổng lệnh"
        value={String(totalTrades)}
        subText={`${openTrades} đang mở`}
      />
    </div>
  );
}
