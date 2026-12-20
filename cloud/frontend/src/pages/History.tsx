import { useMemo, useState } from "react";
import {
  Activity,
  Car,
  DoorOpen,
  Clock,
  Search,
  ChevronLeft,
  ChevronRight,
  Filter,
} from "lucide-react";

type EventType =
  | "OCCUPIED"
  | "FREE"
  | "BARRIER_OPENED"
  | "BARRIER_CLOSED";

type HistoryEvent = {
  id: number;
  timestamp: string;
  type: EventType;
  place: string;
  previousState: string;
  newState: string;
  source: string;
};

const mockEvents: HistoryEvent[] = [
  {
    id: 1,
    timestamp: "2026-12-20 14:32:18",
    type: "OCCUPIED",
    place: "Place 1",
    previousState: "FREE",
    newState: "OCCUPIED",
    source: "ESP32 - PC1",
  },
  {
    id: 2,
    timestamp: "2026-12-20 14:28:45",
    type: "BARRIER_OPENED",
    place: "Main Entrance",
    previousState: "CLOSED",
    newState: "OPEN",
    source: "Fog Server",
  },
  {
    id: 3,
    timestamp: "2026-12-20 14:25:10",
    type: "FREE",
    place: "Place 2",
    previousState: "OCCUPIED",
    newState: "FREE",
    source: "ESP32 - PC2",
  },
  {
    id: 4,
    timestamp: "2026-12-20 14:20:33",
    type: "BARRIER_CLOSED",
    place: "Main Entrance",
    previousState: "OPEN",
    newState: "CLOSED",
    source: "Fog Server",
  },
  {
    id: 5,
    timestamp: "2026-12-20 13:58:12",
    type: "OCCUPIED",
    place: "Place 2",
    previousState: "FREE",
    newState: "OCCUPIED",
    source: "ESP32 - PC2",
  },
  {
    id: 6,
    timestamp: "2026-12-20 13:45:07",
    type: "FREE",
    place: "Place 1",
    previousState: "OCCUPIED",
    newState: "FREE",
    source: "ESP32 - PC1",
  },
  {
    id: 7,
    timestamp: "2026-12-20 13:30:22",
    type: "BARRIER_OPENED",
    place: "Main Entrance",
    previousState: "CLOSED",
    newState: "OPEN",
    source: "Fog Server",
  },
  {
    id: 8,
    timestamp: "2026-12-20 13:15:41",
    type: "OCCUPIED",
    place: "Place 1",
    previousState: "FREE",
    newState: "OCCUPIED",
    source: "ESP32 - PC1",
  },
  {
    id: 9,
    timestamp: "2026-12-20 12:50:09",
    type: "BARRIER_CLOSED",
    place: "Main Entrance",
    previousState: "OPEN",
    newState: "CLOSED",
    source: "Fog Server",
  },
  {
    id: 10,
    timestamp: "2026-12-20 12:35:26",
    type: "FREE",
    place: "Place 2",
    previousState: "OCCUPIED",
    newState: "FREE",
    source: "ESP32 - PC2",
  },
  {
    id: 11,
    timestamp: "2026-12-19 18:42:15",
    type: "OCCUPIED",
    place: "Place 2",
    previousState: "FREE",
    newState: "OCCUPIED",
    source: "ESP32 - PC2",
  },
  {
    id: 12,
    timestamp: "2026-12-19 17:20:08",
    type: "BARRIER_OPENED",
    place: "Main Entrance",
    previousState: "CLOSED",
    newState: "OPEN",
    source: "Fog Server",
  },
];

const ITEMS_PER_PAGE = 6;

function getEventLabel(type: EventType) {
  const labels: Record<EventType, string> = {
    OCCUPIED: "Place Occupied",
    FREE: "Place Available",
    BARRIER_OPENED: "Barrier Opened",
    BARRIER_CLOSED: "Barrier Closed",
  };

  return labels[type];
}

