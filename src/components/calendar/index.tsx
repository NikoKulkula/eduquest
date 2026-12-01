import { useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import { useCalendar } from './CalendarContext';
import { getDaysInMonth } from './utils/dateUtils';
import { EVENT_TYPE_LABELS, getEventColor } from './utils/eventUtils';
import CalendarHeader from './components/CalendarHeader';
import CalendarTile from './CalendarTile';
import EventTile from './EventTile';
import EventDetails from './EventDetails';
import EventForm from './EventForm';
import Modal from '../Modal';
import { EventType } from './types';
import { useT } from '../../i18n';

const Calendar = () => {
  const { events, getEventsForDate, loading, error } = useCalendar();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(new Date());
  // Keep the id, not a copy: the details then always show the latest saved state
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const selectedEvent = events.find((e) => e.id === selectedEventId) ?? null;
  const [showEventForm, setShowEventForm] = useState(false);
  const { t, tn, locale } = useT();

  const handlePrevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1));
  };

  const handleToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDate(today);
  };

  const days = getDaysInMonth(currentDate);
  const selectedEvents = selectedDate ? getEventsForDate(selectedDate) : [];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
      <section className="card p-4 sm:p-6">
        <CalendarHeader
          currentDate={currentDate}
          onPrevMonth={handlePrevMonth}
          onNextMonth={handleNextMonth}
          onToday={handleToday}
          onAddEvent={() => setShowEventForm(true)}
        />

        {error && <div className="alert-error mb-4">{error}</div>}
        {loading && (
          <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">{t('calendar.loading')}</p>
        )}

        <div className="mb-2 grid grid-cols-7 gap-1 sm:gap-2">
          {t('calendar.weekdays').split(',').map((day) => (
            <div key={day} className="stat-label text-center">
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {days.map((date, index) => (
            <CalendarTile
              key={index}
              date={date}
              events={getEventsForDate(date)}
              isSelected={selectedDate?.toDateString() === date.toDateString()}
              isCurrentMonth={date.getMonth() === currentDate.getMonth()}
              onClick={() => setSelectedDate(date)}
            />
          ))}
        </div>

        <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-2 border-t border-gray-100 pt-4 text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400">
          {(Object.keys(EVENT_TYPE_LABELS) as EventType[]).map((type) => (
            <li key={type} className="flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${getEventColor(type)}`} /> {t(EVENT_TYPE_LABELS[type])}
            </li>
          ))}
        </ul>
      </section>

      <aside className="card h-fit p-5">
        <h3 className="card-title">
          {selectedDate
            ? selectedDate.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })
            : t('calendar.pickDay')}
        </h3>
        <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
          {selectedEvents.length === 0 ? t('calendar.nothingPlanned') : tn('calendar.items', selectedEvents.length)}
        </p>

        <div className="mt-4 space-y-1.5">
          {selectedEvents.map((event) => (
            <EventTile
              key={event.id}
              event={event}
              onClick={() => setSelectedEventId(event.id)}
            />
          ))}
        </div>

        {selectedDate && (
          <button onClick={() => setShowEventForm(true)} className="btn btn-soft mt-4 w-full">
            <CalendarPlus className="h-4 w-4" /> {t('calendar.addToDay')}
          </button>
        )}
      </aside>

      <Modal
        isOpen={showEventForm}
        onClose={() => setShowEventForm(false)}
        title={t('calendar.newEvent')}
      >
        <EventForm
          onClose={() => setShowEventForm(false)}
          initialDate={selectedDate || undefined}
        />
      </Modal>

      <Modal
        isOpen={!!selectedEvent}
        onClose={() => setSelectedEventId(null)}
        title={selectedEvent?.name ?? t('calendar.event')}
      >
        {selectedEvent && (
          <EventDetails
            event={selectedEvent}
            onClose={() => setSelectedEventId(null)}
          />
        )}
      </Modal>
    </div>
  );
};

export default Calendar;
