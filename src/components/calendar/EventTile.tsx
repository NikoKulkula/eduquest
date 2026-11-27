import React from 'react';
import { Event } from './types';
import { CheckCircle, Circle } from 'lucide-react';
import { getEventColor } from './utils/eventUtils';

interface EventTileProps {
  event: Event;
  onClick: () => void;
}

const EventTile: React.FC<EventTileProps> = ({ event, onClick }) => {
  return (
    <div
      onClick={onClick}
      className={`flex items-center gap-2 p-2 rounded-md cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors ${
        event.completed ? 'opacity-75' : ''
      }`}
    >
      <div className={`w-2 h-2 rounded-full ${getEventColor(event.type)}`} />
      <span className="flex-1 text-sm truncate">{event.name}</span>
      {event.completed ? (
        <CheckCircle className="w-4 h-4 text-green-500" />
      ) : (
        <Circle className="w-4 h-4 text-gray-400" />
      )}
    </div>
  );
};

export default EventTile;