export default function History() {
  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState("ALL");
  const [placeFilter, setPlaceFilter] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);

  const filteredEvents = useMemo(() => {
    return mockEvents.filter((event) => {
      const matchesSearch =
        event.source.toLowerCase().includes(search.toLowerCase()) ||
        event.place.toLowerCase().includes(search.toLowerCase()) ||
        getEventLabel(event.type).toLowerCase().includes(search.toLowerCase());

      const matchesType =
        eventFilter === "ALL" || event.type === eventFilter;

      const matchesPlace =
        placeFilter === "ALL" || event.place === placeFilter;

      return matchesSearch && matchesType && matchesPlace;
    });
  }, [search, eventFilter, placeFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredEvents.length / ITEMS_PER_PAGE),
  );

  const paginatedEvents = filteredEvents.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE,
  );

  const occupiedCount = mockEvents.filter(
    (event) => event.type === "OCCUPIED",
  ).length;

  const availableCount = mockEvents.filter(
    (event) => event.type === "FREE",
  ).length;

  const barrierCount = mockEvents.filter(
    (event) => event.type === "BARRIER_OPENED",
  ).length;

  return (
    <div className="history-page">
      <div className="page-heading">
        <div>
          <h2>IoT History</h2>
          <p>Monitor and explore historical parking and barrier events.</p>
        </div>

        <span className="demo-badge">DEMO DATA</span>
      </div>

      <div className="history-stats">
        <div className="history-stat-card">
          <div className="history-stat-icon blue">
            <Activity size={21} />
          </div>
          <div>
            <p>Total Events</p>
            <h3>{mockEvents.length}</h3>
            <span>Recorded events</span>
          </div>
        </div>

        <div className="history-stat-card">
          <div className="history-stat-icon orange">
            <Car size={21} />
          </div>
          <div>
            <p>Occupancy Changes</p>
            <h3>{occupiedCount + availableCount}</h3>
            <span>Parking state updates</span>
          </div>
        </div>

        <div className="history-stat-card">
          <div className="history-stat-icon green">
            <DoorOpen size={21} />
          </div>
          <div>
            <p>Barrier Openings</p>
            <h3>{barrierCount}</h3>
            <span>Recorded openings</span>
          </div>
        </div>

        <div className="history-stat-card">
          <div className="history-stat-icon purple">
            <Clock size={21} />
          </div>
          <div>
            <p>Events Today</p>
            <h3>
              {
                mockEvents.filter((event) =>
                  event.timestamp.startsWith("2026-12-20"),
                ).length
              }
            </h3>
            <span>Today's recorded activity</span>
          </div>
        </div>
      </div>

      <div className="history-table-card">
        <div className="history-table-header">
          <div>
            <h3>Event Records</h3>
            <p>Detailed history of IoT system activity</p>
          </div>

          <span className="records-count">
            {filteredEvents.length} records
          </span>
        </div>

        <div className="history-filters">
          <div className="history-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search events, places or sources..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>

          <div className="history-filter-select">
            <Filter size={17} />
            <select
              value={eventFilter}
              onChange={(e) => {
                setEventFilter(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="ALL">All Events</option>
              <option value="OCCUPIED">Place Occupied</option>
              <option value="FREE">Place Available</option>
              <option value="BARRIER_OPENED">Barrier Opened</option>
              <option value="BARRIER_CLOSED">Barrier Closed</option>
            </select>
          </div>

          <div className="history-filter-select">
            <select
              value={placeFilter}
              onChange={(e) => {
                setPlaceFilter(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="ALL">All Locations</option>
              <option value="Place 1">Place 1</option>
              <option value="Place 2">Place 2</option>
              <option value="Main Entrance">Main Entrance</option>
            </select>
          </div>
        </div>

        <div className="history-table-wrapper">
          <table className="history-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Event</th>
                <th>Location</th>
                <th>Previous State</th>
                <th>New State</th>
                <th>Source</th>
              </tr>
            </thead>

            <tbody>
              {paginatedEvents.length > 0 ? (
                paginatedEvents.map((event) => (
                  <tr key={event.id}>
                    <td className="history-timestamp">
                      {event.timestamp}
                    </td>

                    <td>
                      <span className={`event-badge ${event.type.toLowerCase()}`}>
                        {getEventLabel(event.type)}
                      </span>
                    </td>

                    <td>{event.place}</td>

                    <td>
                      <span className="state-text">{event.previousState}</span>
                    </td>

                    <td>
                      <span
                        className={`state-text ${
                          event.newState === "OCCUPIED" ||
                          event.newState === "OPEN"
                            ? "state-active"
                            : "state-inactive"
                        }`}
                      >
                        {event.newState}
                      </span>
                    </td>

                    <td>{event.source}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="history-empty">
                    No events found matching your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="history-pagination">
          <span>
            Showing{" "}
            {filteredEvents.length === 0
              ? 0
              : (currentPage - 1) * ITEMS_PER_PAGE + 1}
            {" - "}
            {Math.min(currentPage * ITEMS_PER_PAGE, filteredEvents.length)}
            {" of "}
            {filteredEvents.length} records
          </span>

          <div className="pagination-buttons">
            <button
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((page) => page - 1)}
              aria-label="Previous page"
            >
              <ChevronLeft size={18} />
            </button>

            <span>
              Page {currentPage} of {totalPages}
            </span>

            <button
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((page) => page + 1)}
              aria-label="Next page"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}