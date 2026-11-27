import api from './api';
import { Event, NewEvent } from '../components/calendar/types';
import { fromDateKey, toDateKey } from '../components/calendar/utils/dateUtils';

// Shape used by the API (snake_case, date as 'YYYY-MM-DD')
interface ApiEvent {
  id: number;
  title: string;
  event_date: string;
  description: string | null;
  event_type: Event['type'];
  completed: boolean;
}

const fromApi = (e: ApiEvent): Event => ({
  id: String(e.id),
  name: e.title,
  date: fromDateKey(e.event_date),
  description: e.description ?? undefined,
  type: e.event_type,
  completed: e.completed,
});

const toApi = (e: NewEvent & { completed?: boolean }) => ({
  title: e.name,
  event_date: toDateKey(e.date),
  description: e.description || null,
  event_type: e.type,
  completed: e.completed ?? false,
});

export const calendarApi = {
  async list(): Promise<Event[]> {
    const response = await api.get<ApiEvent[]>('/calendar/events');
    return response.data.map(fromApi);
  },
  async create(event: NewEvent): Promise<Event> {
    const response = await api.post<ApiEvent>('/calendar/events', toApi(event));
    return fromApi(response.data);
  },
  async update(event: Event): Promise<Event> {
    const response = await api.put<ApiEvent>(`/calendar/events/${event.id}`, toApi(event));
    return fromApi(response.data);
  },
  async remove(id: string): Promise<void> {
    await api.delete(`/calendar/events/${id}`);
  },
};
