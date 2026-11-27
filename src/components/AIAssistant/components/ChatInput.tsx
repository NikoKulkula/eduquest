import React from 'react';
import { Send } from 'lucide-react';

interface ChatInputProps {
  input: string;
  isLoading: boolean;
  inputRef: React.RefObject<HTMLInputElement>;
  onSubmit: (e: React.FormEvent) => Promise<void>;
  onInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export const ChatInput: React.FC<ChatInputProps> = ({
  input,
  isLoading,
  inputRef,
  onSubmit,
  onInputChange,
}) => (
  <form onSubmit={onSubmit} className="p-4 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 rounded-b-lg">
    <div className="flex gap-2">
      <input
        ref={inputRef}
        type="text"
        value={input}
        onChange={onInputChange}
        placeholder="Ask about courses, prerequisites, or learning paths..."
        className="flex-1 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-4 py-2 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 placeholder-gray-500 dark:placeholder-gray-400 transition-colors duration-200"
        disabled={isLoading}
      />
      <button
        type="submit"
        disabled={isLoading || !input.trim()}
        className="bg-indigo-600 dark:bg-indigo-500 text-white rounded-lg px-4 py-2 hover:bg-indigo-700 dark:hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
      >
        <Send className="w-4 h-4" />
      </button>
    </div>
  </form>
);