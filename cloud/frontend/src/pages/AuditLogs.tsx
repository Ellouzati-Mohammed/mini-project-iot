import { useEffect, useMemo, useState } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  Activity,
  Search,
} from "lucide-react";

import {
  getAuditLogs,
  type AuditLog,
} from "../services/api";

const ITEMS_PER_PAGE = 6;

export default function AuditLogs() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [resultFilter, setResultFilter] = useState("all");
  const [eventFilter, setEventFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    const fetchLogs = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await getAuditLogs(1, 100);
        setLogs(response.data);
      } catch (err) {
        console.error("Error fetching audit logs:", err);
        setError("Unable to load audit logs. Check the backend connection.");
      } finally {
        setLoading(false);
      }
    };

    fetchLogs();
  }, []);

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      const searchText = [
        log.event_type,
        log.action,
        log.actor_username,
        log.result,
        log.reason,
        log.resource,
        log.ip_address,
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch = searchText.includes(search.toLowerCase());

      const matchesResult =
        resultFilter === "all" || log.result === resultFilter;

      const matchesEvent =
        eventFilter === "all" || log.event_type === eventFilter;

      return matchesSearch && matchesResult && matchesEvent;
    });
  }, [logs, search, resultFilter, eventFilter]);

  const totalPages = Math.ceil(filteredLogs.length / ITEMS_PER_PAGE);

  const paginatedLogs = filteredLogs.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const successCount = logs.filter(
    (log) => log.result === "OK"
  ).length;

  const deniedCount = logs.filter(
    (log) => log.result === "DENIED"
  ).length;

  const uniqueEventTypes = [
    ...new Set(logs.map((log) => log.event_type)),
  ];

  const uniqueResults = [
    ...new Set(logs.map((log) => log.result)),
  ];

  const formatDate = (date: string) =>
    new Date(date).toLocaleString();

  const getResultClass = (result: string) => {
    switch (result.toUpperCase()) {
      case "OK":
        return "audit-success";
      case "DENIED":
      case "ANOMALIE":
        return "audit-danger";
      case "RATE_LIMITED":
        return "audit-warning";
      default:
        return "";
    }
  };

  const resetPage = () => setCurrentPage(1);

  return (
    <div className="audit-page">
      <div className="audit-heading">
        <div>
          <h1>Audit Logs</h1>
          <p>Monitor security events and system activities.</p>
        </div>

        <span className="demo-badge">
          <ShieldCheck size={14} />
          Live Database
        </span>
      </div>

      {/* Statistics */}
      <div className="audit-stats-grid">
        <div className="audit-stat-card">
          <div className="audit-stat-icon">
            <Activity size={22} />
          </div>
          <div>
            <p>Total Logs</p>
            <h2>{logs.length}</h2>
          </div>
        </div>

        <div className="audit-stat-card">
          <div className="audit-stat-icon">
            <ShieldCheck size={22} />
          </div>
          <div>
            <p>Successful</p>
            <h2>{successCount}</h2>
          </div>
        </div>

        <div className="audit-stat-card">
          <div className="audit-stat-icon">
            <ShieldAlert size={22} />
          </div>
          <div>
            <p>Denied</p>
            <h2>{deniedCount}</h2>
          </div>
        </div>
      </div>

      {/* Audit Table */}
      <div className="audit-card">
        <div className="audit-card-heading">
          <div>
            <h2>Security Activity</h2>
            <p>{filteredLogs.length} matching records</p>
          </div>
        </div>

        {/* Filters */}
        <div className="audit-filters">
          <div className="audit-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search audit logs..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                resetPage();
              }}
            />
          </div>

          <select
            value={resultFilter}
            onChange={(e) => {
              setResultFilter(e.target.value);
              resetPage();
            }}
          >
            <option value="all">All Results</option>
            {uniqueResults.map((result) => (
              <option key={result} value={result}>
                {result}
              </option>
            ))}
          </select>

          <select
            value={eventFilter}
            onChange={(e) => {
              setEventFilter(e.target.value);
              resetPage();
            }}
          >
            <option value="all">All Events</option>
            {uniqueEventTypes.map((event) => (
              <option key={event} value={event}>
                {event}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="audit-placeholder">
            Loading audit logs...
          </div>
        ) : error ? (
          <div className="audit-error">{error}</div>
        ) : (
          <>
            <div className="audit-table-wrapper">
              <table className="audit-table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Event</th>
                    <th>Actor</th>
                    <th>Action</th>
                    <th>Resource</th>
                    <th>Result</th>
                    <th>IP Address</th>
                  </tr>
                </thead>

                <tbody>
                  {paginatedLogs.length > 0 ? (
                    paginatedLogs.map((log) => (
                      <tr key={log._id}>
                        <td>{formatDate(log.created_at)}</td>
                        <td>{log.event_type}</td>
                        <td>{log.actor_username || "System"}</td>
                        <td>{log.action}</td>
                        <td>{log.resource || "—"}</td>
                        <td>
                          <span
                            className={`audit-result ${getResultClass(
                              log.result
                            )}`}
                          >
                            {log.result}
                          </span>
                        </td>
                        <td>{log.ip_address || "—"}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="audit-empty">
                        No audit logs found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="audit-pagination">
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

      <p className="audit-data-note">
        Displaying the latest {logs.length} audit records retrieved from the
        Cloud database.
      </p>
    </div>
  );
}