import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { useAuthStore } from '../../store/authStore';
import { calendarApi } from '../../services/calendarApi';
import { fromDateKey, toDateKey } from '../calendar/utils/dateUtils';
import { isAxiosError } from 'axios';
import api from '../../services/api';
import { AIState, Message, Proposal } from './types';
import { CompletedCourse } from '../../hooks/useCompletedCourses';
import { translate, useLanguageStore } from '../../i18n';
import { translateServerMessage } from '../../i18n/apiErrors';

// The text comes from the translations when shown (MessageComponent), so it follows the UI language
const GREETING: Message = {
  role: 'assistant',
  content: '',
  localOnly: true,
  greeting: true,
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
        .map(({ role, content, proposal }) => ({
          role,
          // Tell the model whether a suggestion was carried out: it took suggestions as done
          content: proposal
            ? `${content}\n(${proposal.status === 'saved' ? 'The student confirmed this suggestion, so it is saved.' : 'Not confirmed: nothing was changed.'})`
            : content,
        }));
      const response = await api.post('/ai/chat', { message: content, history, today: toDateKey(new Date()), ui_language: useLanguageStore.getState().lang });

      const assistantMessage: Message = {
        role: 'assistant',
        content: response.data.response,
      };
      const suggested = response.data.proposed_event;
      const change = response.data.proposed_change;
      if (change) {
        assistantMessage.proposal = {
          action: change.action,
          eventId: String(change.event_id),
          title: change.title,
          date: change.event_date,
          newDate: change.new_date ?? undefined,
          type: 'other',
          status: 'pending',
        };
      } else if (suggested) {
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
          ? translateServerMessage(apiDetail)
          : translate('assistant.connectFailed');
      
      set((state) => ({
        messages: [
          ...state.messages,
          {
            role: 'assistant',
            content: translate('assistant.error', { error: errorMessage }),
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
      if (proposal.action === 'delete' && proposal.eventId) {
        await calendarApi.remove(proposal.eventId);
      } else if (proposal.action === 'move' && proposal.eventId && proposal.newDate) {
        // The latest saved version, so only the date changes (the API checks it is the user's own entry)
        const current = (await calendarApi.list()).find((e) => e.id === proposal.eventId);
        if (!current) throw new Error('Event not found');
        await calendarApi.update({ ...current, date: fromDateKey(proposal.newDate) });
      } else {
        await calendarApi.create({ name: proposal.title, date: fromDateKey(proposal.date), type: proposal.type });
      }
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