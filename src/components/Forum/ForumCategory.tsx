import React from 'react';
import { MessageSquare, Users, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ForumCategory as ForumCategoryType } from './types';

type ForumCategoryProps = ForumCategoryType;

const ForumCategory: React.FC<ForumCategoryProps> = ({
  id,
  title,
  description,
  topicsCount,
  postsCount,
  lastPost,
}) => {
  return (
    <Link
      to={`/forum/category/${id}`}
      className="block bg-white dark:bg-gray-800 rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200 border border-gray-200 dark:border-gray-700"
    >
      <div className="p-4">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{title}</h3>
            </div>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{description}</p>
          </div>
          <ChevronRight className="w-5 h-5 text-gray-400 dark:text-gray-500" />
        </div>
        
        <div className="mt-4 flex items-center justify-between text-sm">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1 text-gray-600 dark:text-gray-400">
              <MessageSquare className="w-4 h-4" />
              <span>{topicsCount} topics</span>
            </div>
            <div className="flex items-center gap-1 text-gray-600 dark:text-gray-400">
              <Users className="w-4 h-4" />
              <span>{postsCount} posts</span>
            </div>
          </div>
          
          {lastPost && (
            <div className="text-right text-gray-500 dark:text-gray-400">
              <div className="text-xs">Last post by {lastPost.author}</div>
              <div className="text-xs">{lastPost.date}</div>
            </div>
          )}
        </div>
      </div>
    </Link>
  );
};

export default ForumCategory;