export type EventType = 'deadline' | 'exam' | 'assignment' | 'note' | 'other';

export interface Event {
  id: string;
  name: string;
  date: Date; // local calendar day (time part is midnight)
  description?: string;
  type: EventType;
  completed: boolean;
}

export type NewEvent = Omit<Event, 'id' | 'completed'>;

export interface CalendarContextType {
  events: Event[];
  loading: boolean;
  error: string | null;
  addEvent: (newEvent: NewEvent) => Promise<void>;
  deleteEvent: (id: string) => Promise<void>;
  editEvent: (id: string, updatedEvent: Event) => Promise<void>;
  toggleEventCompletion: (id: string) => Promise<void>;
  hasEventOnDate: (date: Date) => boolean;
  getEventsForDate: (date: Date) => Event[];
}
