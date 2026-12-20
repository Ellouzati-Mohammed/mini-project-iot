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

interface IotEvent {
  _id: string;
  source: string;
  event_type: string;
  entity: string;
  value: unknown;
  global_occupancy: number | null;
  metadata: Record<string, unknown> | null;
  timestamp: string;
}

const mockEvents: IotEvent[] = [
  {
    _id: "1",
    source: "PC1",
    event_type: "PLACE_STATE",
    entity: "place1",
    value: "occupee",
    global_occupancy: 50,
    metadata: { device: "ESP32", sensor: "ultrasonic" },
    timestamp: "2026-12-20T14:32:18.000Z",
  },
  {
    _id: "2",
    source: "FOG",
    event_type: "BARRIER_STATE",
    entity: "barriere",
    value: "ouvert",
    global_occupancy: 50,
    metadata: { device: "Fog Server" },
    timestamp: "2026-12-20T14:28:45.000Z",
  },
  {
    _id: "3",
    source: "PC2",
    event_type: "PLACE_STATE",
    entity: "place2",
    value: "libre",
    global_occupancy: 50,
    metadata: { device: "ESP32", sensor: "ultrasonic" },
    timestamp: "2026-12-20T14:25:10.000Z",
  },
  {
    _id: "4",
    source: "FOG",
    event_type: "BARRIER_STATE",
    entity: "barriere",
    value: "ferme",
    global_occupancy: 50,
    metadata: { device: "Fog Server" },
    timestamp: "2026-12-20T14:20:33.000Z",
  },
  {
    _id: "5",
    source: "PC2",
    event_type: "PLACE_STATE",
    entity: "place2",
    value: "occupee",
    global_occupancy: 100,
    metadata: { device: "ESP32", sensor: "ultrasonic" },
    timestamp: "2026-12-20T13:58:12.000Z",
  },
  {
    _id: "6",
    source: "PC1",
    event_type: "PLACE_STATE",
    entity: "place1",
    value: "libre",
    global_occupancy: 50,
    metadata: { device: "ESP32", sensor: "ultrasonic" },
    timestamp: "2026-12-20T13:45:07.000Z",
  },
  {
    _id: "7",
    source: "FOG",
    event_type: "BARRIER_STATE",
    entity: "barriere",
    value: "ouvert",
    global_occupancy: 50,
    metadata: { device: "Fog Server" },
    timestamp: "2026-12-20T13:30:22.000Z",
  },
  {
    _id: "8",
    source: "PC1",
    event_type: "PLACE_STATE",
    entity: "place1",
    value: "occupee",
    global_occupancy: 50,
    metadata: { device: "ESP32", sensor: "ultrasonic" },
    timestamp: "2026-12-20T13:15:41.000Z",
  },
  {
    _id: "9",
    source: "FOG",
    event_type: "BARRIER_STATE",
    entity: "barriere",
    value: "ferme",
    global_occupancy: 50,
    metadata: { device: "Fog Server" },
    timestamp: "2026-12-20T12:50:09.000Z",
  },
  {
    _id: "10",
    source: "PC2",
    event_type: "PLACE_STATE",
    entity: "place2",
    value: "libre",
    global_occupancy: 0,
    metadata: { device: "ESP32", sensor: "ultrasonic" },
    timestamp: "2026-12-20T12:35:26.000Z",
  },
  {
    _id: "11",
    source: "FOG",
    event_type: "GLOBAL_OCCUPANCY",
    entity: "parking",
    value: 50,
    global_occupancy: 50,
    metadata: { device: "Fog Server" },
    timestamp: "2026-12-19T18:42:15.000Z",
  },
  {
    _id: "12",
    source: "PC1",
    event_type: "PLACE_STATE",
    entity: "place1",
    value: "libre",
    global_occupancy: 0,
    metadata: { device: "ESP32", sensor: "ultrasonic" },
    timestamp: "2026-12-19T17:20:08.000Z",
  },
];

const ITEMS_PER_PAGE = 6;

function formatDate(timestamp: string) {
  return new Date(timestamp).toLocaleString();
}

function formatValue(value: unknown): string {
  if (typeof value === "object" && value !== null) {
    return JSON.stringify(value);
  }

  return String(value);
}

function getEventClass(eventType: string) {
  return eventType.toLowerCase().replace(/[^a-z0-9_-]/g, "-");
}

