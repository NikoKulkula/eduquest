import React from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { formatMonthYear } from '../utils/dateUtils';

interface CalendarHeaderProps {
  currentDate: Date;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onAddEvent: () => void;
}

const CalendarHeader: React.FC<CalendarHeaderProps> = ({
  currentDate,
  onPrevMonth,
  onNextMonth,
  onAddEvent,
}) => (
  <div className="flex justify-between items-center mb-4">
    <div className="flex items-center gap-4">
      <button
        onClick={onPrevMonth}
        className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>
      <h2 className="text-xl font-semibold">
        {formatMonthYear(currentDate)}
      </h2>
      <button
        onClick={onNextMonth}
        className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700"
      >
        <ChevronRight className="w-5 h-5" />
      </button>
    </div>
    <button
      onClick={onAddEvent}
      className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700"
    >
      <Plus className="w-4 h-4" />
      Add Event
    </button>
  </div>
);

export default CalendarHeader;