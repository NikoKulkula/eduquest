import React from 'react';
import { Bot } from 'lucide-react';

export const ChatHeader: React.FC = () => (
  <div className="flex items-center gap-2 p-4 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 rounded-t-lg">
    <Bot className="w-5 h-5 text-purple-600 dark:text-purple-400" />
    <h2 className="font-semibold text-gray-900 dark:text-gray-100">AI Course Assistant</h2>
  </div>
);