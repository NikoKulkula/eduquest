import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Loader2, Plus, Upload } from 'lucide-react';
import axios from 'axios';
import ReceiptReview from '../components/Budget/ReceiptReview';
import Modal from '../components/Modal';
import DailySpendingChart, { DayPoint } from '../components/Budget/DailySpendingChart';
import DailyGoalEditor from '../components/Budget/DailyGoalEditor';
import GoalSummary from '../components/Budget/GoalSummary';
import ReceiptForm from '../components/Budget/ReceiptForm';
import ReceiptList from '../components/Budget/ReceiptList';
import {
  budgetApi, DailyTotal, Receipt, ReceiptInput, ScanResult, formatMoney, sumMoney,
} from '../services/budgetApi';
import { toDateKey } from '../components/calendar/utils/dateUtils';

const CHART_DAYS = 30;

type FormState =
  | { mode: 'closed' }
  | { mode: 'new' }
  | { mode: 'edit'; receipt: Receipt; imageUrl: string | null }
  | { mode: 'scan'; scan: ScanResult; imageUrl: string };

const BudgetPage = () => {
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [daily, setDaily] = useState<DailyTotal[]>([]);
  const [categories, setCategories] = useState<string[]>(['Other']);
  const [goal, setGoal] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formState, setFormState] = useState<FormState>({ mode: 'closed' });
  const [scanning, setScanning] = useState(false);
  const cameraInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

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

  const closeForm = useCallback(() => {
    setFormState((current) => {
      // Free the photo kept in browser memory
      if (current.mode === 'scan' || current.mode === 'edit') {
        if (current.imageUrl) URL.revokeObjectURL(current.imageUrl);
      }
      return { mode: 'closed' };
    });
  }, []);

  const handleSave = async (input: ReceiptInput) => {
    if (formState.mode === 'edit') {
      await budgetApi.update(formState.receipt.id, input);
    } else if (formState.mode === 'scan') {
      await budgetApi.create(input, { image_id: formState.scan.image_id, ocr_text: formState.scan.ocr_text });
    } else {
      await budgetApi.create(input);
    }
    closeForm();
    await load(); // refresh list and chart from the saved data
  };

  const openEdit = (receipt: Receipt) => {
    setFormState({ mode: 'edit', receipt, imageUrl: null });
    if (receipt.image_path) {
      budgetApi.imageUrl(receipt.id)
        .then((url) => setFormState((s) => (s.mode === 'edit' && s.receipt.id === receipt.id ? { ...s, imageUrl: url } : s)))
        .catch(() => undefined);
    }
  };

  const handleScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow picking the same file again
    if (!file) return;
    setScanning(true);
    setError(null);
    try {
      const scan = await budgetApi.scan(file);
      // Show the user's own file: no need to download it back from the server
      setFormState({ mode: 'scan', scan, imageUrl: URL.createObjectURL(file) });
    } catch (err) {
      const detail = axios.isAxiosError(err) ? err.response?.data?.detail : undefined;
      setError(typeof detail === 'string' ? detail : 'Could not read the receipt. Try again or add it manually.');
    } finally {
      setScanning(false);
    }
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
        <div className="flex flex-wrap gap-2">
          {/* capture="environment" opens the rear camera directly on phones; desktops show a file picker */}
          <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleScan} />
          <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleScan} />
          <button
            onClick={() => cameraInput.current?.click()}
            disabled={scanning}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700 disabled:opacity-50"
          >
            {scanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
            {scanning ? 'Reading receipt...' : 'Take photo'}
          </button>
          <button
            onClick={() => fileInput.current?.click()}
            disabled={scanning}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-indigo-700 bg-indigo-50 rounded-md hover:bg-indigo-100 disabled:opacity-50 dark:bg-indigo-900/40 dark:text-indigo-200 dark:hover:bg-indigo-900/60"
          >
            <Upload className="w-4 h-4" /> Upload receipt
          </button>
          <button
            onClick={() => setFormState({ mode: 'new' })}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
          >
            <Plus className="w-4 h-4" /> Add manually
          </button>
        </div>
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
          <ReceiptList receipts={receipts} onEdit={openEdit} onDelete={handleDelete} />
        )}
      </div>

      <Modal
        isOpen={formState.mode !== 'closed'}
        onClose={closeForm}
        title={formState.mode === 'edit' ? 'Edit receipt' : formState.mode === 'scan' ? 'Check the scanned receipt' : 'Add receipt'}
        size={formState.mode === 'scan' || (formState.mode === 'edit' && formState.receipt.image_path) ? 'wide' : 'xl'}
      >
        {formState.mode === 'new' && (
          <ReceiptForm key="new" categories={categories} onSave={handleSave} onCancel={closeForm} />
        )}

        {formState.mode === 'scan' && (
          <ReceiptReview imageUrl={formState.imageUrl} ocrText={formState.scan.ocr_text} warning={formState.scan.warning}>
            <ReceiptForm key={formState.scan.image_id} categories={categories} draft={formState.scan.draft}
              onSave={handleSave} onCancel={closeForm} />
          </ReceiptReview>
        )}

        {formState.mode === 'edit' && (formState.receipt.image_path ? (
          <ReceiptReview imageUrl={formState.imageUrl}>
            <ReceiptForm key={formState.receipt.id} categories={categories} initial={formState.receipt}
              onSave={handleSave} onCancel={closeForm} />
          </ReceiptReview>
        ) : (
          <ReceiptForm key={formState.receipt.id} categories={categories} initial={formState.receipt}
            onSave={handleSave} onCancel={closeForm} />
        ))}
      </Modal>
    </div>
  );
};

export default BudgetPage;
