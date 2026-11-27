import { Event } from '../types';

export const getEventColor = (type: Event['type']): string => {
  switch (type) {
    case 'deadline': return 'bg-red-500';
    case 'exam': return 'bg-purple-500';
    case 'assignment': return 'bg-blue-500';
    default: return 'bg-gray-500';
  }
};

export const createEvent = (data: Omit<Event, 'id'>): Event => ({
  id: crypto.randomUUID(),
  ...data,
  completed: false,
});