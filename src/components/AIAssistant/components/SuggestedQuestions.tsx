import React from 'react';
import { BookOpen } from 'lucide-react';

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
  <div className="p-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800">
    <h3 className="text-sm font-medium text-gray-900 dark:text-gray-100 mb-2">
      Suggested Questions
    </h3>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {suggestedQuestions.map((question, index) => (
        <button
          key={index}
          onClick={() => onSelectQuestion(question)}
          className="text-left text-sm p-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition-colors"
        >
          <BookOpen className="w-4 h-4 inline-block mr-2 text-indigo-500 dark:text-indigo-400" />
          {question}
        </button>
      ))}
    </div>
  </div>
);