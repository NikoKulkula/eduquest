import api from './api';

// Money comes from the API as strings ("12.50") so no precision is lost.
// Keep it as a string in the app and only turn it into a number for display or charts.
export type Money = string;

export type Unit = 'pcs' | 'kg' | 'l';
export type PaymentMethod = 'card' | 'cash' | 'mobile' | 'other';

export interface ReceiptItem {
  name: string;
  quantity: string;
  unit: Unit;
  unit_price: Money | null;
  line_total: Money;
  discount: Money;
  category: string;
  vat_rate: string | null;
}

export interface ReceiptInput {
  store_name: string;
  store_chain: string | null;
  location: string | null;
  purchase_date: string; // YYYY-MM-DD
  purchase_time: string | null; // HH:MM
  total: Money | null;
  payment_method: PaymentMethod | null;
  currency: string;
  items: ReceiptItem[];
}

export interface Receipt extends ReceiptInput {
  id: number;
  source: 'manual' | 'ocr';
  image_path: string | null;
}

export interface DailyTotal {
  day: string;
  total: Money;
  receipts: number;
}

const euro = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' });

export const formatMoney = (value: Money | number | null | undefined): string =>
  value === null || value === undefined || value === '' ? '-' : euro.format(Number(value));

/** Sums money strings in whole cents to avoid floating point drift. */
export const sumMoney = (values: (Money | null | undefined)[]): Money => {
  const cents = values.reduce((acc, v) => acc + Math.round(Number(v || 0) * 100), 0);
  return (cents / 100).toFixed(2);
};

export const budgetApi = {
  async categories(): Promise<string[]> {
    return (await api.get<string[]>('/budget/categories')).data;
  },
  async list(): Promise<Receipt[]> {
    return (await api.get<Receipt[]>('/budget/receipts')).data;
  },
  async create(receipt: ReceiptInput): Promise<Receipt> {
    return (await api.post<Receipt>('/budget/receipts', receipt)).data;
  },
  async update(id: number, receipt: ReceiptInput): Promise<Receipt> {
    return (await api.put<Receipt>(`/budget/receipts/${id}`, receipt)).data;
  },
  async remove(id: number): Promise<void> {
    await api.delete(`/budget/receipts/${id}`);
  },
  async daily(start?: string, end?: string): Promise<DailyTotal[]> {
    return (await api.get<DailyTotal[]>('/budget/summary/daily', { params: { start, end } })).data;
  },
  async getGoal(): Promise<Money | null> {
    return (await api.get<{ daily_goal: Money | null }>('/budget/goal')).data.daily_goal;
  },
  async setGoal(goal: Money | null): Promise<Money | null> {
    return (await api.put<{ daily_goal: Money | null }>('/budget/goal', { daily_goal: goal })).data.daily_goal;
  },
};
