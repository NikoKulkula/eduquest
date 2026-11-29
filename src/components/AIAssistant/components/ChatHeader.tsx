import React from 'react';
import { Bot } from 'lucide-react';

export const ChatHeader: React.FC = () => (
  <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-4 dark:border-gray-800">
    <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white">
      <Bot className="h-5 w-5" aria-hidden="true" />
      <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-gray-900" aria-hidden="true" />
    </span>
    <div>
      <h2 className="font-display font-semibold leading-tight text-gray-900 dark:text-gray-100">EduQuest assistant</h2>
      <p className="text-xs text-gray-500 dark:text-gray-400">Local language model · your questions stay on the server</p>
    </div>
  </div>
);
