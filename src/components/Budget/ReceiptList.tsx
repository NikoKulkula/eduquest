import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Pencil, Trash2, Store } from 'lucide-react';
import { Receipt, categoryLabel, formatMoney } from '../../services/budgetApi';
import { useT } from '../../i18n';
import { fromDateKey } from '../calendar/utils/dateUtils';

interface ReceiptListProps {
  receipts: Receipt[];
  onEdit: (receipt: Receipt) => void;
  onDelete: (receipt: Receipt) => void;
}

const ReceiptList: React.FC<ReceiptListProps> = ({ receipts, onEdit, onDelete }) => {
  const [openId, setOpenId] = useState<number | null>(null);
  const { t, formatDate } = useT();

  if (receipts.length === 0) {
    return (
      <p className="text-sm text-gray-500 dark:text-gray-400">
        {t('budget.list.empty')}
      </p>
    );
  }

  return (
    <ul className="divide-y divide-gray-100 dark:divide-gray-800">
      {receipts.map((r) => {
        const open = openId === r.id;
        return (
          <li key={r.id} className="py-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setOpenId(open ? null : r.id)}
                aria-expanded={open}
                className="flex flex-1 items-center gap-3 text-left min-w-0"
              >
                {open ? <ChevronDown className="w-4 h-4 shrink-0 text-gray-400" /> : <ChevronRight className="w-4 h-4 shrink-0 text-gray-400" />}
                <span className="hidden h-9 w-9 shrink-0 items-center sm:flex justify-center rounded-xl bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"><Store className="h-4 w-4" /></span>
                <span className="flex-1 min-w-0">
                  <span className="block truncate font-medium text-gray-900 dark:text-gray-100">{r.store_name}</span>
                  <span className="block text-xs text-gray-500 dark:text-gray-400">
                    {formatDate(fromDateKey(r.purchase_date))}
                    {r.purchase_time ? ` ${r.purchase_time.slice(0, 5)}` : ''}
                    {r.items.length ? ` · ${t('budget.list.items', { n: r.items.length })}` : ''}
                  </span>
                </span>
                <span className="font-semibold tabular-nums text-gray-900 dark:text-gray-100">{formatMoney(r.total)}</span>
              </button>
              <button onClick={() => onEdit(r)} aria-label={t('budget.list.edit', { name: r.store_name })}
                className="btn-icon h-8 w-8 hover:text-indigo-600 dark:hover:text-indigo-300">
                <Pencil className="w-4 h-4" />
              </button>
              <button onClick={() => onDelete(r)} aria-label={t('budget.list.delete', { name: r.store_name })}
                className="btn-icon h-8 w-8 hover:text-red-600 dark:hover:text-red-400">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            {open && (
              <div className="card-muted mt-2 ml-7 !p-3 text-sm text-gray-600 dark:text-gray-300">
                {r.items.length === 0 ? (
                  <p className="text-gray-500 dark:text-gray-400">{t('budget.list.totalOnly')}</p>
                ) : (
                  <table className="w-full">
                    <tbody>
                      {r.items.map((item, i) => (
                        <tr key={i}>
                          <td className="py-0.5 pr-2">{item.name}</td>
                          <td className="py-0.5 pr-2 text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">
                            {Number(item.quantity)} {item.unit}
                          </td>
                          <td className="py-0.5 pr-2 text-xs text-gray-500 dark:text-gray-400">{categoryLabel(item.category, t)}</td>
                          <td className="py-0.5 text-right tabular-nums">{formatMoney(item.line_total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
};

export default ReceiptList;
