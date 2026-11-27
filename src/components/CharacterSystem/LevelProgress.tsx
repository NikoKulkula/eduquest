import React from 'react';
import { motion } from 'framer-motion';

interface LevelProgressProps {
  currentXP: number;
  requiredXP: number;
}

const LevelProgress: React.FC<LevelProgressProps> = ({ currentXP, requiredXP }) => {
  const progress = (currentXP / requiredXP) * 100;

  return (
    <div className="w-full">
      <div className="flex justify-between text-sm text-gray-600 dark:text-gray-400 mb-1">
        <span>{currentXP} XP</span>
        <span>{requiredXP} XP</span>
      </div>
      <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
        <motion.div
          className="h-full bg-indigo-500 dark:bg-indigo-400"
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.5 }}
        />
      </div>
    </div>
  );
};

export default LevelProgress;