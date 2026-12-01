import React from 'react';
import { Event } from './types';
import { getEventColor } from './utils/eventUtils';
import { useT } from '../../i18n';

interface CalendarTileProps {
  date: Date;
  events: Event[];
  isSelected: boolean;
  isCurrentMonth?: boolean;
  onClick: () => void;
}

const CalendarTile: React.FC<CalendarTileProps> = ({ date, events, isSelected, isCurrentMonth = true, onClick }) => {
  const { tn, locale } = useT();
  const isToday = new Date().toDateString() === date.toDateString();
  const hasEvents = events.length > 0;

  const tone = isSelected
    ? 'border-indigo-500 bg-indigo-50 dark:border-indigo-400 dark:bg-indigo-500/15'
    : 'border-gray-100 hover:border-gray-300 hover:bg-gray-50 dark:border-gray-800 dark:hover:border-gray-700 dark:hover:bg-gray-800/60';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isSelected}
      aria-label={`${date.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}${hasEvents ? `, ${tn('calendar.events', events.length)}` : ''}`}
      className={`relative flex aspect-square flex-col items-start rounded-xl border p-1.5 text-left transition-colors sm:p-2 ${tone} ${isCurrentMonth ? '' : 'opacity-40'}`}
    >
      <span
        className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold sm:h-7 sm:w-7 sm:text-sm ${
          isToday ? 'bg-indigo-600 text-white dark:bg-indigo-500' : 'text-gray-700 dark:text-gray-300'
        }`}
      >
        {date.getDate()}
      </span>

      {hasEvents && (
        <div className="mt-auto flex flex-wrap items-center gap-1">
          {events.slice(0, 3).map((event) => (
            <span
              key={event.id}
              className={`h-1.5 w-1.5 rounded-full sm:h-2 sm:w-2 ${getEventColor(event.type)} ${event.completed ? 'opacity-40' : ''}`}
            />
          ))}
          {events.length > 3 && (
            <span className="text-[10px] font-medium text-gray-500 dark:text-gray-400">+{events.length - 3}</span>
          )}
        </div>
      )}
    </button>
  );
};

export default CalendarTile;
