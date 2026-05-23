import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatAmount, formatDate, type CurrencyConfig } from '@/lib/calc/format';
import type { EquityPoint } from '@/lib/stats/calc';

interface EquityCurveChartProps {
  points: EquityPoint[];
  currencyConfig: CurrencyConfig;
}

/** Area chart vốn theo thời gian. Empty state nếu < 2 points (cần ≥2 để vẽ). */
export function EquityCurveChart({ points, currencyConfig }: EquityCurveChartProps) {
  const data = points.map((p) => ({ date: p.date, capital: p.capital }));

  return (
    <div className="rounded-md bg-surface-secondary p-3">
      <p className="mb-2 text-label font-medium text-ink-secondary">Đường cong vốn</p>
      {points.length < 2 ? (
        <p className="py-6 text-center text-[13px] text-ink-tertiary">
          Cần ít nhất 2 sự kiện vốn để vẽ đường cong
        </p>
      ) : (
        <div className="h-[180px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
            <defs>
              <linearGradient id="capitalGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#27500A" stopOpacity={0.25} />
                <stop offset="100%" stopColor="#27500A" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(0,0,0,0.06)" strokeDasharray="3 3" />
            <XAxis
              dataKey="date"
              type="number"
              domain={['dataMin', 'dataMax']}
              tickFormatter={(ts: number) => formatDate(ts)}
              tick={{ fontSize: 10, fill: '#999' }}
              stroke="rgba(0,0,0,0.1)"
              minTickGap={28}
            />
            <YAxis
              tickFormatter={(v: number) =>
                `${currencyConfig.symbol}${formatAmount(v, currencyConfig)}`
              }
              tick={{ fontSize: 10, fill: '#999' }}
              stroke="rgba(0,0,0,0.1)"
              width={70}
            />
            <Tooltip
              contentStyle={{
                background: '#FFFFFF',
                border: '1px solid rgba(0,0,0,0.1)',
                borderRadius: 8,
                fontSize: 12,
              }}
              labelFormatter={(ts: number) => formatDate(ts)}
              formatter={(value: number) => [
                `${currencyConfig.symbol}${formatAmount(value, currencyConfig)}`,
                'Vốn',
              ]}
            />
            <Area
              type="monotone"
              dataKey="capital"
              stroke="#27500A"
              strokeWidth={1.5}
              fill="url(#capitalGrad)"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
