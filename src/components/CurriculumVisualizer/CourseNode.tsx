import React from 'react';
import { Handle, Position } from 'reactflow';
import { BookOpen, Clock, Trophy, CheckCircle } from 'lucide-react';

interface CourseNodeProps {
  data: {
    label: string;
    credits: number;
    duration: string;
    difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
    href: string;
    isCompleted?: boolean;
  };
}

const CourseNode: React.FC<CourseNodeProps> = ({ data }) => {
  const difficultyColor = {
    Beginner: 'bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200',
    Intermediate: 'bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-200',
    Advanced: 'bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200',
  }[data.difficulty];

  const handleClick = () => {
    if (data.href) {
      window.open(data.href, '_blank');
    }
  };

  return (
    <div 
      className={`bg-white dark:bg-gray-800 rounded-lg shadow-lg p-4 border-2 
        ${data.isCompleted 
          ? 'border-green-500 dark:border-green-600' 
          : 'border-gray-200 dark:border-gray-700'} 
        min-w-[200px] cursor-pointer hover:shadow-xl transition-shadow duration-200
        ${data.isCompleted ? 'bg-green-50 dark:bg-green-900/20' : ''}`}
      onClick={handleClick}
    >
      <Handle type="target" position={Position.Top} className="w-3 h-3 !bg-gray-400 dark:!bg-gray-600" />
      
      <div className="flex flex-col gap-2">
        <div className="flex justify-between items-start">
          <h3 className="font-semibold text-gray-800 dark:text-gray-100">{data.label}</h3>
          {data.isCompleted && (
            <CheckCircle className="w-5 h-5 text-green-500 dark:text-green-400 ml-2 flex-shrink-0" />
          )}
        </div>
        
        <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
          <Trophy className="w-4 h-4" />
          <span>{data.credits} ECTS</span>
        </div>
        
        <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
          <Clock className="w-4 h-4" />
          <span>{data.duration}</span>
        </div>
        
        <span className={`text-xs px-2 py-1 rounded-full ${difficultyColor} inline-flex items-center gap-1`}>
          <BookOpen className="w-3 h-3" />
          {data.difficulty}
        </span>
      </div>
      
      <Handle type="source" position={Position.Bottom} className="w-3 h-3 !bg-gray-400 dark:!bg-gray-600" />
    </div>
  );
};

export default CourseNode;