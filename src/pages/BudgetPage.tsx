import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Loader2, Plus, ReceiptText, TrendingUp, Upload, Wallet } from 'lucide-react';
import ReceiptReview from '../components/Budget/ReceiptReview';
import Modal from '../components/Modal';
import PageHeader from '../components/PageHeader';
import DailySpendingChart, { DayPoint } from '../components/Budget/DailySpendingChart';
import DailyGoalEditor from '../components/Budget/DailyGoalEditor';
import GoalSummary from '../components/Budget/GoalSummary';
import ReceiptForm from '../components/Budget/ReceiptForm';
import ReceiptList from '../components/Budget/ReceiptList';
import {
  budgetApi, DailyTotal, Receipt, ReceiptInput, ScanResult, formatMoney, sumMoney,
} from '../services/budgetApi';
import { toDateKey } from '../components/calendar/utils/dateUtils';
import { useT } from '../i18n';
import { apiErrorText } from '../i18n/apiErrors';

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
  const { t } = useT();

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
      setError(t('budget.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [chartStart, t]);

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
      setError(apiErrorText(err, 'budget.scanFailed'));
    } finally {
      setScanning(false);
    }
  };

  const handleDelete = async (receipt: Receipt) => {
    if (!window.confirm(t('budget.confirmDelete', { store: receipt.store_name }))) return;
    try {
      await budgetApi.remove(receipt.id);
      await load();
    } catch {
      setError(t('budget.deleteFailed'));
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

  const stats = [
    { icon: Wallet, label: t('budget.thisMonth'), value: formatMoney(monthTotal) },
    { icon: TrendingUp, label: t('budget.lastDays', { n: CHART_DAYS }), value: formatMoney(last30Total) },
    { icon: ReceiptText, label: t('budget.receiptsThisMonth'), value: String(thisMonth.length) },
  ];

  return (
    <div className="page">
      {/* capture="environment" opens the rear camera directly on phones; desktops show a file picker */}
      <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleScan} />
      <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleScan} />

      <PageHeader
        icon={Wallet}
        title={t('budget.title')}
        description={t('budget.description')}
        actions={
          <>
            <button onClick={() => cameraInput.current?.click()} disabled={scanning} className="btn btn-primary">
              {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
              {scanning ? t('budget.reading') : t('budget.takePhoto')}
            </button>
            <button onClick={() => fileInput.current?.click()} disabled={scanning} className="btn btn-soft">
              <Upload className="h-4 w-4" /> {t('budget.upload')}
            </button>
            <button onClick={() => setFormState({ mode: 'new' })} className="btn btn-secondary">
              <Plus className="h-4 w-4" /> {t('budget.addManually')}
            </button>
          </>
        }
      />

      {error && <div className="alert-error mb-6">{error}</div>}

      <dl className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {stats.map(({ icon: Icon, label, value }) => (
          <div key={label} className="card flex items-center gap-4 p-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <dt className="stat-label">{label}</dt>
              <dd className="mt-0.5 font-display text-2xl font-bold tabular-nums text-gray-900 dark:text-white">
                {loading ? '...' : value}
              </dd>
            </div>
          </div>
        ))}
      </dl>

      <div className="grid gap-6 xl:grid-cols-5">
        <section className="card min-w-0 text-gray-600 dark:text-gray-300 xl:col-span-3">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="card-title">{t('budget.dailySpending')}</h2>
            <DailyGoalEditor goal={goal} onSave={async (g) => setGoal(await budgetApi.setGoal(g))} />
          </div>

          {goalNumber !== null && (
            <GoalSummary goal={goalNumber} days={CHART_DAYS} daysWithinGoal={daysOnTarget}
              spent={Number(last30Total)}
              monthSpent={Number(monthTotal)} monthDaysElapsed={new Date().getDate()} />
          )}

          <DailySpendingChart series={series} goal={goalNumber} />
        </section>

        <section className="card min-w-0 xl:col-span-2">
          <h2 className="card-title mb-2">{t('budget.receipts')}</h2>
          {loading ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">{t('common.loading')}</p>
          ) : (
            <ReceiptList receipts={receipts} onEdit={openEdit} onDelete={handleDelete} />
          )}
        </section>
      </div>

      <Modal
        isOpen={formState.mode !== 'closed'}
        onClose={closeForm}
        title={formState.mode === 'edit' ? t('budget.editReceipt') : formState.mode === 'scan' ? t('budget.checkScanned') : t('budget.addReceipt')}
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
