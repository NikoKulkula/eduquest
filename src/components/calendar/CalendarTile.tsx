import React from 'react';
import { Event } from './types';
import { motion } from 'framer-motion';

interface CalendarTileProps {
  date: Date;
  events: Event[];
  isSelected: boolean;
  onClick: () => void;
}

const CalendarTile: React.FC<CalendarTileProps> = ({ date, events, isSelected, onClick }) => {
  const isToday = new Date().toDateString() === date.toDateString();
  const hasEvents = events.length > 0;

  return (
    <motion.div
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className={`
        relative p-2 rounded-lg cursor-pointer
        ${isSelected ? 'bg-indigo-100 dark:bg-indigo-900' : 'hover:bg-gray-100 dark:hover:bg-gray-700'}
        ${isToday ? 'border-2 border-indigo-500 dark:border-indigo-400' : ''}
      `}
    >
      <span className={`
        text-sm font-medium
        ${isToday ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-700 dark:text-gray-300'}
      `}>
        {date.getDate()}
      </span>
      
      {hasEvents && (
        <div className="absolute bottom-1 left-1/2 transform -translate-x-1/2 flex gap-1">
          {events.slice(0, 3).map((event) => (
            <div
              key={event.id}
              className={`w-1.5 h-1.5 rounded-full ${
                event.type === 'deadline' ? 'bg-red-500' :
                event.type === 'exam' ? 'bg-purple-500' :
                event.type === 'assignment' ? 'bg-blue-500' :
                'bg-gray-500'
              }`}
            />
          ))}
          {events.length > 3 && (
            <span className="text-xs text-gray-500 dark:text-gray-400">+{events.length - 3}</span>
          )}
        </div>
      )}
    </motion.div>
  );
};

export default CalendarTile;