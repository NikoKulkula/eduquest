import React from 'react';
import {
  Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, TooltipProps, XAxis, YAxis,
} from 'recharts';
import { formatMoney } from '../../services/budgetApi';
import { fromDateKey } from '../calendar/utils/dateUtils';
import { useTheme } from '../../hooks/useTheme';
import { useT } from '../../i18n';

export interface DayPoint {
  key: string; // YYYY-MM-DD
  total: number;
}

interface DailySpendingChartProps {
  series: DayPoint[];
  goal: number | null;
}

// Brand bars and "over goal" red, chosen per theme and checked for contrast and colour-blind separation
const COLORS = {
  light: { bar: '#6941ef', over: '#dc2626' },
  dark: { bar: '#9a83ff', over: '#ef4444' },
};

const SpendTooltip = ({ active, payload, goal }: TooltipProps<number, string> & { goal: number | null }) => {
  const { t, locale } = useT();
  if (!active || !payload?.length) return null;
  const point = payload[0].payload as DayPoint;
  const over = goal !== null && point.total > goal;
  return (
    <div className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm shadow-lift dark:border-gray-700 dark:bg-gray-900">
      <p className="text-xs text-gray-500 dark:text-gray-400">
        {fromDateKey(point.key).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' })}
      </p>
      <p className="font-semibold tabular-nums text-gray-900 dark:text-gray-100">{formatMoney(point.total)}</p>
      {over && goal !== null && <p className="text-xs font-medium text-red-600 dark:text-red-400">{t('budget.chart.overBy', { amount: formatMoney(point.total - goal) })}</p>}
    </div>
  );
};

const DailySpendingChart: React.FC<DailySpendingChartProps> = ({ series, goal }) => {
  const { isDarkMode } = useTheme();
  const { t, locale, lang } = useT();
  const colors = isDarkMode ? COLORS.dark : COLORS.light;

  const shortDate = (key: string) =>
    fromDateKey(key).toLocaleDateString(locale, { day: 'numeric', month: 'short' });

  // Keep the goal line visible even when every day is below it
  const maxSpent = Math.max(0, ...series.map((d) => d.total));
  const yMax = goal !== null ? Math.ceil(Math.max(maxSpent, goal) * 1.1) : 'auto';

  return (
    <div className="h-64" role="img"
      aria-label={goal !== null ? t('budget.chart.labelGoal', { n: series.length, amount: formatMoney(goal) }) : t('budget.chart.label', { n: series.length })}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={series} margin={{ top: 8, right: goal !== null ? 44 : 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="currentColor" strokeOpacity={0.1} vertical={false} />
          <XAxis dataKey="key" tickFormatter={shortDate} tick={{ fill: 'currentColor', fontSize: 12 }}
            tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
          <YAxis domain={[0, yMax]} tickFormatter={(v: number) => (lang === 'fi' ? `${v} €` : `€${v}`)}
            tick={{ fill: 'currentColor', fontSize: 12 }} tickLine={false} axisLine={false} width={52} />
          <Tooltip
            content={<SpendTooltip goal={goal} />}
            cursor={{ fill: 'currentColor', fillOpacity: 0.06 }}
          />
          <Bar dataKey="total" radius={[4, 4, 0, 0]} maxBarSize={28}>
            {series.map((d) => (
              <Cell key={d.key} fill={goal !== null && d.total > goal ? colors.over : colors.bar} />
            ))}
          </Bar>
          {goal !== null && (
            <ReferenceLine y={goal} stroke={colors.over} strokeWidth={2} strokeDasharray="6 4"
              label={{ value: t('budget.chart.goal'), position: 'right', fill: 'currentColor', fontSize: 12 }} />
          )}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export default DailySpendingChart;
