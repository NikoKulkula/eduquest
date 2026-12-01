import React from 'react';
import { Event } from './types';
import { CheckCircle2, Circle } from 'lucide-react';
import { EVENT_TYPE_LABELS, getEventColor } from './utils/eventUtils';
import { useT } from '../../i18n';

interface EventTileProps {
  event: Event;
  onClick: () => void;
}

const EventTile: React.FC<EventTileProps> = ({ event, onClick }) => {
  const { t } = useT();
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl border border-gray-100 p-2.5 text-left transition-colors hover:border-gray-200 hover:bg-gray-50 dark:border-gray-800 dark:hover:border-gray-700 dark:hover:bg-gray-800/60"
    >
      <span className={`h-8 w-1 shrink-0 rounded-full ${getEventColor(event.type)}`} aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-sm font-medium ${event.completed ? 'text-gray-400 line-through' : 'text-gray-900 dark:text-gray-100'}`}>
          {event.name}
        </span>
        <span className="block text-xs text-gray-500 dark:text-gray-400">{t(EVENT_TYPE_LABELS[event.type])}</span>
      </span>
      {event.completed ? (
        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-label={t('calendar.completed')} />
      ) : (
        <Circle className="h-4 w-4 shrink-0 text-gray-300 dark:text-gray-600" aria-label={t('calendar.notCompleted')} />
      )}
    </button>
  );
};

export default EventTile;
