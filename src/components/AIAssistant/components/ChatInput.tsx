import React from 'react';
import { ArrowUp } from 'lucide-react';
import { useT } from '../../../i18n';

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
}) => {
  const { t } = useT();
  return (
  <form onSubmit={onSubmit} className="border-t border-gray-100 p-3 dark:border-gray-800 sm:p-4">
    <div className="flex items-center gap-2 rounded-2xl border border-gray-200 bg-gray-50 p-1.5 pl-4 transition-colors focus-within:border-indigo-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-indigo-500/15 dark:border-gray-700 dark:bg-gray-950/60 dark:focus-within:border-indigo-400">
      <input
        ref={inputRef}
        type="text"
        value={input}
        onChange={onInputChange}
        placeholder={t('assistant.placeholder')}
        aria-label={t('assistant.message')}
        className="min-w-0 flex-1 bg-transparent py-1.5 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 dark:text-gray-100"
        disabled={isLoading}
      />
      <button
        type="submit"
        disabled={isLoading || !input.trim()}
        aria-label={t('assistant.send')}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition-all hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-gray-300 dark:bg-indigo-500 dark:hover:bg-indigo-400 dark:disabled:bg-gray-700"
      >
        <ArrowUp className="h-4 w-4" />
      </button>
    </div>
  </form>
  );
};
