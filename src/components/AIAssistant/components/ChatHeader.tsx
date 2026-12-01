import React from 'react';
import { Bot } from 'lucide-react';
import { useT } from '../../../i18n';

export const ChatHeader: React.FC = () => {
  const { t } = useT();
  return (
  <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-4 dark:border-gray-800">
    <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white">
      <Bot className="h-5 w-5" aria-hidden="true" />
      <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-gray-900" aria-hidden="true" />
    </span>
    <div>
      <h2 className="font-display font-semibold leading-tight text-gray-900 dark:text-gray-100">{t('assistant.headerTitle')}</h2>
      <p className="text-xs text-gray-500 dark:text-gray-400">{t('assistant.headerText')}</p>
    </div>
  </div>
  );
};
