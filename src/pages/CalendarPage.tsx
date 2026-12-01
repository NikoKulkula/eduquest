import { Calendar as CalendarIcon } from 'lucide-react';
import Calendar from '../components/calendar';
import { CalendarProvider } from '../components/calendar/CalendarContext';
import PageHeader from '../components/PageHeader';
import { useT } from '../i18n';

const CalendarPage = () => {
  const { t } = useT();
  return (
    <div className="page max-w-5xl">
      <PageHeader
        icon={CalendarIcon}
        title={t('calendar.title')}
        description={t('calendar.description')}
      />
      <CalendarProvider>
        <Calendar />
      </CalendarProvider>
    </div>
  );
};

export default CalendarPage;
