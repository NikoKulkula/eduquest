import React from 'react';
import { motion } from 'framer-motion';
import { Bot, User } from 'lucide-react';
import ReactMarkdown, { Components } from 'react-markdown';
import { Message } from '../types';
import { CodeBlock } from '../CodeBlock';

interface MessageComponentProps {
  message: Message;
}

interface CodeProps {
  className?: string;
  children?: React.ReactNode;
  inline?: boolean;
}

export const MessageComponent: React.FC<MessageComponentProps> = ({ message }) => {
  const components: Components = {
    code: ({ className, children, inline }: CodeProps) => (
      <CodeBlock className={className} inline={inline}>
        {children}
      </CodeBlock>
    ),
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      layout
      className={`flex gap-3 ${
        message.role === 'user' ? 'justify-end' : 'justify-start'
      } mb-4`}
    >
      <div
        className={`flex gap-3 max-w-[80%] ${
          message.role === 'user' ? 'flex-row-reverse' : 'flex-row'
        }`}
      >
        <div
          className={`w-8 h-8 rounded-full flex items-center justify-center ${
            message.role === 'user' 
              ? 'bg-indigo-100 dark:bg-indigo-900' 
              : 'bg-purple-100 dark:bg-purple-900'
          }`}
        >
          {message.role === 'user' ? (
            <User className="w-4 h-4 text-indigo-600 dark:text-indigo-300" />
          ) : (
            <Bot className="w-4 h-4 text-purple-600 dark:text-purple-300" />
          )}
        </div>
        <div
          className={`rounded-lg p-4 ${
            message.role === 'user'
              ? 'bg-indigo-600 text-white'
              : 'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 dark:text-gray-100'
          }`}
        >
          <ReactMarkdown components={components}>
            {message.content}
          </ReactMarkdown>
        </div>
      </div>
    </motion.div>
  );
};