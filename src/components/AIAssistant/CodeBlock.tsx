import React from 'react';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { tomorrow, oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { useTheme } from '../../hooks/useTheme';

interface CodeBlockProps {
  inline?: boolean;
  className?: string;
  children: React.ReactNode;
}

export const CodeBlock: React.FC<CodeBlockProps> = ({ inline, className, children }) => {
  const { isDarkMode } = useTheme();
  const match = /language-(\w+)/.exec(className || '');
  const language = match ? match[1] : '';

  if (inline) {
    return (
      <code className={className}>
        {children}
      </code>
    );
  }

  return (
    <div>
      <SyntaxHighlighter
        language={language}
        style={isDarkMode ? tomorrow : oneLight}
        customStyle={{
          margin: '1em 0',
          padding: '1em',
          borderRadius: '0.5rem',
          background: isDarkMode ? '#1e1e1e' : '#f5f5f5',
        }}
        PreTag="div"
      >
        {String(children).replace(/\n$/, '')}
      </SyntaxHighlighter>
    </div>
  );
};

