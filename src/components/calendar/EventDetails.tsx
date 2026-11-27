import React, { useState } from 'react';
import { Event } from './types';
import { X, Calendar, Tag, FileText, CheckCircle, Trash2 } from 'lucide-react';
import { useCalendar } from './CalendarContext';
import { EVENT_TYPE_LABELS, getEventColor } from './utils/eventUtils';

interface EventDetailsProps {
  event: Event;
  onClose: () => void;
}

const EventDetails: React.FC<EventDetailsProps> = ({ event, onClose }) => {
  const { toggleEventCompletion, deleteEvent } = useCalendar();
  const [busy, setBusy] = useState(false);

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
    if (!window.confirm(`Delete "${event.name}"?`)) return;
    setBusy(true);
    try {
      await deleteEvent(event.id);
      onClose();
    } catch {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-4">
      <div className="flex justify-between items-start mb-4">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{event.name}</h3>
        <button
          onClick={onClose}
          className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
          <Calendar className="w-4 h-4" />
          <span>{event.date.toLocaleDateString('en-GB')}</span>
        </div>

        <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
          <Tag className="w-4 h-4" />
          <span className={`w-2 h-2 rounded-full ${getEventColor(event.type)}`} />
          <span>{EVENT_TYPE_LABELS[event.type]}</span>
        </div>

        {event.description && (
          <div className="flex items-start gap-2 text-gray-600 dark:text-gray-300">
            <FileText className="w-4 h-4 mt-1" />
            <p className="flex-1 whitespace-pre-wrap">{event.description}</p>
          </div>
        )}

        <div className="flex justify-between">
          <button
            onClick={handleToggle}
            disabled={busy}
            className={`flex items-center gap-2 px-3 py-1 rounded-md text-sm disabled:opacity-50 ${
              event.completed
                ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300'
                : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
            }`}
          >
            <CheckCircle className="w-4 h-4" />
            {event.completed ? 'Completed' : 'Mark as Complete'}
          </button>
          <button
            onClick={handleDelete}
            disabled={busy}
            className="flex items-center gap-2 px-3 py-1 rounded-md text-sm text-red-600 hover:bg-red-50 disabled:opacity-50 dark:text-red-400 dark:hover:bg-red-900/30"
          >
            <Trash2 className="w-4 h-4" />
            Delete
          </button>
        </div>
      </div>
    </div>
  );
};

export default EventDetails;
