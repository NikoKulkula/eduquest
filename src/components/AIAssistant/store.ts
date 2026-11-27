import { create } from 'zustand';
import { isAxiosError } from 'axios';
import api from '../../services/api';
import { AIState, Message } from './types';
import { CompletedCourse } from '../../hooks/useCompletedCourses';

export const useAIStore = create<AIState>((set, get) => ({
  messages: [
    {
      role: 'assistant',
      content: 'Hello! I\'m your EduQuest study assistant. I know your completed courses and upcoming calendar tasks, so I can help you plan your studies. What would you like to know?',
      localOnly: true,
    },
  ],
  isLoading: false,
  error: null,
  completedCourses: [],

  setCompletedCourses: (courses: CompletedCourse[]) => {
    set({ completedCourses: courses });
  },

  sendMessage: async (content: string) => {
    const newMessage: Message = { role: 'user', content };
    const state = get();
    
    set((state) => ({
      messages: [...state.messages, newMessage],
      isLoading: true,
      error: null,
    }));

    try {
      // The server adds the student's own data from the database and builds the prompt.
      // Only the real conversation goes along as history: no greeting, no error messages.
      const history = state.messages
        .filter((m) => !m.localOnly)
        .map(({ role, content }) => ({ role, content }));
      const response = await api.post('/ai/chat', { message: content, history });

      const assistantMessage: Message = {
        role: 'assistant',
        content: response.data.response,
      };

      set((state) => ({
        messages: [...state.messages, assistantMessage],
        isLoading: false,
      }));
    } catch (error) {
      console.error('AI Chat Error:', error);
      // Prefer the API's own message (e.g. rate limit, AI service down) over axios' generic one
      const apiDetail = isAxiosError(error) ? error.response?.data?.detail : undefined;
      const errorMessage =
        typeof apiDetail === 'string'
          ? apiDetail
          : error instanceof Error
            ? error.message
            : 'Failed to connect to AI service';
      
      set((state) => ({
        messages: [
          ...state.messages,
          {
            role: 'assistant',
            content: `Sorry, something went wrong: ${errorMessage}. Please try again in a moment.`,
            localOnly: true,
          },
        ],
        isLoading: false,
        error: errorMessage,
      }));
    }
  },
}));