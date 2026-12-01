import type { Translator } from '../i18n';
import api from './api';

export interface ReviewInput {
  course_name: string;
  difficulty: number; // 1-5
  workload: number;   // 1-5
  tip: string | null;
}

export interface MyReview extends ReviewInput {
  id: number;
  updated_at: string;
}

export interface CourseSummary {
  course_key: string;
  course_name: string;
  count: number;
  difficulty: number;
  workload: number;
}

/** Another student's review: anonymous, `mine` marks the viewer's own. */
export interface PublicReview {
  id: number;
  difficulty: number;
  workload: number;
  tip: string | null;
  updated_at: string;
  mine: boolean;
  reported: boolean;
}

/** Same matching rule as the backend: case and extra spaces don't matter. */
export const courseKey = (name: string) => name.split(/\s+/).filter(Boolean).join(' ').toLowerCase();

export const reviewsApi = {
  async mine(): Promise<MyReview[]> {
    return (await api.get<MyReview[]>('/reviews/mine')).data;
  },
  async save(review: ReviewInput): Promise<MyReview> {
    return (await api.put<MyReview>('/reviews', review)).data;
  },
  async remove(id: number): Promise<void> {
    await api.delete(`/reviews/${id}`);
  },
  async summaries(): Promise<CourseSummary[]> {
    return (await api.get<CourseSummary[]>('/reviews/summary')).data;
  },
  async forCourse(name: string): Promise<{ summary: CourseSummary | null; reviews: PublicReview[] }> {
    return (await api.get('/reviews/course', { params: { name } })).data;
  },
  async report(id: number): Promise<void> {
    await api.post(`/reviews/${id}/report`);
  },
};

/** Words for ratings 1-5 (index 0 is unused), in the user's language */
export const difficultyLabels = (t: Translator['t']) =>
  ['', ...([1, 2, 3, 4, 5] as const).map((n) => t(`reviews.level.difficulty.${n}`))];
export const workloadLabels = (t: Translator['t']) =>
  ['', ...([1, 2, 3, 4, 5] as const).map((n) => t(`reviews.level.workload.${n}`))];

/** Colour classes for a 1-5 rating: green (easy) to red (hard). */
export const ratingTone = (value: number) =>
  value < 2.5
    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200'
    : value < 3.5
      ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200'
      : 'bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-200';
