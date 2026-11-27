import React from 'react';
import {
  Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { formatMoney } from '../../services/budgetApi';
import { fromDateKey } from '../calendar/utils/dateUtils';

export interface DayPoint {
  key: string; // YYYY-MM-DD
  total: number;
}

interface DailySpendingChartProps {
  series: DayPoint[];
  goal: number | null;
}

const BAR = '#6366f1';
const OVER = '#ef4444';

const DailySpendingChart: React.FC<DailySpendingChartProps> = ({ series, goal }) => {
  const shortDate = (key: string) =>
    fromDateKey(key).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

  // Keep the goal line visible even when every day is below it
  const maxSpent = Math.max(0, ...series.map((d) => d.total));
  const yMax = goal !== null ? Math.ceil(Math.max(maxSpent, goal) * 1.1) : 'auto';

  return (
    <div className="h-64" role="img"
      aria-label={`Daily spending, last ${series.length} days${goal !== null ? `, goal ${formatMoney(goal)} per day` : ''}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.15} vertical={false} />
          <XAxis dataKey="key" tickFormatter={shortDate} tick={{ fill: 'currentColor', fontSize: 12 }}
            interval="preserveStartEnd" minTickGap={24} />
          <YAxis domain={[0, yMax]} tickFormatter={(v: number) => `${v} €`}
            tick={{ fill: 'currentColor', fontSize: 12 }} width={56} />
          <Tooltip
            formatter={(value: number) => [formatMoney(value), 'Spent']}
            labelFormatter={(key: string) => fromDateKey(key).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}
            contentStyle={{ borderRadius: 8 }}
            labelStyle={{ color: '#111827' }}
          />
          <Bar dataKey="total" radius={[4, 4, 0, 0]}>
            {series.map((d) => (
              <Cell key={d.key} fill={goal !== null && d.total > goal ? OVER : BAR} />
            ))}
          </Bar>
          {goal !== null && (
            <ReferenceLine y={goal} stroke={OVER} strokeWidth={2} strokeDasharray="6 4"
              label={{ value: `Goal ${formatMoney(goal)}`, position: 'insideTopRight', fill: OVER, fontSize: 12 }} />
          )}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export default DailySpendingChart;
