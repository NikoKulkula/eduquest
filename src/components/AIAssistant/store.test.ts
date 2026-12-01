import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Event } from '../calendar/types';
import type { Message, Proposal } from './types';

// The store talks to the API only through these two modules
vi.mock('../../services/calendarApi', () => ({
  calendarApi: { create: vi.fn(), update: vi.fn(), remove: vi.fn(), list: vi.fn() },
}));
vi.mock('../../services/api', () => ({ default: { post: vi.fn() } }));

const { calendarApi } = await import('../../services/calendarApi');
const api = (await import('../../services/api')).default;
const { useAIStore } = await import('./store');
const { useLanguageStore } = await import('../../i18n');

const mocked = vi.mocked(calendarApi);
const lunch: Event = { id: '5', name: 'Lounas 12:00', date: new Date(2026, 11, 1), type: 'other', completed: false };
const exam: Event = { id: '6', name: 'Tentti', date: new Date(2026, 11, 4), type: 'exam', completed: false, description: 'Room A202' };

const withProposal = (proposal: Proposal) => {
  useAIStore.setState({
    messages: [
      { role: 'user', content: 'siirrä lounas 3.12' },
      { role: 'assistant', content: 'Ehdotus: ...', proposal },
    ],
  });
  return 1;   // index of the message with the proposal
};
const status = (index: number) => useAIStore.getState().messages[index].proposal?.status;

beforeEach(() => {
  vi.resetAllMocks();
  mocked.list.mockResolvedValue([lunch, exam]);
});

describe('confirming a suggestion', () => {
  it('adds a new entry', async () => {
    const index = withProposal({ title: 'Lounas 12:00', date: '2026-12-02', type: 'other', status: 'pending' });
    const reloaded = vi.fn();
    window.addEventListener('calendar-changed', reloaded);
    await useAIStore.getState().confirmProposal(index);
    window.removeEventListener('calendar-changed', reloaded);

    expect(mocked.create).toHaveBeenCalledWith({ name: 'Lounas 12:00', date: new Date(2026, 11, 2), type: 'other' });
    expect(mocked.update).not.toHaveBeenCalled();
    expect(mocked.remove).not.toHaveBeenCalled();
    expect(status(index)).toBe('saved');
    expect(reloaded).toHaveBeenCalledOnce();   // an open calendar reloads
  });

  it('moves only the chosen entry and changes only its date', async () => {
    const index = withProposal({ action: 'move', eventId: '5', title: 'Lounas 12:00', date: '2026-12-01', newDate: '2026-12-03', type: 'other', status: 'pending' });
    await useAIStore.getState().confirmProposal(index);

    expect(mocked.update).toHaveBeenCalledOnce();
    expect(mocked.update).toHaveBeenCalledWith({ ...lunch, date: new Date(2026, 11, 3) });
    expect(mocked.create).not.toHaveBeenCalled();
    expect(mocked.remove).not.toHaveBeenCalled();
    expect(status(index)).toBe('saved');
  });

  it('deletes only the chosen entry', async () => {
    const index = withProposal({ action: 'delete', eventId: '6', title: 'Tentti', date: '2026-12-04', type: 'other', status: 'pending' });
    await useAIStore.getState().confirmProposal(index);

    expect(mocked.remove).toHaveBeenCalledWith('6');
    expect(mocked.update).not.toHaveBeenCalled();
    expect(mocked.create).not.toHaveBeenCalled();
    expect(status(index)).toBe('saved');
  });

  it('fails without changing anything when the entry is gone', async () => {
    const index = withProposal({ action: 'move', eventId: '99', title: 'Old', date: '2026-12-01', newDate: '2026-12-03', type: 'other', status: 'pending' });
    await useAIStore.getState().confirmProposal(index);
    expect(mocked.update).not.toHaveBeenCalled();
    expect(status(index)).toBe('failed');
  });

  it('shows a failure when the API does', async () => {
    mocked.remove.mockRejectedValue(new Error('500'));
    const index = withProposal({ action: 'delete', eventId: '6', title: 'Tentti', date: '2026-12-04', type: 'other', status: 'pending' });
    await useAIStore.getState().confirmProposal(index);
    expect(status(index)).toBe('failed');
  });

  it('does nothing twice: a saved suggestion stays saved', async () => {
    const index = withProposal({ action: 'delete', eventId: '6', title: 'Tentti', date: '2026-12-04', type: 'other', status: 'saved' });
    await useAIStore.getState().confirmProposal(index);
    expect(mocked.remove).not.toHaveBeenCalled();
  });

  it('cancels without calling the API', () => {
    const index = withProposal({ title: 'Lounas', date: '2026-12-02', type: 'other', status: 'pending' });
    useAIStore.getState().cancelProposal(index);
    expect(status(index)).toBe('cancelled');
    expect(mocked.create).not.toHaveBeenCalled();
  });
});

describe('sending a message', () => {
  it('turns a change suggestion from the API into a proposal', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: {
      response: 'Ehdotus: siirretään **Lounas 12:00**',
      proposed_change: { action: 'move', event_id: 5, title: 'Lounas 12:00', event_date: '2026-12-01', new_date: '2026-12-03' },
    } });
    useAIStore.setState({ messages: [] });
    await useAIStore.getState().sendMessage('siirrä lounas 3.12');

    const last = useAIStore.getState().messages.at(-1) as Message;
    expect(last.proposal).toEqual({ action: 'move', eventId: '5', title: 'Lounas 12:00', date: '2026-12-01', newDate: '2026-12-03', type: 'other', status: 'pending' });
  });

  it('tells the model which suggestions were confirmed and sends the interface language', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { response: 'ok' } });
    useLanguageStore.setState({ lang: 'fi' });
    useAIStore.setState({ messages: [
      { role: 'assistant', content: '', localOnly: true, greeting: true },
      { role: 'user', content: 'siirrä lounas' },
      { role: 'assistant', content: 'Ehdotus A', proposal: { title: 'A', date: '2026-12-01', type: 'other', status: 'saved' } },
      { role: 'assistant', content: 'Ehdotus B', proposal: { title: 'B', date: '2026-12-01', type: 'other', status: 'pending' } },
    ] });
    await useAIStore.getState().sendMessage('lisäsitkö sen?');

    const body = vi.mocked(api.post).mock.calls[0][1] as { history: { content: string }[]; ui_language: string };
    expect(body.ui_language).toBe('fi');
    expect(body.history).toHaveLength(3);                               // the greeting is never sent
    expect(body.history[1].content).toContain('so it is saved');
    expect(body.history[2].content).toContain('Not confirmed: nothing was changed');
  });

  it('shows an API error in the interface language', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});   // the store logs the error
    useLanguageStore.setState({ lang: 'fi' });
    vi.mocked(api.post).mockRejectedValue(Object.assign(new Error('x'), {
      isAxiosError: true, response: { status: 502, data: { detail: 'AI service unavailable' } },
    }));
    useAIStore.setState({ messages: [] });
    await useAIStore.getState().sendMessage('hei');
    const last = useAIStore.getState().messages.at(-1) as Message;
    expect(last.content).toContain('Tekoälypalvelu ei ole käytettävissä');
    expect(last.localOnly).toBe(true);                                  // never sent back to the model
  });
});
