import { CompletedCourse } from '../../hooks/useCompletedCourses';

export interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export interface AIState {
  messages: Message[];
  isLoading: boolean;
  error: string | null;
  completedCourses: CompletedCourse[];
  setCompletedCourses: (courses: CompletedCourse[]) => void;
  sendMessage: (content: string) => Promise<void>;
}