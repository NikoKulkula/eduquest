import React from 'react';
import { motion } from 'framer-motion';
import { Bot } from 'lucide-react';
import ReactMarkdown, { Components } from 'react-markdown';
import { Message } from '../types';
import { CodeBlock } from '../CodeBlock';
import { ProposalActions } from './ProposalActions';
import { useT } from '../../../i18n';

interface MessageComponentProps {
  message: Message;
  index: number;
}

interface CodeProps {
  className?: string;
  children?: React.ReactNode;
  inline?: boolean;
}

export const MessageComponent: React.FC<MessageComponentProps> = ({ message, index }) => {
  const components: Components = {
    code: ({ className, children, inline }: CodeProps) => (
      <CodeBlock className={className} inline={inline}>
        {children}
      </CodeBlock>
    ),
  };

  const { t } = useT();
  const isUser = message.role === 'user';

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      layout
      className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
    >
      {!isUser && (
        <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-600 dark:bg-violet-500/20 dark:text-violet-300">
          <Bot className="h-4 w-4" aria-hidden="true" />
        </span>
      )}
      <div
        className={`chat-md max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[75%] ${
          isUser
            ? 'rounded-br-md bg-indigo-600 text-white dark:bg-indigo-500'
            : 'rounded-bl-md bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100'
        }`}
      >
        <ReactMarkdown components={components}>
          {message.greeting ? t('assistant.greeting') : message.content}
        </ReactMarkdown>
        {message.proposal && <ProposalActions index={index} proposal={message.proposal} />}
      </div>
    </motion.div>
  );
};
