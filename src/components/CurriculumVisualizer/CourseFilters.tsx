import React, { useMemo, useState } from 'react';
import { Filter, Calendar, BookOpen, ChevronLeft, ChevronRight } from 'lucide-react';
import { Course } from '../../types/course';
import { motion, AnimatePresence } from 'framer-motion';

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
  const [isOpen, setIsOpen] = useState(true);

  // Extract unique periods from courses and sort them
  const periods = useMemo(() => {
    const uniquePeriods = new Set<number>();
    courses.forEach(course => {
      course.periods.forEach(period => uniquePeriods.add(period));
    });
    return Array.from(uniquePeriods).sort((a, b) => a - b);
  }, [courses]);

  const difficulties = ['Beginner', 'Intermediate', 'Advanced'];

  return (
    <div className="absolute top-4 left-4 z-10 flex">
      <motion.div
        initial={false}
        animate={{
          width: isOpen ? 'auto' : '0px',
          opacity: isOpen ? 1 : 0,
        }}
        className="bg-white dark:bg-gray-800 rounded-l-lg shadow-lg overflow-hidden"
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
                  <span>Filters</span>
                </div>
                {(selectedPeriod !== null || selectedDifficulty !== null) && (
                  <button
                    onClick={() => {
                      onPeriodChange(null);
                      onDifficultyChange(null);
                    }}
                    className="text-xs text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                  >
                    Clear all
                  </button>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                  <span className="text-sm text-gray-600 dark:text-gray-400">Period:</span>
                </div>
                <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
                  {periods.map((period) => (
                    <button
                      key={period}
                      onClick={() => onPeriodChange(selectedPeriod === period ? null : period)}
                      className={`px-3 py-1 text-sm rounded-full transition-colors ${
                        selectedPeriod === period
                          ? 'bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-300'
                          : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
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
                  <span className="text-sm text-gray-600 dark:text-gray-400">Difficulty:</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {difficulties.map((difficulty) => (
                    <button
                      key={difficulty}
                      onClick={() => onDifficultyChange(selectedDifficulty === difficulty ? null : difficulty)}
                      className={`px-3 py-1 text-sm rounded-full transition-colors ${
                        selectedDifficulty === difficulty
                          ? 'bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-300'
                          : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                      }`}
                    >
                      {difficulty}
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
        className="flex items-center justify-center w-8 h-8 bg-white dark:bg-gray-800 shadow-lg rounded-r-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
      >
        {isOpen ? (
          <ChevronLeft className="w-4 h-4 text-gray-600 dark:text-gray-400" />
        ) : (
          <ChevronRight className="w-4 h-4 text-gray-600 dark:text-gray-400" />
        )}
      </button>
    </div>
  );
};

export default CourseFilters;