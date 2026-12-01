import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bot } from 'lucide-react';
import { Message } from '../types';
import { MessageComponent } from './MessageComponent';
import { useT } from '../../../i18n';

interface MessageListProps {
  messages: Message[];
  isLoading: boolean;
  messagesEndRef: React.RefObject<HTMLDivElement>;
}

export const MessageList: React.FC<MessageListProps> = ({ messages, isLoading, messagesEndRef }) => {
  const { t } = useT();
  return (
  <div className="flex-1 space-y-4 overflow-y-auto scroll-smooth px-4 py-5 sm:px-5" aria-live="polite">
    <AnimatePresence initial={false} mode="popLayout">
      {messages.map((message, index) => (
        <MessageComponent key={index} index={index} message={message} />
      ))}
      {isLoading && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="flex items-center gap-3"
          layout
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-100 text-violet-600 dark:bg-violet-500/20 dark:text-violet-300">
            <Bot className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="flex items-center gap-1 rounded-2xl rounded-bl-md bg-gray-100 px-4 py-3 dark:bg-gray-800" aria-label={t('assistant.thinking')}>
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="h-1.5 w-1.5 animate-bounce rounded-full bg-gray-400"
                style={{ animationDelay: `${i * 0.15}s` }}
              />
            ))}
          </span>
        </motion.div>
      )}
    </AnimatePresence>
    <div ref={messagesEndRef} />
  </div>
  );
};
