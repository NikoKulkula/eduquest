import React from 'react';
import { Handle, Position } from 'reactflow';
import { BookOpen, Clock, Trophy, CheckCircle, Users } from 'lucide-react';
import { CourseSummary, ratingTone } from '../../services/reviewsApi';
import { useT } from '../../i18n';

interface CourseNodeProps {
  data: {
    label: string;
    credits: number;
    duration: string;
    difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
    href: string;
    isCompleted?: boolean;
    standalone?: boolean;
    /** Average student ratings, when the course has reviews */
    review?: CourseSummary;
  };
}

const CourseNode: React.FC<CourseNodeProps> = ({ data }) => {
  const { t, formatNumber } = useT();
  const difficultyColor = {
    Beginner: 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200',
    Intermediate: 'bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200',
    Advanced: 'bg-rose-100 dark:bg-rose-500/15 text-rose-800 dark:text-rose-200',
  }[data.difficulty];

  return (
    <div 
      className={`w-[220px] cursor-pointer rounded-2xl border p-4 shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift
        ${data.isCompleted
          ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-500/40 dark:bg-emerald-950'
          : 'border-gray-200 bg-white hover:border-indigo-300 dark:border-gray-700 dark:bg-gray-800 dark:hover:border-indigo-500/50'}`}
    >
      {!data.standalone && <Handle type="target" position={Position.Top} className="w-3 h-3 !bg-gray-400 dark:!bg-gray-600" />}
      
      <div className="flex flex-col gap-2">
        <div className="flex justify-between items-start">
          <h3 className="line-clamp-2 font-semibold leading-snug text-gray-800 dark:text-gray-100" title={data.label}>{data.label}</h3>
          {data.isCompleted && (
            <CheckCircle className="w-5 h-5 text-emerald-500 dark:text-emerald-400 ml-2 flex-shrink-0" aria-label={t('curriculum.completed')} />
          )}
        </div>
        
        <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
          <Trophy className="w-4 h-4" />
          <span>{t('common.ects', { n: data.credits })}</span>
        </div>
        
        <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
          <Clock className="w-4 h-4" />
          <span>{data.duration}</span>
        </div>
        
        {data.review ? (
          // Real ratings from students who completed the course
          <span className={`chip w-fit ${ratingTone(data.review.difficulty)}`} title={t('curriculum.workloadTitle', { n: data.review.workload })}>
            <Users className="w-3 h-3" />
            {t('curriculum.difficultyChip', { n: formatNumber(data.review.difficulty, 1), count: data.review.count })}
          </span>
        ) : (
          // No reviews yet: a rough guess from the credits, labelled as such
          <span className={`chip w-fit ${difficultyColor}`} title={t('curriculum.estimatedTitle')}>
            <BookOpen className="w-3 h-3" />
            {t('curriculum.estimated', { level: t(`curriculum.level.${data.difficulty}`) })}
          </span>
        )}
      </div>
      
      {!data.standalone && <Handle type="source" position={Position.Bottom} className="w-3 h-3 !bg-gray-400 dark:!bg-gray-600" />}
    </div>
  );
};

export default CourseNode;