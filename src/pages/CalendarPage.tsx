import Calendar from '../components/calendar';
import { CalendarProvider } from '../components/calendar/CalendarContext';

const CalendarPage = () => {
  return (
    <div className="container mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold mb-8 text-gray-800 dark:text-gray-100">
        Course Calendar
      </h1>
      <CalendarProvider>
        <Calendar />
      </CalendarProvider>
    </div>
  );
};

export default CalendarPage;