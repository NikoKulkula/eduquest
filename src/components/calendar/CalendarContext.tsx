import React, { createContext, useContext, useState, useCallback } from 'react';
import { Event, CalendarContextType } from './types';
import { isSameDay } from './utils/dateUtils';

const CalendarContext = createContext<CalendarContextType | undefined>(undefined);

export const CalendarProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [events, setEvents] = useState<Event[]>([]);

  const addEvent = useCallback((newEvent: Event) => {
    setEvents(prev => [...prev, newEvent]);
  }, []);

  const deleteEvent = useCallback((id: string) => {
    setEvents(prev => prev.filter(event => event.id !== id));
  }, []);

  const editEvent = useCallback((id: string, updatedEvent: Event) => {
    setEvents(prev => prev.map(event => event.id === id ? updatedEvent : event));
  }, []);

  const toggleEventCompletion = useCallback((id: string) => {
    setEvents(prev => prev.map(event => 
      event.id === id ? { ...event, completed: !event.completed } : event
    ));
  }, []);

  const hasEventOnDate = useCallback((date: Date) => {
    return events.some(event => isSameDay(new Date(event.date), date));
  }, [events]);

  const getEventsForDate = useCallback((date: Date) => {
    return events.filter(event => isSameDay(new Date(event.date), date));
  }, [events]);

  const value = {
    events,
    addEvent,
    deleteEvent,
    editEvent,
    toggleEventCompletion,
    hasEventOnDate,
    getEventsForDate,
  };

  return (
    <CalendarContext.Provider value={value}>
      {children}
    </CalendarContext.Provider>
  );
};

export const useCalendar = () => {
  const context = useContext(CalendarContext);
  if (!context) {
    throw new Error('useCalendar must be used within a CalendarProvider');
  }
  return context;
};