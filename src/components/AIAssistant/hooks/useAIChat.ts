import { useCallback, useRef, useState } from 'react';
import { useAIStore } from '../store';
import { useCompletedCourses } from '../../../hooks/useCompletedCourses';

export const useAIChat = () => {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { messages, isLoading, sendMessage, setCompletedCourses } = useAIStore();
  const { completedCourses } = useCompletedCourses();

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput('');
    await sendMessage(userMessage);
  };

  return {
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
  };
};