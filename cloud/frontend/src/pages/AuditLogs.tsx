import { useMemo, useState } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Activity,
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

type AuditResult = "OK" | "DENIED" | "RATE_LIMITED" | "ANOMALIE";

type AuditLog = {
  id: number;
  event_type: string;
  action: string;
  actor_id: number | null;
  actor_username: string;
  result: AuditResult;
  reason: string | null;
  resource: string | null;
  ip_address: string | null;
  metadata: Record<string, unknown> | null;
  fog_event_id: number | null;
  created_at: string;
};

const mockLogs: AuditLog[] = [
  {
    id: 1,
    event_type: "BARRIER",
    action: "ouvrir",
    actor_id: 1,
    actor_username: "admin",
    result: "DENIED",
    reason: "parking_full",
    resource: "barriere",
    ip_address: "192.168.1.41",
    metadata: {
      message: "Ouverture refusée car le parking est plein.",
    },
    fog_event_id: 1042,
    created_at: "2026-12-20T15:35:00.000Z",
  },
  {
    id: 2,
    event_type: "CONNEXION",
    action: "login",
    actor_id: 1,
    actor_username: "admin",
    result: "OK",
    reason: null,
    resource: "auth",
    ip_address: "192.168.1.41",
    metadata: {
      message: "Connexion réussie.",
    },
    fog_event_id: 1041,
    created_at: "2026-12-20T15:30:00.000Z",
  },
  {
    id: 3,
    event_type: "BARRIER",
    action: "ouvrir",
    actor_id: 2,
    actor_username: "user1",
    result: "OK",
    reason: null,
    resource: "barriere",
    ip_address: "192.168.1.52",
    metadata: {
      message: "Commande d'ouverture acceptée.",
    },
    fog_event_id: 1040,
    created_at: "2026-12-20T15:20:00.000Z",
  },
  {
    id: 4,
    event_type: "TENTATIVE",
    action: "login",
    actor_id: null,
    actor_username: "unknown",
    result: "DENIED",
    reason: "invalid_credentials",
    resource: "auth",
    ip_address: "192.168.1.80",
    metadata: {
      message: "Identifiants incorrects.",
    },
    fog_event_id: 1039,
    created_at: "2026-12-20T15:10:00.000Z",
  },
  {
    id: 5,
    event_type: "COUPURE",
    action: "device_disconnected",
    actor_id: null,
    actor_username: "Système",
    result: "ANOMALIE",
    reason: "mqtt_connection_lost",
    resource: "PC2",
    ip_address: null,
    metadata: {
      message: "Perte de connexion avec le dispositif PC2.",
    },
    fog_event_id: 1038,
    created_at: "2026-12-20T14:55:00.000Z",
  },
  {
    id: 6,
    event_type: "ERREUR",
    action: "barrier_command",
    actor_id: 2,
    actor_username: "user1",
    result: "DENIED",
    reason: "insufficient_permissions",
    resource: "barriere",
    ip_address: "192.168.1.52",
    metadata: {
      message: "Utilisateur non autorisé à exécuter cette commande.",
    },
    fog_event_id: 1037,
    created_at: "2026-12-20T14:40:00.000Z",
  },
  {
    id: 7,
    event_type: "CONNEXION",
    action: "logout",
    actor_id: 2,
    actor_username: "user1",
    result: "OK",
    reason: null,
    resource: "auth",
    ip_address: "192.168.1.52",
    metadata: {
      message: "Déconnexion réussie.",
    },
    fog_event_id: 1036,
    created_at: "2026-12-20T14:25:00.000Z",
  },
  {
    id: 8,
    event_type: "TENTATIVE",
    action: "login",
    actor_id: null,
    actor_username: "unknown",
    result: "RATE_LIMITED",
    reason: "too_many_attempts",
    resource: "auth",
    ip_address: "192.168.1.80",
    metadata: {
      message: "Nombre maximal de tentatives atteint.",
    },
    fog_event_id: 1035,
    created_at: "2026-12-20T14:10:00.000Z",
  },
  {
    id: 9,
    event_type: "BARRIER",
    action: "fermer",
    actor_id: 1,
    actor_username: "admin",
    result: "OK",
    reason: null,
    resource: "barriere",
    ip_address: "192.168.1.41",
    metadata: {
      message: "Barrière fermée avec succès.",
    },
    fog_event_id: 1034,
    created_at: "2026-12-20T13:50:00.000Z",
  },
  {
    id: 10,
    event_type: "COUPURE",
    action: "device_reconnected",
    actor_id: null,
    actor_username: "Système",
    result: "OK",
    reason: null,
    resource: "PC2",
    ip_address: null,
    metadata: {
      message: "Connexion avec le dispositif PC2 rétablie.",
    },
    fog_event_id: 1033,
    created_at: "2026-12-20T13:30:00.000Z",
  },
  {
    id: 11,
    event_type: "CONNEXION",
    action: "login",
    actor_id: 1,
    actor_username: "admin",
    result: "OK",
    reason: null,
    resource: "auth",
    ip_address: "192.168.1.41",
    metadata: {
      message: "Connexion réussie.",
    },
    fog_event_id: 1032,
    created_at: "2026-12-19T18:20:00.000Z",
  },
  {
    id: 12,
    event_type: "ERREUR",
    action: "mqtt_connection",
    actor_id: null,
    actor_username: "Système",
    result: "ANOMALIE",
    reason: "broker_unavailable",
    resource: "MQTT",
    ip_address: null,
    metadata: {
      message: "Broker MQTT temporairement indisponible.",
    },
    fog_event_id: 1031,
    created_at: "2026-12-19T17:45:00.000Z",
  },
];