export default function History() {
  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState("ALL");
  const [sourceFilter, setSourceFilter] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const eventTypes = [...new Set(mockEvents.map((event) => event.event_type))];
  const sources = [...new Set(mockEvents.map((event) => event.source))];

  const filteredEvents = useMemo(() => {
    return mockEvents.filter((event) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        event.source.toLowerCase().includes(searchText) ||
        event.entity.toLowerCase().includes(searchText) ||
        event.event_type.toLowerCase().includes(searchText) ||
        formatValue(event.value).toLowerCase().includes(searchText);

      const matchesType =
        eventFilter === "ALL" || event.event_type === eventFilter;

      const matchesSource =
        sourceFilter === "ALL" || event.source === sourceFilter;

      const eventDate = event.timestamp.slice(0, 10);

      const matchesStartDate =
        !startDate || eventDate >= startDate;

      const matchesEndDate =
        !endDate || eventDate <= endDate;

      return (
        matchesSearch &&
        matchesType &&
        matchesSource &&
        matchesStartDate &&
        matchesEndDate
      );
    });
  }, [search, eventFilter, sourceFilter, startDate, endDate]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredEvents.length / ITEMS_PER_PAGE),
  );

  const paginatedEvents = filteredEvents.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE,
  );

  const today = new Date().toISOString().slice(0, 10);

  const eventsToday = mockEvents.filter(
    (event) => event.timestamp.slice(0, 10) === today,
  ).length;

  const occupancyEvents = mockEvents.filter(
    (event) => event.event_type === "PLACE_STATE",
  ).length;

  const barrierEvents = mockEvents.filter(
    (event) =>
      event.event_type === "BARRIER_STATE" &&
      String(event.value).toLowerCase() === "ouvert",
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

      {/* Summary cards */}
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
            <h3>{occupancyEvents}</h3>
            <span>Parking state updates</span>
          </div>
        </div>

        <div className="history-stat-card">
          <div className="history-stat-icon green">
            <DoorOpen size={21} />
          </div>
          <div>
            <p>Barrier Openings</p>
            <h3>{barrierEvents}</h3>
            <span>Recorded openings</span>
          </div>
        </div>

        <div className="history-stat-card">
          <div className="history-stat-icon purple">
            <Clock size={21} />
          </div>
          <div>
            <p>Events Today</p>
            <h3>{eventsToday}</h3>
            <span>Today's recorded activity</span>
          </div>
        </div>
      </div>

      {/* History table */}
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

        {/* Filters */}
        <div className="history-filters">
          <div className="history-search">
            <Search size={18} />

            <input
              type="text"
              placeholder="Search events, entities or sources..."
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
              <option value="ALL">All Event Types</option>

              {eventTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div className="history-filter-select">
            <select
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="ALL">All Sources</option>

              {sources.map((source) => (
                <option key={source} value={source}>
                  {source}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="history-date-filters">
          <label>
            From
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setCurrentPage(1);
              }}
            />
          </label>

          <label>
            To
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setCurrentPage(1);
              }}
            />
          </label>

          <button
            type="button"
            className="clear-filters"
            onClick={() => {
              setSearch("");
              setEventFilter("ALL");
              setSourceFilter("ALL");
              setStartDate("");
              setEndDate("");
              setCurrentPage(1);
            }}
          >
            Clear filters
          </button>
        </div>

        {/* Events */}
        <div className="history-table-wrapper">
          <table className="history-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Event Type</th>
                <th>Entity</th>
                <th>Value</th>
                <th>Occupancy</th>
                <th>Source</th>
              </tr>
            </thead>

            <tbody>
              {paginatedEvents.length > 0 ? (
                paginatedEvents.map((event) => (
                  <tr key={event._id}>
                    <td className="history-timestamp">
                      {formatDate(event.timestamp)}
                    </td>

                    <td>
                      <span
                        className={`event-badge ${getEventClass(event.event_type)}`}
                      >
                        {event.event_type}
                      </span>
                    </td>

                    <td>{event.entity}</td>

                    <td>
                      <span className="state-text">
                        {formatValue(event.value)}
                      </span>
                    </td>

                    <td>
                      {event.global_occupancy !== null
                        ? `${event.global_occupancy}%`
                        : "—"}
                    </td>

                    <td>
                      <div>{event.source}</div>

                      {typeof event.metadata?.device === "string" && (
                        <small className="history-device">
                          {event.metadata.device}
                        </small>
                      )}
                    </td>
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

        {/* Pagination */}
        <div className="history-pagination">
          <span>
            Showing{" "}
            {filteredEvents.length === 0
              ? 0
              : (currentPage - 1) * ITEMS_PER_PAGE + 1}
            {" - "}
            {Math.min(
              currentPage * ITEMS_PER_PAGE,
              filteredEvents.length,
            )}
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