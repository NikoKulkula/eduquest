import { create } from 'zustand';
import { isAxiosError } from 'axios';
import api from '../../services/api';
import { AIState, Message } from './types';
import { CompletedCourse } from '../../hooks/useCompletedCourses';

export const useAIStore = create<AIState>((set, get) => ({
  messages: [
    {
      role: 'assistant',
      content: 'Hello! I\'m your AI course assistant. I can help you plan your studies based on your completed courses. What would you like to know?',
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
      // The API builds the prompt and forwards it to Ollama (token added by the api client)
      const response = await api.post('/ai/chat', {
        message: content,
        completedCourses: state.completedCourses.map(({ course_name, credits }) => ({
          course_name,
          credits,
        })),
      });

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
            content: `I apologize, but I encountered an error: ${errorMessage}. Please ensure the AI service is properly configured and running.`,
          },
        ],
        isLoading: false,
        error: errorMessage,
      }));
    }
  },
}));