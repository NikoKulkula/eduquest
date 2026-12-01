import React from 'react';
import { formatMoney } from '../../services/budgetApi';
import { useT } from '../../i18n';

interface GoalSummaryProps {
  goal: number;
  days: number;          // length of the period, e.g. 30
  daysWithinGoal: number;
  spent: number;         // total spent in the period
  monthSpent: number;    // spent since the 1st of this month
  monthDaysElapsed: number; // 1 on the 1st, 2 on the 2nd, ... (today included)
}

const Bar: React.FC<{ value: number; max: number; over?: boolean }> = ({ value, max, over }) => (
  <div className="mt-2 h-1.5 w-full rounded-full bg-gray-200 dark:bg-gray-700" aria-hidden="true">
    <div
      className={`h-1.5 rounded-full ${over ? 'bg-red-500' : 'bg-emerald-500'}`}
      style={{ width: `${Math.min(100, max > 0 ? (value / max) * 100 : 0)}%` }}
    />
  </div>
);

/** Three small, self-explaining numbers instead of one long sentence. */
const GoalSummary: React.FC<GoalSummaryProps> = ({
  goal, days, daysWithinGoal, spent, monthSpent, monthDaysElapsed,
}) => {
  const { t, tn } = useT();
  const budget = goal * days;
  // Month to date: on the 1st it equals that day's spending, then evens out as the month goes on
  const average = monthSpent / Math.max(1, monthDaysElapsed);
  const overBudget = spent > budget;
  const left = budget - spent;

  const tile = 'card-muted !p-3';
  const label = 'text-xs text-gray-500 dark:text-gray-400';
  const big = 'font-display text-xl font-bold tabular-nums';
  const good = 'text-emerald-600 dark:text-emerald-400';
  const bad = 'text-red-600 dark:text-red-400';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
      <div className={tile}>
        <p className={label}>{t('budget.summary.average')}</p>
        <p className={`${big} ${average > goal ? bad : good}`}>{formatMoney(average)}</p>
        <p className={label}>
          {t('budget.summary.goalSoFar', { goal: formatMoney(goal), days: tn('common.days', monthDaysElapsed) })}
        </p>
      </div>

      <div className={tile}>
        <p className={label}>{t('budget.summary.daysWithin')}</p>
        <p className={`${big} text-gray-900 dark:text-gray-100`}>
          {daysWithinGoal} <span className="text-sm font-normal text-gray-500 dark:text-gray-400">/ {days}</span>
        </p>
        <Bar value={daysWithinGoal} max={days} over={daysWithinGoal < days / 2} />
      </div>

      <div className={tile}>
        <p className={label}>{t('budget.summary.periodBudget', { n: days })}</p>
        <p className={`${big} text-gray-900 dark:text-gray-100`}>
          {formatMoney(spent)} <span className="text-sm font-normal text-gray-500 dark:text-gray-400">{t('budget.summary.of', { amount: formatMoney(budget) })}</span>
        </p>
        <Bar value={spent} max={budget} over={overBudget} />
        <p className={`${label} mt-1`}>
          {overBudget
            ? <span className={bad}>{t('budget.summary.over', { amount: formatMoney(-left) })}</span>
            : <span className={good}>{t('budget.summary.left', { amount: formatMoney(left) })}</span>}
        </p>
      </div>
    </div>
  );
};

export default GoalSummary;
