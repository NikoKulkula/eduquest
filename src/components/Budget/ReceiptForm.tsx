import React, { useState } from 'react';
import axios from 'axios';
import { Plus, Trash2, AlertTriangle, SlidersHorizontal } from 'lucide-react';
import {
  Receipt, ReceiptInput, ReceiptItem, PaymentMethod, Unit, categoryLabel, formatMoney, sumMoney,
} from '../../services/budgetApi';
import { translate, useT } from '../../i18n';
import { apiErrorText } from '../../i18n/apiErrors';
import { toDateKey } from '../calendar/utils/dateUtils';

interface ReceiptFormProps {
  categories: string[];
  initial?: Receipt;
  /** Pre-filled values from a receipt scan (used when not editing an existing receipt) */
  draft?: ReceiptInput;
  onSave: (receipt: ReceiptInput) => Promise<void>;
  onCancel: () => void;
}

const emptyItem = (): ReceiptItem => ({
  name: '', quantity: '1', unit: 'pcs', unit_price: null, line_total: '',
  discount: '0', category: 'Other', vat_rate: null,
});

const toInput = (r?: Receipt): ReceiptInput => r
  ? {
      store_name: r.store_name, store_chain: r.store_chain, location: r.location,
      purchase_date: r.purchase_date, purchase_time: r.purchase_time?.slice(0, 5) ?? null,
      total: r.total, payment_method: r.payment_method, currency: r.currency,
      items: r.items.map((i) => ({ ...i })),
    }
  : {
      store_name: '', store_chain: null, location: null, purchase_date: toDateKey(new Date()),
      purchase_time: null, total: null, payment_method: 'card', currency: 'EUR', items: [],
    };

/** quantity x unit price - discount, rounded to cents */
const computeLineTotal = (item: ReceiptItem): string | null => {
  if (!item.unit_price || !item.quantity) return null;
  const cents = Math.round(Number(item.quantity) * Number(item.unit_price) * 100)
    - Math.round(Number(item.discount || 0) * 100);
  return Number.isFinite(cents) ? (cents / 100).toFixed(2) : null;
};

/** Unit price implied by total / quantity, shown as a hint when the field is empty */
const derivedUnitPrice = (item: ReceiptItem): string | null => {
  const qty = Number(item.quantity);
  if (!item.line_total || !qty) return null;
  return (Math.round((Number(item.line_total) / qty) * 100) / 100).toFixed(2);
};

const apiError = (err: unknown): string => {
  if (axios.isAxiosError(err) && err.response?.status === 422) {
    const first = err.response.data?.detail?.[0];
    const field = first?.loc?.slice(1).join(' > ');
    return field ? `${field}: ${first.msg}` : translate('errors.checkForm');
  }
  return apiErrorText(err, 'budget.form.saveFailed');
};

const inputClass = 'input px-2.5 py-1.5';

