import { CompletedCourse } from '../../hooks/useCompletedCourses';

export interface Message {
  role: 'user' | 'assistant';
  content: string;
  /** Shown in the chat but never sent to the model (greeting, error notices) */
  localOnly?: boolean;
}

export interface AIState {
  ownerId: number | string | null;
  messages: Message[];
  isLoading: boolean;
  error: string | null;
  completedCourses: CompletedCourse[];
  setCompletedCourses: (courses: CompletedCourse[]) => void;
  sendMessage: (content: string) => Promise<void>;
}