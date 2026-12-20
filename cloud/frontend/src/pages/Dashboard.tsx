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
  Radio,
  Clock,
} from "lucide-react";

// Temporary demo data
const occupancyData = [
  { time: "08:00", occupied: 0 },
  { time: "09:00", occupied: 1 },
  { time: "10:00", occupied: 1 },
  { time: "11:00", occupied: 2 },
  { time: "12:00", occupied: 1 },
  { time: "13:00", occupied: 2 },
  { time: "14:00", occupied: 1 },
  { time: "15:00", occupied: 1 },
];

const recentEvents = [
  {
    id: 1,
    event: "Place 1 occupied",
    source: "PC1",
    time: "15:02",
    status: "OK",
  },
  {
    id: 2,
    event: "Barrier opened",
    source: "PC2",
    time: "14:48",
    status: "OK",
  },
  {
    id: 3,
    event: "Place 2 became free",
    source: "PC1",
    time: "14:35",
    status: "OK",
  },
  {
    id: 4,
    event: "Unauthorized barrier attempt",
    source: "Mobile",
    time: "14:20",
    status: "DENIED",
  },
];

const systemStatus = [
  { name: "Fog Server", status: "Online", icon: Server },
  { name: "ESP32 PC1", status: "Online", icon: Radio },
  { name: "ESP32 PC2", status: "Online", icon: Radio },
];

export default function Dashboard() {
  return (
    <div className="dashboard">
      <div className="dashboard-heading">
        <div>
          <h2>Parking Overview</h2>
          <p>Monitor your Smart Parking system.</p>
        </div>
        <span className="demo-badge">Demo data</span>
      </div>

      {/* Statistics */}
      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon blue">
            <Car size={21} />
          </div>
          <div>
            <p>Occupied Places</p>
            <h3>1 <span>/ 2</span></h3>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon green">
            <ParkingCircle size={21} />
          </div>
          <div>
            <p>Available Places</p>
            <h3>1</h3>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon purple">
            <Activity size={21} />
          </div>
          <div>
            <p>Occupancy Rate</p>
            <h3>50%</h3>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon orange">
            <AlertTriangle size={21} />
          </div>
          <div>
            <p>Events Today</p>
            <h3>24</h3>
          </div>
        </div>
      </section>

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
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={occupancyData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="time" />
                <YAxis domain={[0, 2]} allowDecimals={false} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="occupied"
                  stroke="#2563eb"
                  fill="#93c5fd"
                  fillOpacity={0.3}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="dashboard-card system-card">
          <div className="card-heading">
            <div>
              <h3>System Status</h3>
              <p>Connected components</p>
            </div>
          </div>

          <div className="system-list">
            {systemStatus.map((item) => {
              const Icon = item.icon;

              return (
                <div className="system-item" key={item.name}>
                  <div className="system-name">
                    <Icon size={19} />
                    <span>{item.name}</span>
                  </div>

                  <span className="system-online">
                    <span className="connection-dot" />
                    {item.status}
                  </span>
                </div>
              );
            })}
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
              {recentEvents.map((event) => (
                <tr key={event.id}>
                  <td>{event.event}</td>
                  <td>{event.source}</td>
                  <td>{event.time}</td>
                  <td>
                    <span
                      className={`event-badge ${
                        event.status === "OK" ? "success" : "denied"
                      }`}
                    >
                      {event.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}