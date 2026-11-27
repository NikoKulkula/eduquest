import React from 'react';
import { Event } from './types';
import { X, Calendar, Clock, FileText, CheckCircle } from 'lucide-react';
import { useCalendar } from './CalendarContext';

interface EventDetailsProps {
  event: Event;
  onClose: () => void;
}

const EventDetails: React.FC<EventDetailsProps> = ({ event, onClose }) => {
  const { toggleEventCompletion } = useCalendar();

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
          <span>{new Date(event.date).toLocaleDateString()}</span>
        </div>

        <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
          <Clock className="w-4 h-4" />
          <span>{new Date(event.date).toLocaleTimeString()}</span>
        </div>

        {event.description && (
          <div className="flex items-start gap-2 text-gray-600 dark:text-gray-300">
            <FileText className="w-4 h-4 mt-1" />
            <p className="flex-1">{event.description}</p>
          </div>
        )}

        <button
          onClick={() => toggleEventCompletion(event.id)}
          className={`flex items-center gap-2 px-3 py-1 rounded-md text-sm ${
            event.completed
              ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300'
              : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
          }`}
        >
          <CheckCircle className="w-4 h-4" />
          {event.completed ? 'Completed' : 'Mark as Complete'}
        </button>
      </div>
    </div>
  );
};

export default EventDetails;