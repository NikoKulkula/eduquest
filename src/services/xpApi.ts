import api from './api';

export interface Quest {
  /** 'daily_login' is always first; the rest are drawn for the day */
  id: string;
  xp: number;
  done: boolean;
}

export interface XpReward {
  source: string;
  source_key: string;
  xp: number;
  created_at: string;
}

export interface AchievementState {
  id: string;
  done: boolean;
}

/** Response of GET /xp. Opening it also grants the daily login quest. */
export interface XpOverview {
  ledger_xp: number;
  credits: number;
  streak: number;
  quests: Quest[];
  bonus_done: boolean;
  recent: XpReward[];
  achievements: AchievementState[];
}

export const xpApi = {
  async get(): Promise<XpOverview> {
    return (await api.get<XpOverview>('/xp')).data;
  },
};
