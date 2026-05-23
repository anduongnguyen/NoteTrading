import { MetricCard } from './MetricCard';

interface QuickStatsProps {
  winRate: number | null;
  wins: number;
  decided: number;
  totalTrades: number;
  openTrades: number;
  onOpenStats: () => void;
}

/** Grid 2 cột chứa MetricCard cho Win rate và Tổng lệnh. Bấm vào → /stats. */
export function QuickStats({
  winRate,
  wins,
  decided,
  totalTrades,
  openTrades,
  onOpenStats,
}: QuickStatsProps) {
  const winRateValue = winRate === null ? '—' : `${winRate.toFixed(0)}%`;
  const winRateSub = decided === 0 ? 'Chưa có lệnh đóng' : `${wins}/${decided} lệnh`;

  return (
    <button
      type="button"
      onClick={onOpenStats}
      aria-label="Mở thống kê chi tiết"
      className="grid w-full grid-cols-2 gap-3 rounded-md text-left transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
    >
      <MetricCard label="Tỷ lệ thắng" value={winRateValue} subText={winRateSub} />
      <MetricCard
        label="Tổng lệnh"
        value={String(totalTrades)}
        subText={`${openTrades} đang mở`}
      />
    </button>
  );
}
