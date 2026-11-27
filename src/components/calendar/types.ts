export interface Event {
  id: string;
  name: string;
  date: Date;
  description?: string;
  color?: string; // Added for event categorization
  type?: 'deadline' | 'exam' | 'assignment' | 'other';
  completed?: boolean;
}

export interface CalendarContextType {
  events: Event[];
  addEvent: (newEvent: Event) => void;
  deleteEvent: (id: string) => void;
  editEvent: (id: string, updatedEvent: Event) => void;
  toggleEventCompletion: (id: string) => void;
  hasEventOnDate: (date: Date) => boolean;
  getEventsForDate: (date: Date) => Event[];
}