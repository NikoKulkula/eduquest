import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Pencil, Trash2, Store } from 'lucide-react';
import { Receipt, formatMoney } from '../../services/budgetApi';
import { fromDateKey } from '../calendar/utils/dateUtils';

interface ReceiptListProps {
  receipts: Receipt[];
  onEdit: (receipt: Receipt) => void;
  onDelete: (receipt: Receipt) => void;
}

const ReceiptList: React.FC<ReceiptListProps> = ({ receipts, onEdit, onDelete }) => {
  const [openId, setOpenId] = useState<number | null>(null);

  if (receipts.length === 0) {
    return (
      <p className="text-sm text-gray-500 dark:text-gray-400">
        No receipts yet. Add your first one to start tracking your spending.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-gray-200 dark:divide-gray-700">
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
                {open ? <ChevronDown className="w-4 h-4 shrink-0" /> : <ChevronRight className="w-4 h-4 shrink-0" />}
                <Store className="w-4 h-4 shrink-0 text-gray-400" />
                <span className="flex-1 min-w-0">
                  <span className="block truncate font-medium text-gray-900 dark:text-gray-100">{r.store_name}</span>
                  <span className="block text-xs text-gray-500 dark:text-gray-400">
                    {fromDateKey(r.purchase_date).toLocaleDateString('en-GB')}
                    {r.purchase_time ? ` ${r.purchase_time.slice(0, 5)}` : ''}
                    {r.items.length ? ` · ${r.items.length} items` : ''}
                  </span>
                </span>
                <span className="font-semibold tabular-nums text-gray-900 dark:text-gray-100">{formatMoney(r.total)}</span>
              </button>
              <button onClick={() => onEdit(r)} aria-label={`Edit ${r.store_name}`}
                className="p-1 text-gray-400 hover:text-indigo-500">
                <Pencil className="w-4 h-4" />
              </button>
              <button onClick={() => onDelete(r)} aria-label={`Delete ${r.store_name}`}
                className="p-1 text-gray-400 hover:text-red-500">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            {open && (
              <div className="mt-2 ml-11 text-sm text-gray-600 dark:text-gray-300">
                {r.items.length === 0 ? (
                  <p className="text-gray-500 dark:text-gray-400">Total only, no items.</p>
                ) : (
                  <table className="w-full">
                    <tbody>
                      {r.items.map((item, i) => (
                        <tr key={i}>
                          <td className="py-0.5 pr-2">{item.name}</td>
                          <td className="py-0.5 pr-2 text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">
                            {Number(item.quantity)} {item.unit}
                          </td>
                          <td className="py-0.5 pr-2 text-xs text-gray-500 dark:text-gray-400">{item.category}</td>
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
