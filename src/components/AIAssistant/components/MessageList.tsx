import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { Message } from '../types';
import { MessageComponent } from './MessageComponent';

interface MessageListProps {
  messages: Message[];
  isLoading: boolean;
  messagesEndRef: React.RefObject<HTMLDivElement>;
}

export const MessageList: React.FC<MessageListProps> = ({ messages, isLoading, messagesEndRef }) => (
  <div className="flex-1 overflow-y-auto p-4 space-y-4 scroll-smooth">
    <AnimatePresence initial={false} mode="popLayout">
      {messages.map((message, index) => (
        <MessageComponent key={index} message={message} />
      ))}
      {isLoading && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="flex items-center gap-2 text-gray-500 dark:text-gray-400"
          layout
        >
          <Loader2 className="w-4 h-4 animate-spin" />
          Thinking...
        </motion.div>
      )}
    </AnimatePresence>
    <div ref={messagesEndRef} />
  </div>
);