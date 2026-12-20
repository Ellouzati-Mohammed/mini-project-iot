import { useEffect, useState } from "react";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import {
  Car,
  ParkingCircle,
  Activity,
  AlertTriangle,
  Server,
  Clock,
} from "lucide-react";

import {
  getHealth,
  getIotEvents,
  type IotEvent,
} from "../services/api";

const PARKING_CAPACITY = 2;

type OccupancyPoint = {
  time: string;
  occupied: number;
};

function isPlaceStateEvent(event: IotEvent) {
  return event.event_type === "PLACE_STATE";
}

function normalizeState(value: unknown): "occupied" | "free" | null {
  const state = String(value).toLowerCase();

  if (["occupee", "occupée", "occupied"].includes(state)) {
    return "occupied";
  }

  if (["libre", "free"].includes(state)) {
    return "free";
  }

  return null;
}

function formatEvent(event: IotEvent) {
  if (isPlaceStateEvent(event)) {
    const state = normalizeState(event.value);

    if (state === "occupied") {
      return `${event.entity} occupied`;
    }

    if (state === "free") {
      return `${event.entity} became free`;
    }
  }

  return `${event.event_type} - ${event.entity}`;
}

function formatTime(timestamp: string) {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getOccupancyData(events: IotEvent[]): OccupancyPoint[] {
  const today = new Date();
  const startOfDay = new Date(today);
  startOfDay.setHours(0, 0, 0, 0);

  const sortedEvents = [...events]
    .filter(isPlaceStateEvent)
    .sort(
      (a, b) =>
        new Date(a.timestamp).getTime() -
        new Date(b.timestamp).getTime()
    );

  const states: Record<string, "occupied" | "free"> = {};
  const chartData: OccupancyPoint[] = [];

  for (const event of sortedEvents) {
    const state = normalizeState(event.value);

    if (!state) continue;

    states[event.entity] = state;

    const eventDate = new Date(event.timestamp);

    if (eventDate >= startOfDay) {
      const occupied = Object.values(states).filter(
        (value) => value === "occupied"
      ).length;

      chartData.push({
        time: formatTime(event.timestamp),
        occupied,
      });
    }
  }

  return chartData;
}

export default function Dashboard() {
  const [events, setEvents] = useState<IotEvent[]>([]);
  const [cloudOnline, setCloudOnline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        setError("");

        const [healthResult, iotResult] = await Promise.allSettled([
          getHealth(),
          getIotEvents(1, 100),
        ]);

        if (healthResult.status === "fulfilled") {
          setCloudOnline(healthResult.value.success);
        } else {
          setCloudOnline(false);
        }

        if (iotResult.status === "fulfilled") {
          setEvents(iotResult.value.data);
        } else {
          throw iotResult.reason;
        }
      } catch (err) {
        console.error("Dashboard API error:", err);
        setError("Unable to retrieve IoT events from the Cloud API.");
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  // Latest known state of each parking place
  const latestStates: Record<string, "occupied" | "free"> = {};

  [...events]
    .filter(isPlaceStateEvent)
    .sort(
      (a, b) =>
        new Date(b.timestamp).getTime() -
        new Date(a.timestamp).getTime()
    )
    .forEach((event) => {
      if (latestStates[event.entity] !== undefined) return;

      const state = normalizeState(event.value);

      if (state) {
        latestStates[event.entity] = state;
      }
    });

  const knownPlaces = Object.keys(latestStates).length;

  const occupiedPlaces = Object.values(latestStates).filter(
    (state) => state === "occupied"
  ).length;

  const availablePlaces = Object.values(latestStates).filter(
    (state) => state === "free"
  ).length;

  const occupancyRate = Math.round(
    (occupiedPlaces / PARKING_CAPACITY) * 100
  );

  const today = new Date();

  const eventsToday = events.filter((event) => {
    const date = new Date(event.timestamp);

    return date.toDateString() === today.toDateString();
  }).length;

  const occupancyData = getOccupancyData(events);

  const recentEvents = events.slice(0, 5);

  return (
    <div className="dashboard">
      <div className="dashboard-heading">
        <div>
          <h2>Parking Overview</h2>
          <p>Monitor your Smart Parking system.</p>
        </div>

        <span className="demo-badge">
          {loading ? "Loading..." : "Live API data"}
        </span>
      </div>

      {error && (
        <div className="dashboard-error">
          <AlertTriangle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Statistics */}
      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon blue">
            <Car size={21} />
          </div>

          <div>
            <p>Occupied Places</p>
            <h3>
              {loading ? "--" : occupiedPlaces}
              <span> / {PARKING_CAPACITY}</span>
            </h3>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon green">
            <ParkingCircle size={21} />
          </div>

          <div>
            <p>Available Places</p>
            <h3>{loading ? "--" : availablePlaces}</h3>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon purple">
            <Activity size={21} />
          </div>

          <div>
            <p>Occupancy Rate</p>
            <h3>{loading ? "--" : `${occupancyRate}%`}</h3>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon orange">
            <AlertTriangle size={21} />
          </div>

          <div>
            <p>Events Today</p>
            <h3>{loading ? "--" : eventsToday}</h3>
          </div>
        </div>
      </section>

      {!loading && (
        <p className="dashboard-data-note">
          Latest recorded states: {knownPlaces}/{PARKING_CAPACITY} parking
          places. Statistics are based on the latest 100 retrieved events.
        </p>
      )}

      {/* Chart and system status */}
      <section className="dashboard-grid">
        <div className="dashboard-card occupancy-card">
          <div className="card-heading">
            <div>
              <h3>Parking Occupancy</h3>
              <p>Occupied places throughout the day</p>
            </div>

            <Clock size={19} />
          </div>

          <div className="chart-container">
            {loading ? (
              <p className="dashboard-placeholder">Loading chart...</p>
            ) : occupancyData.length === 0 ? (
              <p className="dashboard-placeholder">
                No parking state events recorded today.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={occupancyData}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                  />

                  <XAxis dataKey="time" />

                  <YAxis
                    domain={[0, PARKING_CAPACITY]}
                    allowDecimals={false}
                  />

                  <Tooltip />

                  <Area
                    type="stepAfter"
                    dataKey="occupied"
                    name="Occupied places"
                    stroke="#2563eb"
                    fill="#93c5fd"
                    fillOpacity={0.3}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="dashboard-card system-card">
          <div className="card-heading">
            <div>
              <h3>System Status</h3>
              <p>Cloud backend availability</p>
            </div>
          </div>

          <div className="system-list">
            <div className="system-item">
              <div className="system-name">
                <Server size={19} />
                <span>Cloud Backend</span>
              </div>

              <span
                className={
                  cloudOnline ? "system-online" : "system-offline"
                }
              >
                <span className="connection-dot" />
                {loading ? "Checking..." : cloudOnline ? "Online" : "Offline"}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Recent events */}
      <section className="dashboard-card events-card">
        <div className="card-heading">
          <div>
            <h3>Recent Events</h3>
            <p>Latest activities recorded by the system</p>
          </div>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Event</th>
                <th>Source</th>
                <th>Time</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4}>Loading events...</td>
                </tr>
              ) : recentEvents.length === 0 ? (
                <tr>
                  <td colSpan={4}>No IoT events found.</td>
                </tr>
              ) : (
                recentEvents.map((event) => (
                  <tr key={event._id}>
                    <td>{formatEvent(event)}</td>
                    <td>{event.source}</td>
                    <td>{formatTime(event.timestamp)}</td>
                    <td>
                      <span className="event-badge success">
                        RECORDED
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}