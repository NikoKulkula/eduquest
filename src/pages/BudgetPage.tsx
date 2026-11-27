import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import Modal from '../components/Modal';
import DailySpendingChart, { DayPoint } from '../components/Budget/DailySpendingChart';
import DailyGoalEditor from '../components/Budget/DailyGoalEditor';
import GoalSummary from '../components/Budget/GoalSummary';
import ReceiptForm from '../components/Budget/ReceiptForm';
import ReceiptList from '../components/Budget/ReceiptList';
import {
  budgetApi, DailyTotal, Receipt, ReceiptInput, formatMoney, sumMoney,
} from '../services/budgetApi';
import { toDateKey } from '../components/calendar/utils/dateUtils';

const CHART_DAYS = 30;

const BudgetPage = () => {
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [daily, setDaily] = useState<DailyTotal[]>([]);
  const [categories, setCategories] = useState<string[]>(['Other']);
  const [goal, setGoal] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // undefined = form closed, null = new receipt, Receipt = editing
  const [editing, setEditing] = useState<Receipt | null | undefined>(undefined);

  const chartStart = useMemo(() => {
    const d = new Date();
    return toDateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - (CHART_DAYS - 1)));
  }, []);

  const load = useCallback(async () => {
    try {
      const [list, days] = await Promise.all([budgetApi.list(), budgetApi.daily(chartStart)]);
      setReceipts(list);
      setDaily(days);
      setError(null);
    } catch {
      setError('Could not load your receipts.');
    } finally {
      setLoading(false);
    }
  }, [chartStart]);

  useEffect(() => {
    load();
    budgetApi.categories().then(setCategories).catch(() => undefined);
    budgetApi.getGoal().then(setGoal).catch(() => undefined);
  }, [load]);

  const handleSave = async (input: ReceiptInput) => {
    if (editing) {
      await budgetApi.update(editing.id, input);
    } else {
      await budgetApi.create(input);
    }
    setEditing(undefined);
    await load(); // refresh list and chart from the saved data
  };

  const handleDelete = async (receipt: Receipt) => {
    if (!window.confirm(`Delete the receipt from ${receipt.store_name}?`)) return;
    try {
      await budgetApi.remove(receipt.id);
      await load();
    } catch {
      setError('Could not delete the receipt.');
    }
  };

  const monthPrefix = toDateKey(new Date()).slice(0, 7); // YYYY-MM
  const thisMonth = receipts.filter((r) => r.purchase_date.startsWith(monthPrefix));
  const monthTotal = sumMoney(thisMonth.map((r) => r.total));
  const last30Total = sumMoney(daily.map((d) => d.total));

  // One point per day; days without receipts count as 0 € spent
  const series: DayPoint[] = useMemo(() => {
    const byDay = new Map(daily.map((d) => [d.day, Number(d.total)]));
    const today = new Date();
    return Array.from({ length: CHART_DAYS }, (_, i) => {
      const key = toDateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - (CHART_DAYS - 1 - i)));
      return { key, total: byDay.get(key) ?? 0 };
    });
  }, [daily]);

  const goalNumber = goal === null ? null : Number(goal);
  const daysOnTarget = goalNumber === null ? 0 : series.filter((d) => d.total <= goalNumber).length;

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <h1 className="text-3xl font-bold text-gray-800 dark:text-gray-100">Budget Tracker</h1>
        <button
          onClick={() => setEditing(null)}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700"
        >
          <Plus className="w-4 h-4" /> Add receipt
        </button>
      </div>

      {error && (
        <div className="mb-6 p-3 rounded-md text-sm bg-red-50 text-red-700 dark:bg-red-900 dark:text-red-200">{error}</div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {[
          { label: 'This month', value: formatMoney(monthTotal) },
          { label: `Last ${CHART_DAYS} days`, value: formatMoney(last30Total) },
          { label: 'Receipts this month', value: String(thisMonth.length) },
        ].map((card) => (
          <div key={card.label} className="bg-white dark:bg-gray-800 rounded-xl shadow p-4">
            <p className="text-sm text-gray-500 dark:text-gray-400">{card.label}</p>
            <p className="text-2xl font-bold tabular-nums text-gray-900 dark:text-gray-100">
              {loading ? '...' : card.value}
            </p>
          </div>
        ))}
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 mb-6 text-gray-600 dark:text-gray-300">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Daily spending</h2>
          <DailyGoalEditor goal={goal} onSave={async (g) => setGoal(await budgetApi.setGoal(g))} />
        </div>

        {goalNumber !== null && (
          <GoalSummary goal={goalNumber} days={CHART_DAYS} daysWithinGoal={daysOnTarget}
            spent={Number(last30Total)}
            monthSpent={Number(monthTotal)} monthDaysElapsed={new Date().getDate()} />
        )}

        <DailySpendingChart series={series} goal={goalNumber} />
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
        <h2 className="text-lg font-semibold mb-2 text-gray-900 dark:text-gray-100">Receipts</h2>
        {loading ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">Loading...</p>
        ) : (
          <ReceiptList receipts={receipts} onEdit={setEditing} onDelete={handleDelete} />
        )}
      </div>

      <Modal
        isOpen={editing !== undefined}
        onClose={() => setEditing(undefined)}
        title={editing ? 'Edit receipt' : 'Add receipt'}
        size="xl"
      >
        {editing !== undefined && (
          <ReceiptForm
            key={editing?.id ?? 'new'}
            categories={categories}
            initial={editing ?? undefined}
            onSave={handleSave}
            onCancel={() => setEditing(undefined)}
          />
        )}
      </Modal>
    </div>
  );
};

export default BudgetPage;
