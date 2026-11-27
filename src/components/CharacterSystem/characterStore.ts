import { create } from 'zustand';
import { Brain, Code, Star, Trophy } from 'lucide-react';
import { ReactElement, createElement } from 'react';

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
  achievements: Achievement[];
}

interface Achievement {
  name: string;
  description: string;
  completed: boolean;
  icon: ReactElement;
  unlockedAt: number;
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
  gainExperience: (credits: number) => void;
  unlockSkill: (skillId: string) => void;
  levelUpSkill: (skillId: string) => void;
  calculateLevel: (totalXP: number) => { level: number; currentXP: number; requiredXP: number; title: string };
}

const createAchievementIcon = (Icon: typeof Brain | typeof Code | typeof Star | typeof Trophy, completed: boolean): ReactElement => 
  createElement(Icon, {
    className: `w-4 h-4 ${completed ? 'text-green-600 dark:text-green-400' : 'text-gray-600 dark:text-gray-400'}`
  });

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
    achievements: [
      {
        name: "First Steps",
        description: "Complete your first course",
        completed: false,
        icon: createAchievementIcon(Star, false),
        unlockedAt: 1
      },
      {
        name: "Knowledge Seeker",
        description: "Earn 30 credits",
        completed: false,
        icon: createAchievementIcon(Trophy, false),
        unlockedAt: 30
      },
      {
        name: "Master Student",
        description: "Reach level 10",
        completed: false,
        icon: createAchievementIcon(Brain, false),
        unlockedAt: 10
      }
    ],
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
  gainExperience: (credits: number) => set((state) => {
    const totalXP = credits * BASE_XP_PER_CREDIT;
    const { level, currentXP, requiredXP, title } = get().calculateLevel(totalXP);
    
    // Update achievements
    const achievements = state.character.achievements.map(achievement => {
      if (!achievement.completed) {
        if (
          (achievement.name === "First Steps" && credits > 0) ||
          (achievement.name === "Knowledge Seeker" && credits >= 30) ||
          (achievement.name === "Master Student" && level >= 10)
        ) {
          return { ...achievement, completed: true };
        }
      }
      return achievement;
    });

    return {
      character: {
        ...state.character,
        level,
        currentXP,
        requiredXP,
        title,
        totalCredits: credits,
        achievements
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