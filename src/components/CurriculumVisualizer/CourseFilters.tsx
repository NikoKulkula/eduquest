import React, { useMemo, useState } from 'react';
import { Filter, Calendar, BookOpen, ChevronLeft } from 'lucide-react';
import { Course } from '../../types/course';
import { motion, AnimatePresence } from 'framer-motion';
import { useT } from '../../i18n';

interface CourseFiltersProps {
  courses: Course[];
  selectedPeriod: number | null;
  selectedDifficulty: string | null;
  onPeriodChange: (period: number | null) => void;
  onDifficultyChange: (difficulty: string | null) => void;
}

const CourseFilters: React.FC<CourseFiltersProps> = ({
  courses,
  selectedPeriod,
  selectedDifficulty,
  onPeriodChange,
  onDifficultyChange,
}) => {
  // Starts closed so the panel doesn't cover the first courses
  const [isOpen, setIsOpen] = useState(false);
  const { t } = useT();

  // Extract unique periods from courses and sort them
  const periods = useMemo(() => {
    const uniquePeriods = new Set<number>();
    courses.forEach(course => {
      course.periods.forEach(period => uniquePeriods.add(period));
    });
    return Array.from(uniquePeriods).sort((a, b) => a - b);
  }, [courses]);

  const difficulties = ['Beginner', 'Intermediate', 'Advanced'] as const;

  return (
    <div className="absolute top-4 left-4 z-10 flex">
      <motion.div
        initial={false}
        animate={{
          width: isOpen ? 'auto' : '0px',
          opacity: isOpen ? 1 : 0,
        }}
        className="overflow-hidden rounded-l-2xl border border-r-0 border-gray-200 bg-white/95 shadow-lift backdrop-blur dark:border-gray-700 dark:bg-gray-900/95"
      >
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="p-4 space-y-4 min-w-[250px]"
            >
              <div className="flex items-center justify-between gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                <div className="flex items-center gap-2">
                  <Filter className="w-4 h-4" />
                  <span>{t('curriculum.filters')}</span>
                </div>
                {(selectedPeriod !== null || selectedDifficulty !== null) && (
                  <button
                    onClick={() => {
                      onPeriodChange(null);
                      onDifficultyChange(null);
                    }}
                    className="text-xs text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                  >
                    {t('curriculum.clearAll')}
                  </button>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                  <span className="text-sm text-gray-600 dark:text-gray-400">{t('curriculum.period')}</span>
                </div>
                <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
                  {periods.map((period) => (
                    <button
                      key={period}
                      onClick={() => onPeriodChange(selectedPeriod === period ? null : period)}
                      className={`px-3 py-1 text-sm rounded-full transition-colors ${
                        selectedPeriod === period
                          ? 'bg-indigo-600 text-white dark:bg-indigo-500'
                          : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
                      }`}
                    >
                      {period}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                  <span className="text-sm text-gray-600 dark:text-gray-400">{t('curriculum.difficulty')}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {difficulties.map((difficulty) => (
                    <button
                      key={difficulty}
                      onClick={() => onDifficultyChange(selectedDifficulty === difficulty ? null : difficulty)}
                      className={`px-3 py-1 text-sm rounded-full transition-colors ${
                        selectedDifficulty === difficulty
                          ? 'bg-indigo-600 text-white dark:bg-indigo-500'
                          : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
                      }`}
                    >
                      {t(`curriculum.level.${difficulty}`)}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`flex h-9 w-9 items-center justify-center ${isOpen ? 'rounded-r-xl' : 'rounded-xl'} border border-gray-200 bg-white shadow-lift transition-colors hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:hover:bg-gray-800`}
        aria-label={isOpen ? t('curriculum.hideFilters') : t('curriculum.showFilters')}
      >
        {isOpen ? (
          <ChevronLeft className="w-4 h-4 text-gray-600 dark:text-gray-400" />
        ) : (
          <Filter className="w-4 h-4 text-gray-600 dark:text-gray-400" />
        )}
      </button>
    </div>
  );
};

export default CourseFilters;