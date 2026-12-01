import React from 'react';
import { motion } from 'framer-motion';
import { useT } from '../../i18n';

interface LevelProgressProps {
  currentXP: number;
  requiredXP: number;
  level?: number;
}

const LevelProgress: React.FC<LevelProgressProps> = ({ currentXP, requiredXP, level }) => {
  const { t } = useT();
  const progress = requiredXP > 0 ? Math.min(100, (currentXP / requiredXP) * 100) : 0;

  return (
    <div className="w-full">
      <div className="mb-2 flex items-baseline justify-between text-sm">
        <span className="font-semibold text-gray-900 dark:text-gray-100">
          {currentXP} <span className="font-normal text-gray-500 dark:text-gray-400">/ {requiredXP} XP</span>
        </span>
        {level !== undefined && (
          <span className="text-gray-500 dark:text-gray-400">{t('character.xpToLevel', { xp: requiredXP - currentXP, level: level + 1 })}</span>
        )}
      </div>
      <div
        className="h-3 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={requiredXP}
        aria-valuenow={currentXP}
        aria-label={t('character.xpLabel')}
      >
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500"
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
        />
      </div>
    </div>
  );
};

export default LevelProgress;
