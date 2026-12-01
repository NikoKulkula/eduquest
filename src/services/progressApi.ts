import api from './api';

export type ScheduleStatus = 'ahead' | 'on_track' | 'behind';

export interface RemainingCourse {
  course_id: string | null;
  name: string;
  credits: number;
  periods: number[];
  href: string | null;
}

/** Response of GET /progress. Totals are null when the class isn't in EduQuest yet. */
export interface Progress {
  class_id: string | null;
  /** Degree size from the class data, or the student's own setting when the class is unknown */
  degree: {
    source: 'class' | 'user' | null;
    degree_credits: number | null;
    study_start: string | null;
    suggested_start: string;
  };
  total_credits: number | null;
  earned_credits: number;
  remaining_credits: number | null;
  percent: number | null;
  completed_count: number;
  curriculum: {
    total_count: number;
    done_count: number;
    planned_credits: number;
    remaining: RemainingCourse[];
  } | null;
  electives: { required: number; earned: number; remaining: number } | null;
  schedule: {
    start: string;
    planned_end: string;
    expected_by_now: number;
    difference: number;
    status: ScheduleStatus;
  } | null;
  pace: { credits_per_year: number; estimated_end: string | null } | null;
}

export const progressApi = {
  async get(): Promise<Progress> {
    return (await api.get<Progress>('/progress')).data;
  },
  async saveSettings(settings: { degree_credits: number | null; study_start: string | null }): Promise<Progress> {
    return (await api.put<Progress>('/progress/settings', settings)).data;
  },
};
