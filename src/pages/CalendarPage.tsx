import { Calendar as CalendarIcon } from 'lucide-react';
import Calendar from '../components/calendar';
import { CalendarProvider } from '../components/calendar/CalendarContext';
import PageHeader from '../components/PageHeader';

const CalendarPage = () => {
  return (
    <div className="page max-w-5xl">
      <PageHeader
        icon={CalendarIcon}
        title="Calendar"
        description="Deadlines, exams, assignments and notes. Pick a day to see what's on it."
      />
      <CalendarProvider>
        <Calendar />
      </CalendarProvider>
    </div>
  );
};

export default CalendarPage;
