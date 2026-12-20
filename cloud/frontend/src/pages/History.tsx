import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Car,
  CheckCircle,
  Database,
  Search,
} from "lucide-react";
import { getIotEvents, type IotEvent } from "../services/api";

const ITEMS_PER_PAGE = 6;

export default function History() {
  const [events, setEvents] = useState<IotEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState("all");
  const [placeFilter, setPlaceFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    const fetchEvents = async () => {
      try {
        setLoading(true);
        setError("");

        // Retrieve the latest 100 events.
        const response = await getIotEvents(1, 100);
        setEvents(response.data);
      } catch (err) {
        console.error("Error fetching IoT history:", err);
        setError("Unable to load IoT history. Check the backend connection.");
      } finally {
        setLoading(false);
      }
    };

    fetchEvents();
  }, []);

  const filteredEvents = useMemo(() => {
    return events.filter((event) => {
      const matchesSearch = [
        event.source,
        event.event_type,
        event.entity,
        String(event.value),
      ]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase());

      const matchesEvent =
        eventFilter === "all" ||
        event.event_type === eventFilter;

      const matchesPlace =
        placeFilter === "all" ||
        event.entity === placeFilter;

      return matchesSearch && matchesEvent && matchesPlace;
    });
  }, [events, search, eventFilter, placeFilter]);

  const totalPages = Math.ceil(filteredEvents.length / ITEMS_PER_PAGE);

  const paginatedEvents = filteredEvents.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const occupiedCount = events.filter((event) => {
    const value = String(event.value).toLowerCase();
    return ["occupee", "occupée", "occupied"].includes(value);
  }).length;

  const freeCount = events.filter((event) => {
    const value = String(event.value).toLowerCase();
    return ["libre", "free"].includes(value);
  }).length;

  const uniquePlaces = [...new Set(events.map((event) => event.entity))];
  const uniqueEventTypes = [
    ...new Set(events.map((event) => event.event_type)),
  ];

  const formatValue = (value: unknown) => {
    if (typeof value === "object" && value !== null) {
      return JSON.stringify(value);
    }

    return String(value);
  };

  const formatDate = (timestamp: string) => {
    return new Date(timestamp).toLocaleString();
  };

  const resetPage = () => setCurrentPage(1);

  return (
    <div className="history-page">
      <div className="history-heading">
        <div>
          <h1>IoT History</h1>
          <p>Monitor and explore historical parking events.</p>
        </div>

        <span className="demo-badge">
          <Activity size={14} />
          Live Database
        </span>
      </div>

      {/* Statistics */}
      <div className="history-stats-grid">
        <div className="history-stat-card">
          <div className="history-stat-icon">
            <Database size={22} />
          </div>
          <div>
            <p>Total Events</p>
            <h2>{events.length}</h2>
          </div>
        </div>

        <div className="history-stat-card">
          <div className="history-stat-icon">
            <Car size={22} />
          </div>
          <div>
            <p>Occupied Events</p>
            <h2>{occupiedCount}</h2>
          </div>
        </div>

        <div className="history-stat-card">
          <div className="history-stat-icon">
            <CheckCircle size={22} />
          </div>
          <div>
            <p>Free Events</p>
            <h2>{freeCount}</h2>
          </div>
        </div>

        <div className="history-stat-card">
          <div className="history-stat-icon">
            <Activity size={22} />
          </div>
          <div>
            <p>Parking Places</p>
            <h2>{uniquePlaces.length}</h2>
          </div>
        </div>
      </div>

      {/* History Table */}
      <div className="history-card">
        <div className="history-card-heading">
          <div>
            <h2>Event Records</h2>
            <p>{filteredEvents.length} matching events</p>
          </div>
        </div>

        {/* Filters */}
        <div className="history-filters">
          <div className="history-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search events..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                resetPage();
              }}
            />
          </div>

          <select
            value={eventFilter}
            onChange={(e) => {
              setEventFilter(e.target.value);
              resetPage();
            }}
          >
            <option value="all">All Events</option>
            {uniqueEventTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>

          <select
            value={placeFilter}
            onChange={(e) => {
              setPlaceFilter(e.target.value);
              resetPage();
            }}
          >
            <option value="all">All Places</option>
            {uniquePlaces.map((place) => (
              <option key={place} value={place}>
                {place}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="history-placeholder">
            Loading IoT events...
          </div>
        ) : error ? (
          <div className="history-error">{error}</div>
        ) : (
          <>
            <div className="history-table-wrapper">
              <table className="history-table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Event</th>
                    <th>Location</th>
                    <th>Value</th>
                    <th>Occupancy</th>
                    <th>Source</th>
                  </tr>
                </thead>

                <tbody>
                  {paginatedEvents.length > 0 ? (
                    paginatedEvents.map((event) => {
                      const value = String(event.value).toLowerCase();

                      return (
                        <tr key={event._id}>
                          <td>{formatDate(event.timestamp)}</td>

                          <td>
                            <span className="event-badge">
                              {event.event_type}
                            </span>
                          </td>

                          <td>{event.entity}</td>

                          <td>
                            <span
                              className={`history-state ${
                                ["occupee", "occupée", "occupied"].includes(
                                  value
                                )
                                  ? "history-occupied"
                                  : ["libre", "free"].includes(value)
                                    ? "history-free"
                                    : ""
                              }`}
                            >
                              {formatValue(event.value)}
                            </span>
                          </td>

                          <td>
                            {event.global_occupancy !== null &&
                            event.global_occupancy !== undefined
                              ? `${event.global_occupancy}%`
                              : "—"}
                          </td>

                          <td>{event.source}</td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={6} className="history-empty">
                        No IoT events found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="history-pagination">
                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((page) => page - 1)}
                >
                  Previous
                </button>

                <span>
                  Page {currentPage} of {totalPages}
                </span>

                <button
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage((page) => page + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <p className="history-data-note">
        Displaying the latest {events.length} events retrieved from the Cloud
        database.
      </p>
    </div>
  );
}