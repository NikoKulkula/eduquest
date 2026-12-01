import { CompletedCourse } from '../../hooks/useCompletedCourses';

import { EventType } from '../calendar/types';

export interface Message {
  role: 'user' | 'assistant';
  content: string;
  /** Shown in the chat but never sent to the model (greeting, error notices) */
  localOnly?: boolean;
  /** The greeting: its text is shown in the current UI language */
  greeting?: boolean;
  /** A calendar entry the assistant suggests; saved only when the student confirms */
  proposal?: Proposal;
}

export interface Proposal {
  /** What confirming does: add a new entry (default), or move or delete an existing one */
  action?: 'add' | 'move' | 'delete';
  /** The existing entry to move or delete */
  eventId?: string;
  title: string;
  date: string; // 'YYYY-MM-DD'; for a move, the current date
  newDate?: string; // for a move
  type: EventType;
  status: 'pending' | 'saving' | 'saved' | 'cancelled' | 'failed';
}

export interface AIState {
  ownerId: number | string | null;
  messages: Message[];
  isLoading: boolean;
  error: string | null;
  completedCourses: CompletedCourse[];
  setCompletedCourses: (courses: CompletedCourse[]) => void;
  sendMessage: (content: string) => Promise<void>;
  confirmProposal: (index: number) => Promise<void>;
  cancelProposal: (index: number) => void;
}