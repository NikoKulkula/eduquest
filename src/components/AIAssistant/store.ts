import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { useAuthStore } from '../../store/authStore';
import { calendarApi } from '../../services/calendarApi';
import { fromDateKey, toDateKey } from '../calendar/utils/dateUtils';
import { isAxiosError } from 'axios';
import api from '../../services/api';
import { AIState, Message, Proposal } from './types';
import { CompletedCourse } from '../../hooks/useCompletedCourses';

const GREETING: Message = {
  role: 'assistant',
  content: 'Hello! I\'m your EduQuest study assistant. I know your completed courses and upcoming calendar tasks, so I can help you plan your studies. What would you like to know?',
  localOnly: true,
};

const currentUserId = () => useAuthStore.getState().user?.id ?? null;

// The conversation is kept in sessionStorage: it survives a page reload and disappears
// with the tab. ownerId ties it to one user, so nobody else is ever shown it.
export const useAIStore = create<AIState>()(persist((set, get) => ({
  ownerId: currentUserId(),
  messages: [GREETING],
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
      const response = await api.post('/ai/chat', { message: content, history, today: toDateKey(new Date()) });

      const assistantMessage: Message = {
        role: 'assistant',
        content: response.data.response,
      };
      const suggested = response.data.proposed_event;
      if (suggested) {
        assistantMessage.proposal = {
          title: suggested.title,
          date: suggested.event_date,
          type: suggested.event_type,
          status: 'pending',
        };
      }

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

  confirmProposal: async (index: number) => {
    const proposal = get().messages[index]?.proposal;
    if (!proposal || proposal.status === 'saving' || proposal.status === 'saved') return;
    set((state) => ({ messages: withStatus(state.messages, index, 'saving') }));
    try {
      await calendarApi.create({ name: proposal.title, date: fromDateKey(proposal.date), type: proposal.type });
      set((state) => ({ messages: withStatus(state.messages, index, 'saved') }));
      window.dispatchEvent(new Event('calendar-changed')); // an open calendar reloads
    } catch {
      set((state) => ({ messages: withStatus(state.messages, index, 'failed') }));
    }
  },

  cancelProposal: (index: number) => {
    set((state) => ({ messages: withStatus(state.messages, index, 'cancelled') }));
  },
}), {
  name: 'chat-session',
  storage: createJSONStorage(() => sessionStorage),
  partialize: (state) => ({ ownerId: state.ownerId, messages: state.messages }),
  merge: (stored, current) => {
    const saved = stored as Pick<AIState, 'ownerId' | 'messages'> | undefined;
    if (!saved || saved.ownerId !== currentUserId()) return current;
    // A save interrupted by a reload can be tried again
    const messages = saved.messages.map((m) =>
      m.proposal?.status === 'saving' ? { ...m, proposal: { ...m.proposal, status: 'pending' as const } } : m);
    return { ...current, messages };
  },
}));

function withStatus(messages: Message[], index: number, status: Proposal['status']): Message[] {
  return messages.map((m, i) => (i === index && m.proposal ? { ...m, proposal: { ...m.proposal, status } } : m));
}

// Logging in or out starts a new conversation and overwrites the stored one
useAuthStore.subscribe((state, previous) => {
  if (state.user?.id !== previous.user?.id) {
    useAIStore.setState({ ownerId: state.user?.id ?? null, messages: [GREETING], isLoading: false, error: null });
  }
});