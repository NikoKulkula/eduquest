import React from 'react';
import { formatMoney } from '../../services/budgetApi';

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
      className={`h-1.5 rounded-full ${over ? 'bg-red-500' : 'bg-green-500'}`}
      style={{ width: `${Math.min(100, max > 0 ? (value / max) * 100 : 0)}%` }}
    />
  </div>
);

/** Three small, self-explaining numbers instead of one long sentence. */
const GoalSummary: React.FC<GoalSummaryProps> = ({
  goal, days, daysWithinGoal, spent, monthSpent, monthDaysElapsed,
}) => {
  const budget = goal * days;
  // Month to date: on the 1st it equals that day's spending, then evens out as the month goes on
  const average = monthSpent / Math.max(1, monthDaysElapsed);
  const overBudget = spent > budget;
  const left = budget - spent;

  const tile = 'rounded-lg bg-gray-50 dark:bg-gray-900/40 p-3';
  const label = 'text-xs text-gray-500 dark:text-gray-400';
  const big = 'text-xl font-bold tabular-nums';
  const good = 'text-green-600 dark:text-green-400';
  const bad = 'text-red-600 dark:text-red-400';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
      <div className={tile}>
        <p className={label}>Average per day this month</p>
        <p className={`${big} ${average > goal ? bad : good}`}>{formatMoney(average)}</p>
        <p className={label}>
          goal {formatMoney(goal)} · {monthDaysElapsed} {monthDaysElapsed === 1 ? 'day' : 'days'} so far
        </p>
      </div>

      <div className={tile}>
        <p className={label}>Days within goal</p>
        <p className={`${big} text-gray-900 dark:text-gray-100`}>
          {daysWithinGoal} <span className="text-sm font-normal text-gray-500 dark:text-gray-400">/ {days}</span>
        </p>
        <Bar value={daysWithinGoal} max={days} over={daysWithinGoal < days / 2} />
      </div>

      <div className={tile}>
        <p className={label}>{days}-day budget</p>
        <p className={`${big} text-gray-900 dark:text-gray-100`}>
          {formatMoney(spent)} <span className="text-sm font-normal text-gray-500 dark:text-gray-400">of {formatMoney(budget)}</span>
        </p>
        <Bar value={spent} max={budget} over={overBudget} />
        <p className={`${label} mt-1`}>
          {overBudget
            ? <span className={bad}>{formatMoney(-left)} over budget</span>
            : <span className={good}>{formatMoney(left)} left</span>}
        </p>
      </div>
    </div>
  );
};

export default GoalSummary;