const ITEMS_PER_PAGE = 6;

function formatDate(date: string) {
  return new Date(date).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function AuditLogs() {
  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState("ALL");
  const [resultFilter, setResultFilter] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const [expandedLog, setExpandedLog] = useState<number | null>(null);

  const filteredLogs = useMemo(() => {
    return mockLogs.filter((log) => {
      const searchText = [
        log.actor_username,
        log.action,
        log.event_type,
        log.resource,
        log.reason,
        log.ip_address,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch = searchText.includes(search.toLowerCase());

      const matchesEvent =
        eventFilter === "ALL" || log.event_type === eventFilter;

      const matchesResult =
        resultFilter === "ALL" || log.result === resultFilter;

      return matchesSearch && matchesEvent && matchesResult;
    });
  }, [search, eventFilter, resultFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredLogs.length / ITEMS_PER_PAGE),
  );

  const paginatedLogs = filteredLogs.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE,
  );

  const successCount = mockLogs.filter((log) => log.result === "OK").length;
  const deniedCount = mockLogs.filter((log) => log.result === "DENIED").length;
  const incidentCount = mockLogs.filter(
    (log) => log.result === "RATE_LIMITED" || log.result === "ANOMALIE",
  ).length;

  return (
    <div className="audit-page">
      <div className="page-heading">
        <div>
          <h2>Audit Logs</h2>
          <p>Monitor user actions, security events and system activity.</p>
        </div>

        <span className="demo-badge">DEMO DATA</span>
      </div>

      <div className="audit-stats">
        <div className="audit-stat-card">
          <div className="audit-stat-icon blue">
            <Activity size={21} />
          </div>
          <div>
            <p>Total Events</p>
            <h3>{mockLogs.length}</h3>
            <span>Recorded audit events</span>
          </div>
        </div>

        <div className="audit-stat-card">
          <div className="audit-stat-icon green">
            <ShieldCheck size={21} />
          </div>
          <div>
            <p>Successful</p>
            <h3>{successCount}</h3>
            <span>Accepted actions</span>
          </div>
        </div>

        <div className="audit-stat-card">
          <div className="audit-stat-icon orange">
            <ShieldAlert size={21} />
          </div>
          <div>
            <p>Denied</p>
            <h3>{deniedCount}</h3>
            <span>Rejected actions</span>
          </div>
        </div>

        <div className="audit-stat-card">
          <div className="audit-stat-icon red">
            <AlertTriangle size={21} />
          </div>
          <div>
            <p>Security Incidents</p>
            <h3>{incidentCount}</h3>
            <span>Anomalies and rate limits</span>
          </div>
        </div>
      </div>

      <div className="audit-table-card">
        <div className="audit-table-header">
          <div>
            <h3>Audit Records</h3>
            <p>Detailed traceability of system and user operations</p>
          </div>

          <span className="records-count">
            {filteredLogs.length} records
          </span>
        </div>

        <div className="audit-filters">
          <div className="history-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search user, action, IP, resource..."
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
              <option value="CONNEXION">CONNEXION</option>
              <option value="COUPURE">COUPURE</option>
              <option value="TENTATIVE">TENTATIVE</option>
              <option value="ERREUR">ERREUR</option>
              <option value="BARRIER">BARRIER</option>
            </select>
          </div>

          <div className="history-filter-select">
            <select
              value={resultFilter}
              onChange={(e) => {
                setResultFilter(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="ALL">All Results</option>
              <option value="OK">OK</option>
              <option value="DENIED">DENIED</option>
              <option value="RATE_LIMITED">RATE_LIMITED</option>
              <option value="ANOMALIE">ANOMALIE</option>
            </select>
          </div>
        </div>

        <div className="history-table-wrapper">
          <table className="history-table audit-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Event Type</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Resource</th>
                <th>Result</th>
                <th>Details</th>
              </tr>
            </thead>

            <tbody>
              {paginatedLogs.length > 0 ? (
                paginatedLogs.map((log) => (
                  <>
                    <tr key={log.id}>
                      <td className="history-timestamp">
                        {formatDate(log.created_at)}
                      </td>

                      <td>
                        <span className="audit-event-type">
                          {log.event_type}
                        </span>
                      </td>

                      <td className="audit-actor">
                        <span className="actor-avatar">
                          {log.actor_username.charAt(0).toUpperCase()}
                        </span>
                        {log.actor_username}
                      </td>

                      <td>{log.action}</td>

                      <td>{log.resource || "—"}</td>

                      <td>
                        <span className={`audit-result ${log.result.toLowerCase()}`}>
                          {log.result}
                        </span>
                      </td>

                      <td>
                        <button
                          className="audit-details-button"
                          onClick={() =>
                            setExpandedLog(
                              expandedLog === log.id ? null : log.id,
                            )
                          }
                        >
                          Details
                          {expandedLog === log.id ? (
                            <ChevronUp size={14} />
                          ) : (
                            <ChevronDown size={14} />
                          )}
                        </button>
                      </td>
                    </tr>

                    {expandedLog === log.id && (
                      <tr key={`${log.id}-details`}>
                        <td colSpan={7}>
                          <div className="audit-expanded-details">
                            <div>
                              <span>Actor ID</span>
                              <strong>{log.actor_id ?? "System"}</strong>
                            </div>

                            <div>
                              <span>IP Address</span>
                              <strong>{log.ip_address || "—"}</strong>
                            </div>

                            <div>
                              <span>Reason</span>
                              <strong>{log.reason || "—"}</strong>
                            </div>

                            <div>
                              <span>Fog Event ID</span>
                              <strong>{log.fog_event_id ?? "—"}</strong>
                            </div>

                            <div className="audit-message">
                              <span>Metadata</span>
                              <strong>
                                {log.metadata
                                  ? JSON.stringify(log.metadata, null, 2)
                                  : "No additional information"}
                              </strong>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="history-empty">
                    No audit records found matching your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="history-pagination">
          <span>
            Showing{" "}
            {filteredLogs.length === 0
              ? 0
              : (currentPage - 1) * ITEMS_PER_PAGE + 1}
            {" - "}
            {Math.min(currentPage * ITEMS_PER_PAGE, filteredLogs.length)}
            {" of "}
            {filteredLogs.length} records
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