import { create } from 'zustand';
import axios from 'axios';
import { AIState, Message } from './types';
import { CompletedCourse } from '../../hooks/useCompletedCourses';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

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
      // The API builds the prompt and forwards it to Ollama
      const response = await axios.post(`${API_URL}/ai/chat`, {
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
      const errorMessage = error instanceof Error ? error.message : 'Failed to connect to AI service';
      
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