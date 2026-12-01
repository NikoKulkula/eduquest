import { describe, expect, it } from 'vitest';
import { format, useLanguageStore } from '../i18n';
import { formatCredits } from './electivesApi';
import { categoryLabel, formatMoney, sumMoney } from './budgetApi';
import { difficultyLabels } from './reviewsApi';
import { formatMonthYear, fromDateKey, getDaysInMonth, toDateKey } from '../components/calendar/utils/dateUtils';

const tEn = (key: Parameters<typeof format>[1], vars?: Record<string, string | number>) => format('en', key, vars);
const tFi = (key: Parameters<typeof format>[1], vars?: Record<string, string | number>) => format('fi', key, vars);

describe('credits', () => {
  it('shows one value or a range', () => {
    expect(formatCredits(5, 5, tEn)).toBe('5 cr');
    expect(formatCredits(1, 3, tEn)).toBe('1–3 cr');
    expect(formatCredits(2.5, null, tFi)).toBe('2,5 op');
    expect(formatCredits(null, null, tEn)).toBe('Credits not given');
  });
});

describe('money', () => {
  it('follows the interface language', () => {
    expect(formatMoney(6.4)).toBe('€6.40');
    useLanguageStore.setState({ lang: 'fi' });
    expect(formatMoney(6.4)).toMatch(/^6,40\s€$/);   // a non-breaking space before €
  });

  it('shows a dash for missing values', () => {
    expect(formatMoney(null)).toBe('-');
    expect(formatMoney('')).toBe('-');
  });

  it('adds up in whole cents', () => {
    expect(sumMoney(['0.10', '0.20'])).toBe('0.30');   // 0.1 + 0.2 is 0.30000000000000004 in floats
    expect(sumMoney(['1.99', null, undefined, '3'])).toBe('4.99');
  });

  it('translates known receipt categories and keeps unknown ones', () => {
    expect(categoryLabel('Dairy & Eggs', tFi)).toBe('Maito ja kananmunat');
    expect(categoryLabel('Something new', tFi)).toBe('Something new');
  });
});

describe('rating words', () => {
  it('has a word for every rating 1-5', () => {
    const words = difficultyLabels(tEn);
    expect(words).toHaveLength(6);   // index 0 is unused
    expect(words[1]).toBe('Very easy');
    expect(words[5]).toBe('Very hard');
  });
});

describe('calendar dates', () => {
  it('uses the local date, not UTC', () => {
    // Just after midnight in Finland is still the previous day in UTC
    expect(toDateKey(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
    const date = fromDateKey('2026-01-05');
    expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()]).toEqual([2026, 0, 5, 0]);
    expect(toDateKey(fromDateKey('2026-12-31'))).toBe('2026-12-31');
  });

  it('builds a six-week month grid starting on Monday', () => {
    const days = getDaysInMonth(new Date(2026, 11, 15));   // December 2026 starts on a Tuesday
    expect(days).toHaveLength(42);
    expect(toDateKey(days[0])).toBe('2026-11-30');          // the Monday before
    expect(days.every((d, i) => i === 0 || d.getTime() > days[i - 1].getTime())).toBe(true);
  });

  it('names the month in the interface language', () => {
    expect(formatMonthYear(new Date(2026, 11, 1), 'fi-FI')).toBe('Joulukuu 2026');
    expect(formatMonthYear(new Date(2026, 11, 1), 'en-GB')).toBe('December 2026');
  });
});
