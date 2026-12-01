import React from 'react';
import { motion } from 'framer-motion';
import { Lock } from 'lucide-react';
import { MessageKey, useT } from '../../i18n';

interface Skill {
  id: string;
  name: string;
  level: number;
  maxLevel: number;
  description: string;
  unlocked: boolean;
  requiredCredits: number;
}

interface SkillTreeProps {
  skills: Skill[];
  icon: React.ReactNode;
  title: string;
  totalCredits: number;
}

const SkillTree: React.FC<SkillTreeProps> = ({ skills, icon, title, totalCredits }) => {
  const { t } = useT();
  // Skills are defined in English in the store; known ids have translations
  const text = (key: string, fallback: string) => {
    const translated = t(key as MessageKey);
    return translated === key ? fallback : translated;
  };
  return (
    <motion.div
      className="card-muted"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <div className="mb-4 flex items-center gap-2.5">
        <div className="rounded-xl bg-indigo-100 p-2 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
          {icon}
        </div>
        <h4 className="font-semibold text-gray-900 dark:text-gray-100">{title}</h4>
      </div>

      <div className="space-y-4">
        {skills.map((skill) => {
          const isLocked = !skill.unlocked && totalCredits < skill.requiredCredits;

          return (
            <div key={skill.id}>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className={`text-sm font-medium ${isLocked ? 'text-gray-500 dark:text-gray-400' : 'text-gray-900 dark:text-gray-100'}`}>
                  {text(`character.skill.${skill.id}`, skill.name)}
                </span>
                <span className="text-xs tabular-nums text-gray-500 dark:text-gray-400">
                  {skill.level}/{skill.maxLevel}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                <motion.div
                  className={`h-full rounded-full ${isLocked ? 'bg-gray-400 dark:bg-gray-500' : 'bg-indigo-500 dark:bg-indigo-400'}`}
                  initial={{ width: 0 }}
                  animate={{ width: `${(skill.level / skill.maxLevel) * 100}%` }}
                  transition={{ duration: 0.5 }}
                />
              </div>
              {isLocked ? (
                <p className="mt-1 flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                  <Lock className="h-3 w-3" /> {t('character.unlocksAt', { n: skill.requiredCredits })}
                </p>
              ) : (
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{text(`character.skill.${skill.id}.desc`, skill.description)}</p>
              )}
            </div>
          );
        })}
      </div>
    </motion.div>
  );
};

export default SkillTree;
