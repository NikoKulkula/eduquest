import { create } from 'zustand';
import type { AchievementState, Quest, XpOverview, XpReward } from '../../services/xpApi';

// Constants for leveling system
const BASE_XP_PER_CREDIT = 20;
const BASE_XP_FOR_LEVEL = 100;
const XP_MULTIPLIER = 1.5;

// Character titles based on level
const TITLES: Record<number, string> = {
  1: 'Novice Developer',
  5: 'Junior Developer',
  10: 'Developer',
  15: 'Senior Developer',
  20: 'Tech Lead',
  25: 'Software Architect',
  30: 'Tech Wizard'
};

interface Character {
  name: string;
  level: number;
  currentXP: number;
  requiredXP: number;
  title: string;
  totalCredits: number;
  achievements: AchievementState[];
  quests: Quest[];
  bonusDone: boolean;
  streak: number;
  recent: XpReward[];
}

interface Skill {
  id: string;
  name: string;
  level: number;
  maxLevel: number;
  description: string;
  unlocked: boolean;
  requiredCredits: number;
  coursesRequired: string[];
}

interface Skills {
  programming: Skill[];
  databases: Skill[];
  networking: Skill[];
  security: Skill[];
}

interface CharacterStore {
  character: Character;
  skills: Skills;
  /** Credit XP (20 per credit) plus the server's XP ledger */
  loadXp: (overview: XpOverview) => void;
  unlockSkill: (skillId: string) => void;
  levelUpSkill: (skillId: string) => void;
  calculateLevel: (totalXP: number) => { level: number; currentXP: number; requiredXP: number; title: string };
}

const getTitle = (level: number): string => {
  const levels = Object.keys(TITLES).map(Number).sort((a, b) => b - a);
  for (const threshold of levels) {
    if (level >= threshold) {
      return TITLES[threshold];
    }
  }
  return TITLES[1];
};

export const useCharacterStore = create<CharacterStore>((set, get) => ({
  character: {
    name: "Tech Warrior",
    level: 1,
    currentXP: 0,
    requiredXP: BASE_XP_FOR_LEVEL,
    title: TITLES[1],
    totalCredits: 0,
    achievements: [],
    quests: [],
    bonusDone: false,
    streak: 0,
    recent: [],
  },
  skills: {
    programming: [
      {
        id: "prog1",
        name: "Basic Programming",
        level: 0,
        maxLevel: 5,
        description: "Fundamental programming concepts",
        unlocked: false,
        requiredCredits: 5,
        coursesRequired: ["Programming Basics"]
      },
      {
        id: "prog2",
        name: "Advanced Algorithms",
        level: 0,
        maxLevel: 5,
        description: "Complex problem-solving techniques",
        unlocked: false,
        requiredCredits: 15,
        coursesRequired: ["Data Structures", "Advanced Algorithms"]
      }
    ],
    databases: [
      {
        id: "db1",
        name: "SQL Basics",
        level: 0,
        maxLevel: 3,
        description: "Basic database operations",
        unlocked: false,
        requiredCredits: 10,
        coursesRequired: ["Database Systems"]
      }
    ],
    networking: [
      {
        id: "net1",
        name: "Network Fundamentals",
        level: 0,
        maxLevel: 3,
        description: "Basic networking concepts",
        unlocked: false,
        requiredCredits: 10,
        coursesRequired: ["Computer Networks"]
      }
    ],
    security: [
      {
        id: "sec1",
        name: "Security Basics",
        level: 0,
        maxLevel: 3,
        description: "Fundamental security concepts",
        unlocked: false,
        requiredCredits: 10,
        coursesRequired: ["Information Security"]
      }
    ]
  },
  calculateLevel: (totalXP: number) => {
    let level = 1;
    let currentXP = totalXP;
    let requiredXP = BASE_XP_FOR_LEVEL;

    while (currentXP >= requiredXP) {
      currentXP -= requiredXP;
      level++;
      requiredXP = Math.floor(BASE_XP_FOR_LEVEL * Math.pow(XP_MULTIPLIER, level - 1));
    }

    return {
      level,
      currentXP,
      requiredXP,
      title: getTitle(level)
    };
  },
  loadXp: (overview: XpOverview) => set((state) => {
    const totalXP = overview.credits * BASE_XP_PER_CREDIT + overview.ledger_xp;
    const { level, currentXP, requiredXP, title } = get().calculateLevel(totalXP);
    return {
      character: {
        ...state.character,
        level,
        currentXP,
        requiredXP,
        title,
        totalCredits: overview.credits,
        achievements: overview.achievements,
        quests: overview.quests,
        bonusDone: overview.bonus_done,
        streak: overview.streak,
        recent: overview.recent,
      }
    };
  }),
  unlockSkill: (skillId: string) => set((state) => {
    const newSkills = { ...state.skills };
    Object.keys(newSkills).forEach((category) => {
      newSkills[category as keyof Skills] = newSkills[category as keyof Skills].map((skill) =>
        skill.id === skillId ? { ...skill, unlocked: true } : skill
      );
    });
    return { skills: newSkills };
  }),
  levelUpSkill: (skillId: string) => set((state) => {
    const newSkills = { ...state.skills };
    Object.keys(newSkills).forEach((category) => {
      newSkills[category as keyof Skills] = newSkills[category as keyof Skills].map((skill) =>
        skill.id === skillId && skill.level < skill.maxLevel
          ? { ...skill, level: skill.level + 1 }
          : skill
      );
    });
    return { skills: newSkills };
  })
}));