const ReceiptForm: React.FC<ReceiptFormProps> = ({ categories, initial, draft, onSave, onCancel }) => {
  const [form, setForm] = useState<ReceiptInput>(() =>
    initial ? toInput(initial) : draft ? { ...draft, items: draft.items.map((i) => ({ ...i })) } : toInput());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const { t } = useT();

  const set = <K extends keyof ReceiptInput>(key: K, value: ReceiptInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const setItem = (index: number, patch: Partial<ReceiptItem>) =>
    setForm((f) => {
      const items = f.items.map((item, i) => {
        if (i !== index) return item;
        const next = { ...item, ...patch };
        // Changing quantity, price or discount recalculates the line total
        if ('quantity' in patch || 'unit_price' in patch || 'discount' in patch) {
          next.line_total = computeLineTotal(next) ?? next.line_total;
        }
        return next;
      });
      return { ...f, items };
    });

  const itemsSum = sumMoney(form.items.map((i) => i.line_total));
  const hasItems = form.items.length > 0;
  const totalMismatch = hasItems && form.total !== null && form.total !== '' && itemsSum !== Number(form.total).toFixed(2);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSave({
        ...form,
        store_name: form.store_name.trim(),
        store_chain: form.store_chain?.trim() || null,
        location: form.location?.trim() || null,
        total: form.total === '' ? null : form.total,
        purchase_time: form.purchase_time || null,
        items: form.items
          .filter((i) => i.name.trim() && i.line_total !== '')
          .map((i) => ({ ...i, name: i.name.trim(), unit_price: i.unit_price || null, vat_rate: i.vat_rate || null })),
      });
    } catch (err) {
      setError(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-gray-700 dark:text-gray-300">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300 [&>*]:mt-1">
          {t('budget.form.store')} *
          <input className={inputClass} required maxLength={200} value={form.store_name}
            onChange={(e) => set('store_name', e.target.value)} placeholder={t('budget.form.storePlaceholder')} />
        </label>
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300 [&>*]:mt-1">
          {t('budget.form.chain')}
          <input className={inputClass} maxLength={100} value={form.store_chain ?? ''}
            onChange={(e) => set('store_chain', e.target.value)} placeholder={t('budget.form.chainPlaceholder')} />
        </label>
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300 [&>*]:mt-1">
          {t('budget.form.date')} *
          <input type="date" className={inputClass} required value={form.purchase_date}
            onChange={(e) => set('purchase_date', e.target.value)} />
        </label>
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300 [&>*]:mt-1">
          {t('budget.form.time')}
          <input type="time" className={inputClass} value={form.purchase_time ?? ''}
            onChange={(e) => set('purchase_time', e.target.value)} />
        </label>
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300 [&>*]:mt-1">
          {t('budget.form.payment')}
          <select className={inputClass} value={form.payment_method ?? ''}
            onChange={(e) => set('payment_method', (e.target.value || null) as PaymentMethod | null)}>
            <option value="">-</option>
            <option value="card">{t('budget.form.pay.card')}</option>
            <option value="cash">{t('budget.form.pay.cash')}</option>
            <option value="mobile">{t('budget.form.pay.mobile')}</option>
            <option value="other">{t('budget.form.pay.other')}</option>
          </select>
        </label>
        <label className="text-sm font-medium text-gray-700 dark:text-gray-300 [&>*]:mt-1">
          {t('budget.form.total')}{hasItems ? '' : ' *'}
          <input type="number" step="0.01" className={inputClass} required={!hasItems}
            value={form.total ?? ''} onChange={(e) => set('total', e.target.value)}
            placeholder={hasItems ? t('budget.form.sumOfItems', { sum: itemsSum }) : '0.00'} />
        </label>
      </div>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <h4 className="font-medium text-gray-900 dark:text-gray-100">{t('budget.form.items')}</h4>
          <div className="flex items-center gap-4">
            {hasItems && (
              // Categories are filled automatically; most people never need to touch them
              <button type="button" onClick={() => setShowDetails(!showDetails)} aria-expanded={showDetails}
                className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200">
                <SlidersHorizontal className="w-4 h-4" />
                {showDetails ? t('budget.form.hideDetails') : t('budget.form.showDetails')}
              </button>
            )}
            <button type="button" onClick={() => set('items', [...form.items, emptyItem()])}
              className="btn btn-soft px-3 py-1.5">
              <Plus className="w-4 h-4" /> {t('budget.form.addItem')}
            </button>
          </div>
        </div>

        {hasItems ? (
          <div className={showDetails ? 'space-y-3' : 'space-y-2'}>
            <div className="hidden sm:grid grid-cols-12 gap-2 text-xs text-gray-500 dark:text-gray-400">
              <span className="col-span-6">{t('budget.form.product')}</span>
              <span className="col-span-2">{t('budget.form.qty')}</span>
              <span className="col-span-2">{t('budget.form.unitPrice')}</span>
              <span className="col-span-2">{t('budget.form.lineTotal')}</span>
            </div>
            {form.items.map((item, i) => (
              <div key={i} className={showDetails ? 'pb-3 border-b border-gray-200 dark:border-gray-700' : ''}>
                <div className="grid grid-cols-12 gap-2 items-center">
                  <input className={`${inputClass} col-span-12 sm:col-span-6`} placeholder={t('budget.form.product')} maxLength={200}
                    value={item.name} onChange={(e) => setItem(i, { name: e.target.value })} />
                  {/* Unit shown as a suffix; it can be changed under 'Show categories & units' */}
                  <div className="col-span-4 sm:col-span-2 relative">
                    <input type="number" step="0.001" min="0.001" className={`${inputClass} pr-9`} aria-label={t('budget.form.quantity')}
                      value={item.quantity} onChange={(e) => setItem(i, { quantity: e.target.value })} />
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none">
                      {item.unit}
                    </span>
                  </div>
                  <input type="number" step="0.01" className={`${inputClass} col-span-4 sm:col-span-2`} aria-label={t('budget.form.unitPrice')}
                    placeholder={derivedUnitPrice(item) ?? t('budget.form.unitPrice')}
                    value={item.unit_price ?? ''} onChange={(e) => setItem(i, { unit_price: e.target.value })} />
                  <div className="col-span-4 sm:col-span-2 flex items-center gap-1">
                    <input type="number" step="0.01" className={inputClass} placeholder={t('budget.form.lineTotal')} aria-label={t('budget.form.lineTotal')}
                      required value={item.line_total} onChange={(e) => setItem(i, { line_total: e.target.value })} />
                    <button type="button" aria-label={t('budget.form.remove', { name: item.name || t('budget.form.item') })}
                      onClick={() => set('items', form.items.filter((_, j) => j !== i))}
                      className="shrink-0 text-gray-400 hover:text-red-500">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {showDetails && (
                  <div className="mt-2 grid grid-cols-12 gap-2 items-center">
                    <label className="col-span-12 sm:col-span-6 flex items-center gap-2 text-xs">
                      <span className="w-16 shrink-0 text-gray-500 dark:text-gray-400">{t('budget.form.category')}</span>
                      <select className={inputClass} value={item.category}
                        onChange={(e) => setItem(i, { category: e.target.value })}>
                        {categories.map((c) => <option key={c} value={c}>{categoryLabel(c, t)}</option>)}
                      </select>
                    </label>
                    <label className="col-span-12 sm:col-span-6 flex items-center gap-2 text-xs">
                      <span className="w-16 shrink-0 text-gray-500 dark:text-gray-400 sm:text-right">{t('budget.form.unit')}</span>
                      <select className={inputClass} value={item.unit}
                        onChange={(e) => setItem(i, { unit: e.target.value as Unit })}>
                        <option value="pcs">{t('budget.form.unit.pcs')}</option>
                        <option value="kg">{t('budget.form.unit.kg')}</option>
                        <option value="l">{t('budget.form.unit.l')}</option>
                      </select>
                    </label>
                  </div>
                )}
              </div>
            ))}
            <p className="text-sm text-right">{t('budget.form.itemsTotal')} <strong>{formatMoney(itemsSum)}</strong></p>
          </div>
        ) : (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {t('budget.form.noItems')}
          </p>
        )}

        {totalMismatch && (
          <p className="mt-3 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4" />
            {t('budget.form.mismatch', { items: formatMoney(itemsSum), total: formatMoney(form.total) })}
          </p>
        )}
      </div>

      {error && <p className="alert-error">{error}</p>}

      <div className="flex justify-end gap-2 border-t border-gray-100 pt-4 dark:border-gray-800">
        <button type="button" onClick={onCancel}
          className="btn btn-secondary">
          {t('common.cancel')}
        </button>
        <button type="submit" disabled={saving}
          className="btn btn-primary">
          {saving ? t('common.saving') : t('budget.form.save')}
        </button>
      </div>
    </form>
  );
};

export default ReceiptForm;
