import React, { useState } from 'react';
import { Event } from './types';
import { Calendar, FileText, CheckCircle2, Circle, Pencil, Trash2 } from 'lucide-react';
import EventForm from './EventForm';
import { useCalendar } from './CalendarContext';
import { EVENT_TYPE_LABELS, getEventColor } from './utils/eventUtils';
import { useT } from '../../i18n';

interface EventDetailsProps {
  event: Event;
  onClose: () => void;
}

/** Body of the event modal; the modal itself shows the title and the close button. */
const EventDetails: React.FC<EventDetailsProps> = ({ event, onClose }) => {
  const { toggleEventCompletion, deleteEvent } = useCalendar();
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const { t, locale } = useT();

  const handleToggle = async () => {
    setBusy(true);
    try {
      await toggleEventCompletion(event.id);
    } catch {
      // The calendar view shows the error message
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(t('calendar.confirmDelete', { name: event.name }))) return;
    setBusy(true);
    try {
      await deleteEvent(event.id);
      onClose();
    } catch {
      setBusy(false);
    }
  };

  if (editing) {
    return <EventForm event={event} onClose={() => setEditing(false)} />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="chip bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300">
          <span className={`h-2 w-2 rounded-full ${getEventColor(event.type)}`} />
          {t(EVENT_TYPE_LABELS[event.type])}
        </span>
        <span className="chip bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300">
          <Calendar className="h-3.5 w-3.5" />
          {event.date.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}
        </span>
      </div>

      {event.description ? (
        <div className="card-muted flex items-start gap-3 text-sm text-gray-700 dark:text-gray-300">
          <FileText className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
          <p className="flex-1 whitespace-pre-wrap">{event.description}</p>
        </div>
      ) : (
        <p className="text-sm text-gray-500 dark:text-gray-400">{t('calendar.noDescription')}</p>
      )}

      <div className="flex items-center justify-between gap-2 border-t border-gray-100 pt-4 dark:border-gray-800">
        <div className="flex gap-2">
          <button onClick={handleDelete} disabled={busy} className="btn btn-danger">
            <Trash2 className="h-4 w-4" />
            {t('common.delete')}
          </button>
          <button onClick={() => setEditing(true)} disabled={busy} className="btn btn-secondary">
            <Pencil className="h-4 w-4" />
            {t('common.edit')}
          </button>
        </div>
        <button
          onClick={handleToggle}
          disabled={busy}
          className={event.completed
            ? 'btn bg-emerald-100 text-emerald-700 hover:bg-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25'
            : 'btn btn-primary'}
        >
          {event.completed ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
          {event.completed ? t('calendar.completed') : t('calendar.markComplete')}
        </button>
      </div>
    </div>
  );
};

export default EventDetails;
