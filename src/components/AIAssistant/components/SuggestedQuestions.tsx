import React from 'react';
import { Sparkles } from 'lucide-react';
import { MessageKey, useT } from '../../../i18n';

interface SuggestedQuestionsProps {
  onSelectQuestion: (question: string) => void;
}

export const suggestedQuestions: MessageKey[] = ['assistant.q1', 'assistant.q2', 'assistant.q3', 'assistant.q4'];

export const SuggestedQuestions: React.FC<SuggestedQuestionsProps> = ({ onSelectQuestion }) => {
  const { t } = useT();
  return (
  <div className="px-4 pb-1 sm:px-5">
    <p className="stat-label mb-2">{t('assistant.tryAsking')}</p>
    <div className="flex flex-wrap gap-2">
      {suggestedQuestions.map((key) => t(key)).map((question) => (
        <button
          key={question}
          onClick={() => onSelectQuestion(question)}
          className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-left text-xs font-medium text-gray-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-200"
        >
          <Sparkles className="h-3 w-3 text-indigo-500" aria-hidden="true" />
          {question}
        </button>
      ))}
    </div>
  </div>
  );
};
