import { useCalendar } from "./CalendarContext";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTrashAlt } from "@fortawesome/free-solid-svg-icons";

const EventList = () => {
  const { events, deleteEvent } = useCalendar();

  const handleDelete = (eventId: string) => {
    if (window.confirm("Are you sure you want to delete this event?")) {
      deleteEvent(eventId);
    }
  };

  return (
    <div className="event-list">
      <h2>Event List</h2>
      <ul>
        {events.map((event) => (
          <li key={event.id} className="event-item">
            <span>{new Date(event.date).toLocaleDateString()}</span> -
            <span>{event.name}</span>
            <button
              className="delete-button"
              onClick={() => handleDelete(event.id)}
            >
              <FontAwesomeIcon icon={faTrashAlt} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default EventList;