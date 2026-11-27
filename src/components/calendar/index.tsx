import { useState } from 'react';
import { useCalendar } from './CalendarContext';
import { getDaysInMonth } from './utils/dateUtils';
import CalendarHeader from './components/CalendarHeader';
import CalendarTile from './CalendarTile';
import EventTile from './EventTile';
import EventDetails from './EventDetails';
import EventForm from './EventForm';
import Modal from './components/Modal';

const Calendar = () => {
  const { events, getEventsForDate, loading, error } = useCalendar();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  // Keep the id, not a copy: the details then always show the latest saved state
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const selectedEvent = events.find((e) => e.id === selectedEventId) ?? null;
  const [showEventForm, setShowEventForm] = useState(false);

  const handlePrevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1));
  };

  const days = getDaysInMonth(currentDate);

  return (
    <div className="max-w-4xl mx-auto p-4">
      <CalendarHeader
        currentDate={currentDate}
        onPrevMonth={handlePrevMonth}
        onNextMonth={handleNextMonth}
        onAddEvent={() => setShowEventForm(true)}
      />

      {error && (
        <div className="mb-4 p-3 rounded-md text-sm bg-red-50 text-red-700 dark:bg-red-900 dark:text-red-200">
          {error}
        </div>
      )}
      {loading && (
        <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">Loading your events...</p>
      )}

      <div className="grid grid-cols-7 gap-2 mb-4">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
          <div key={day} className="text-center text-sm font-medium text-gray-500 dark:text-gray-400">
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-2">
        {days.map((date, index) => (
          <CalendarTile
            key={index}
            date={date}
            events={getEventsForDate(date)}
            isSelected={selectedDate?.toDateString() === date.toDateString()}
            onClick={() => setSelectedDate(date)}
          />
        ))}
      </div>

      {selectedDate && (
        <div className="mt-6">
          <h3 className="text-lg font-semibold mb-2">
            Events for {selectedDate.toLocaleDateString('en-GB')}
          </h3>
          <div className="space-y-2">
            {getEventsForDate(selectedDate).map((event) => (
              <EventTile
                key={event.id}
                event={event}
                onClick={() => setSelectedEventId(event.id)}
              />
            ))}
            {getEventsForDate(selectedDate).length === 0 && (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Nothing here yet. Use the add button to create a task or note.
              </p>
            )}
          </div>
        </div>
      )}

      <Modal
        isOpen={showEventForm}
        onClose={() => setShowEventForm(false)}
        title="Add New Event"
      >
        <EventForm
          onClose={() => setShowEventForm(false)}
          initialDate={selectedDate || undefined}
        />
      </Modal>

      <Modal
        isOpen={!!selectedEvent}
        onClose={() => setSelectedEventId(null)}
        title="Event Details"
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