import React from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { formatMonthYear } from '../utils/dateUtils';
import { useT } from '../../../i18n';

interface CalendarHeaderProps {
  currentDate: Date;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onToday: () => void;
  onAddEvent: () => void;
}

const CalendarHeader: React.FC<CalendarHeaderProps> = ({
  currentDate,
  onPrevMonth,
  onNextMonth,
  onToday,
  onAddEvent,
}) => {
  const { t, locale } = useT();
  return (
  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
    <div className="flex items-center gap-2">
      <h2 className="min-w-[10rem] font-display text-xl font-semibold text-gray-900 dark:text-white">
        {formatMonthYear(currentDate, locale)}
      </h2>
      <div className="flex items-center rounded-xl border border-gray-200 p-0.5 dark:border-gray-700">
        <button onClick={onPrevMonth} className="btn-icon h-8 w-8" aria-label={t('calendar.prevMonth')}>
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button onClick={onToday} className="rounded-lg px-2.5 py-1 text-sm font-medium text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800">
          {t('calendar.today')}
        </button>
        <button onClick={onNextMonth} className="btn-icon h-8 w-8" aria-label={t('calendar.nextMonth')}>
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
    <button onClick={onAddEvent} className="btn btn-primary">
      <Plus className="h-4 w-4" />
      {t('calendar.addEvent')}
    </button>
  </div>
  );
};

export default CalendarHeader;
