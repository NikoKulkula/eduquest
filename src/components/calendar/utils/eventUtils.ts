import { EventType } from '../types';

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  deadline: 'Deadline',
  exam: 'Exam',
  assignment: 'Assignment',
  note: 'Note',
  other: 'Other',
};

export const getEventColor = (type: EventType): string => {
  switch (type) {
    case 'deadline': return 'bg-red-500';
    case 'exam': return 'bg-purple-500';
    case 'assignment': return 'bg-blue-500';
    case 'note': return 'bg-amber-500';
    default: return 'bg-gray-500';
  }
};
