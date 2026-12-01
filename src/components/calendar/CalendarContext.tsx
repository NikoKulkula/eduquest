import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { Event, NewEvent, CalendarContextType } from './types';
import { isSameDay } from './utils/dateUtils';
import { calendarApi } from '../../services/calendarApi';
import { MessageKey, translate } from '../../i18n';

const CalendarContext = createContext<CalendarContextType | undefined>(undefined);

export const CalendarProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load the user's saved events, and again when the chat assistant adds one
  useEffect(() => {
    const load = () =>
      calendarApi
        .list()
        .then(setEvents)
        .catch(() => setError(translate('calendar.loadFailed')))
        .finally(() => setLoading(false));
    load();
    window.addEventListener('calendar-changed', load);
    return () => window.removeEventListener('calendar-changed', load);
  }, []);

  // Each change is saved first and only then shown, so the UI never shows unsaved data
  const run = useCallback(async (action: () => Promise<void>, failKey: MessageKey) => {
    setError(null);
    try {
      await action();
    } catch {
      const message = translate(failKey);
      setError(message);
      throw new Error(message);
    }
  }, []);

  const addEvent = useCallback((newEvent: NewEvent) => run(async () => {
    const saved = await calendarApi.create(newEvent);
    setEvents(prev => [...prev, saved]);
  }, 'calendar.saveFailed'), [run]);

  const deleteEvent = useCallback((id: string) => run(async () => {
    await calendarApi.remove(id);
    setEvents(prev => prev.filter(event => event.id !== id));
  }, 'calendar.deleteFailed'), [run]);

  const editEvent = useCallback((id: string, updatedEvent: Event) => run(async () => {
    const saved = await calendarApi.update({ ...updatedEvent, id });
    setEvents(prev => prev.map(event => event.id === id ? saved : event));
  }, 'calendar.updateFailed'), [run]);

  const toggleEventCompletion = useCallback((id: string) => {
    const event = events.find(e => e.id === id);
    if (!event) return Promise.resolve();
    return editEvent(id, { ...event, completed: !event.completed });
  }, [events, editEvent]);

  const hasEventOnDate = useCallback((date: Date) => {
    return events.some(event => isSameDay(event.date, date));
  }, [events]);

  const getEventsForDate = useCallback((date: Date) => {
    return events.filter(event => isSameDay(event.date, date));
  }, [events]);

  const value = {
    events,
    loading,
    error,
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
