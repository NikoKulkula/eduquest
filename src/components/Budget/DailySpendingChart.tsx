import React, { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DailyTotal, formatMoney } from '../../services/budgetApi';
import { fromDateKey, toDateKey } from '../calendar/utils/dateUtils';

interface DailySpendingChartProps {
  data: DailyTotal[];
  days: number;
}

/**
 * Bar per day for the last `days` days. The API only returns days with
 * purchases, so the missing days are filled with zero to keep the time axis honest.
 */
const DailySpendingChart: React.FC<DailySpendingChartProps> = ({ data, days }) => {
  const series = useMemo(() => {
    const byDay = new Map(data.map((d) => [d.day, Number(d.total)]));
    const today = new Date();
    return Array.from({ length: days }, (_, i) => {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1 - i));
      const key = toDateKey(date);
      return { key, total: byDay.get(key) ?? 0 };
    });
  }, [data, days]);

  const shortDate = (key: string) =>
    fromDateKey(key).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

  return (
    <div className="h-64" role="img" aria-label={`Daily spending, last ${days} days`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.15} vertical={false} />
          <XAxis dataKey="key" tickFormatter={shortDate} tick={{ fill: 'currentColor', fontSize: 12 }}
            interval="preserveStartEnd" minTickGap={24} />
          <YAxis tickFormatter={(v: number) => `${v} €`} tick={{ fill: 'currentColor', fontSize: 12 }} width={56} />
          <Tooltip
            formatter={(value: number) => [formatMoney(value), 'Spent']}
            labelFormatter={(key: string) => fromDateKey(key).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}
            contentStyle={{ borderRadius: 8 }}
            labelStyle={{ color: '#111827' }}
          />
          <Bar dataKey="total" fill="#6366f1" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export default DailySpendingChart;
