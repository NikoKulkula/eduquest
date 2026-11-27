import React, { useEffect } from 'react';
import { useAIChat } from './hooks/useAIChat';
import { ChatHeader } from './components/ChatHeader';
import { MessageList } from './components/MessageList';
import { SuggestedQuestions } from './components/SuggestedQuestions';
import { ChatInput } from './components/ChatInput';

const AIChat: React.FC = () => {
  const {
    input,
    setInput,
    messagesEndRef,
    inputRef,
    messages,
    isLoading,
    completedCourses,
    setCompletedCourses,
    scrollToBottom,
    handleSubmit,
  } = useAIChat();

  useEffect(() => {
    if (completedCourses.length > 0) {
      setCompletedCourses(completedCourses);
    }
  }, [completedCourses, setCompletedCourses]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  return (
    <div className="flex flex-col h-[600px] bg-gray-50 dark:bg-gray-900 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700">
      <ChatHeader />
      <MessageList
        messages={messages}
        isLoading={isLoading}
        messagesEndRef={messagesEndRef}
      />
      {messages.length === 1 && (
        <SuggestedQuestions
          onSelectQuestion={(question) => {
            setInput(question);
            inputRef.current?.focus();
          }}
        />
      )}
      <ChatInput
        input={input}
        isLoading={isLoading}
        inputRef={inputRef}
        onSubmit={handleSubmit}
        onInputChange={(e) => setInput(e.target.value)}
      />
    </div>
  );
};

export default AIChat;