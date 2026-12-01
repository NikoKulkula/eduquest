import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { Progress } from '../../services/progressApi';

vi.mock('../../services/progressApi', () => ({ progressApi: { get: vi.fn(), saveSettings: vi.fn() } }));
const { progressApi } = await import('../../services/progressApi');
const { default: ProgressPanel } = await import('./ProgressPanel');
const { useLanguageStore } = await import('../../i18n');

const base: Progress = {
  class_id: 'TTV22SAI',
  degree: { source: 'class', degree_credits: null, study_start: null, suggested_start: '2022-08-01' },
  total_credits: 210, earned_credits: 57, remaining_credits: 153, percent: 27.1, completed_count: 12,
  curriculum: {
    total_count: 8, done_count: 6, planned_credits: 40,
    remaining: [
      { course_id: 'C7', name: 'Mobile Development', credits: 5, periods: [4, 5], href: null },
      { course_id: 'C9', name: 'Harjoittelu', credits: 30, periods: [0], href: null },
    ],
  },
  electives: { required: 170, earned: 29, remaining: 141 },
  schedule: { start: '2026-01-01', planned_end: '2029-07-02', expected_by_now: 55, difference: 2, status: 'on_track' },
  pace: { credits_per_year: 62.1, estimated_end: '2029-05-19' },
};

const show = (progress: Progress) => {
  vi.mocked(progressApi.get).mockResolvedValue(progress);
  return render(<MemoryRouter><ProgressPanel /></MemoryRouter>);
};

beforeEach(() => vi.resetAllMocks());

describe('ProgressPanel', () => {
  it('shows credits, schedule, estimate, remaining courses and electives', async () => {
    show(base);
    expect(await screen.findByText('Graduation progress')).toBeInTheDocument();
    expect(screen.getByText('57')).toBeInTheDocument();
    expect(screen.getByText('of 210')).toBeInTheDocument();
    expect(screen.getByText('On schedule')).toBeInTheDocument();
    expect(screen.getByText('May 2029')).toBeInTheDocument();
    expect(screen.getByText('6 of 8 done')).toBeInTheDocument();
    expect(screen.getByText('Period 4–5')).toBeInTheDocument();
    expect(screen.getByText('No period')).toBeInTheDocument();        // [0] = not scheduled
    expect(screen.getByRole('link', { name: /Find electives/ })).toHaveAttribute('href', '/reviews?tab=electives');
  });

  it('asks to add the Koski link when there are no courses', async () => {
    show({ ...base, completed_count: 0, earned_credits: 0 });
    expect(await screen.findByText(/Add your Opintopolku share link/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to profile' })).toHaveAttribute('href', '/profile');
  });

  it('asks for the degree when the class is unknown, and saves it', async () => {
    const unknown: Progress = {
      ...base, degree: { ...base.degree, source: null }, total_credits: null, remaining_credits: null,
      percent: null, curriculum: null, electives: null, schedule: null,
    };
    show(unknown);
    vi.mocked(progressApi.saveSettings).mockResolvedValue(base);

    const form = (await screen.findByText('Your degree')).closest('form') as HTMLFormElement;
    expect(within(form).getByLabelText('Degree size')).toHaveValue('240');
    expect(within(form).getByLabelText('Start of studies')).toHaveValue('2022-08');   // guessed from the class code
    await userEvent.click(within(form).getByRole('button', { name: /Show my progress/ }));

    expect(progressApi.saveSettings).toHaveBeenCalledWith({ degree_credits: 240, study_start: '2022-08-01' });
    expect(await screen.findByText('On schedule')).toBeInTheDocument();          // the saved result is shown
  });

  it('shows a load error', async () => {
    vi.mocked(progressApi.get).mockRejectedValue(new Error('boom'));
    render(<MemoryRouter><ProgressPanel /></MemoryRouter>);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('speaks Finnish', async () => {
    useLanguageStore.setState({ lang: 'fi' });
    show(base);
    expect(await screen.findByText('Valmistumisen edistyminen')).toBeInTheDocument();
    expect(screen.getByText('Aikataulussa')).toBeInTheDocument();
    expect(screen.getByText('Jakso 4–5')).toBeInTheDocument();
  });
});
