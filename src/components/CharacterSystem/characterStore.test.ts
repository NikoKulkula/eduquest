import { describe, expect, it } from 'vitest';
import { useCharacterStore } from './characterStore';
import type { XpOverview } from '../../services/xpApi';

const overview: XpOverview = {
  ledger_xp: 30,
  credits: 5,
  streak: 2,
  quests: [{ id: 'daily_login', xp: 5, done: true }],
  bonus_done: false,
  recent: [],
  achievements: [{ id: 'first_steps', done: true }, { id: 'streak_7', done: false }],
};

describe('characterStore.loadXp', () => {
  it('adds ledger XP to credit XP and levels from the total', () => {
    useCharacterStore.getState().loadXp(overview);
    const { character } = useCharacterStore.getState();
    // 5 credits * 20 + 30 = 130 XP: level 2 needs 100, 30 left over
    expect(character.level).toBe(2);
    expect(character.currentXP).toBe(30);
    expect(character.requiredXP).toBe(150);
    expect(character.totalCredits).toBe(5);
  });

  it('takes achievements, quests and streak from the server', () => {
    useCharacterStore.getState().loadXp(overview);
    const { character } = useCharacterStore.getState();
    expect(character.achievements).toEqual(overview.achievements);
    expect(character.quests).toEqual(overview.quests);
    expect(character.streak).toBe(2);
  });
});
