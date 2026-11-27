import React from 'react';
import { motion } from 'framer-motion';
import { Lock } from 'lucide-react';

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
  return (
    <motion.div
      className="bg-gray-50 dark:bg-gray-700 p-4 rounded-lg"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <div className="flex items-center space-x-2 mb-4">
        <div className="p-2 bg-indigo-100 dark:bg-indigo-900 rounded-lg">
          {icon}
        </div>
        <h4 className="font-semibold text-gray-800 dark:text-gray-100">{title}</h4>
      </div>

      <div className="space-y-4">
        {skills.map((skill) => {
          const isLocked = !skill.unlocked && totalCredits < skill.requiredCredits;
          
          return (
            <div key={skill.id} className="relative">
              <div className="flex justify-between items-center mb-1">
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-medium text-gray-800 dark:text-gray-100">
                    {skill.name}
                  </span>
                  {isLocked && (
                    <div className="flex items-center text-xs text-gray-500 dark:text-gray-400">
                      <Lock className="w-3 h-3 mr-1" />
                      <span>Requires {skill.requiredCredits} credits</span>
                    </div>
                  )}
                </div>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  Level {skill.level}/{skill.maxLevel}
                </span>
              </div>
              <div className="h-2 bg-gray-200 dark:bg-gray-600 rounded-full overflow-hidden">
                <motion.div
                  className={`h-full ${
                    isLocked
                      ? 'bg-gray-400 dark:bg-gray-500'
                      : 'bg-indigo-500 dark:bg-indigo-400'
                  }`}
                  initial={{ width: 0 }}
                  animate={{ width: `${(skill.level / skill.maxLevel) * 100}%` }}
                  transition={{ duration: 0.5 }}
                />
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{skill.description}</p>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
};

export default SkillTree;