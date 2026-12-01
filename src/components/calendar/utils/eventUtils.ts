import { EventType } from '../types';
import type { MessageKey } from '../../../i18n';

export const EVENT_TYPE_LABELS: Record<EventType, MessageKey> = {
  deadline: 'calendar.type.deadline',
  exam: 'calendar.type.exam',
  assignment: 'calendar.type.assignment',
  note: 'calendar.type.note',
  other: 'calendar.type.other',
};

export const getEventColor = (type: EventType): string => {
  switch (type) {
    case 'deadline': return 'bg-red-500';
    case 'exam': return 'bg-violet-500';
    case 'assignment': return 'bg-sky-500';
    case 'note': return 'bg-amber-500';
    default: return 'bg-gray-400';
  }
};
