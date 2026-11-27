import React from 'react';
import { Sparkles } from 'lucide-react';

interface SuggestedQuestionsProps {
  onSelectQuestion: (question: string) => void;
}

export const suggestedQuestions = [
  "What courses should I take next?",
  "What career paths align with my completed courses?",
  "What skills am I missing for becoming a full-stack developer?",
  "Which advanced courses am I qualified to take?",
];

export const SuggestedQuestions: React.FC<SuggestedQuestionsProps> = ({ onSelectQuestion }) => (
  <div className="px-4 pb-1 sm:px-5">
    <p className="stat-label mb-2">Try asking</p>
    <div className="flex flex-wrap gap-2">
      {suggestedQuestions.map((question) => (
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
