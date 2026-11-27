import { create } from 'zustand';
import axios from 'axios';
import { AIState, Message } from './types';
import { CompletedCourse } from '../../hooks/useCompletedCourses';

const OLLAMA_API_URL = import.meta.env.VITE_OLLAMA_API_URL || 'http://localhost:11434/api/generate';

const createPrompt = (completedCourses: CompletedCourse[], userMessage: string) => {
  const coursesList = completedCourses
    .map(course => `- ${course.course_name} (${course.credits} ECTS)`)
    .join('\n');

  return `You are an AI course assistant helping a student with their educational journey. 
The student has completed the following courses:

${coursesList}

Based on this information, provide personalized advice about their question:
${userMessage}

Keep your responses friendly, encouraging, and focused on the student's academic growth.`;
};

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
      const prompt = createPrompt(state.completedCourses, content);
      
      const response = await axios.post(OLLAMA_API_URL, {
        model: 'llama3.2',
        prompt,
        stream: false,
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