export const isSameDay = (date1: Date, date2: Date): boolean => {
    return date1.toDateString() === date2.toDateString();
  };
  
  export const getDaysInMonth = (date: Date): Date[] => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const days: Date[] = [];
  
    // Weeks start on Monday (ISO 8601). getDay() is 0 for Sunday, so shift it:
    // Mon -> 0 ... Sun -> 6 = how many days of the previous month to show first.
    const leadingDays = (firstDay.getDay() + 6) % 7;

    // Add previous month's days
    for (let i = 0; i < leadingDays; i++) {
      const day = new Date(year, month, -i);
      days.unshift(day);
    }
  
    // Add current month's days
    for (let i = 1; i <= lastDay.getDate(); i++) {
      days.push(new Date(year, month, i));
    }
  
    // Add next month's days to complete the grid
    const remainingDays = 42 - days.length; // 6 rows × 7 days
    for (let i = 1; i <= remainingDays; i++) {
      days.push(new Date(year, month + 1, i));
    }
  
    return days;
  };
  
  /** 'November 2026' / 'marraskuu 2026' in the UI language (locale from useT()) */
  export const formatMonthYear = (date: Date, locale: string): string => {
    const text = date.toLocaleString(locale, { month: 'long', year: 'numeric' });
    return text.charAt(0).toUpperCase() + text.slice(1);
  };
/**
 * 'YYYY-MM-DD' in the user's local time zone.
 * (toISOString() uses UTC, which shifts dates back a day in Finland.)
 */
export const toDateKey = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

/** Parses 'YYYY-MM-DD' as a local date (new Date('YYYY-MM-DD') would be UTC midnight). */
export const fromDateKey = (key: string): Date => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};
