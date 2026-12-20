import { NavLink } from "react-router-dom";

const navigation = [
  { name: "Dashboard", path: "/", icon: "▦" },
  { name: "IoT History", path: "/history", icon: "◷" },
  { name: "Audit Logs", path: "/audit-logs", icon: "≡" },
  { name: "AI Assistant", path: "/chatbot", icon: "✧" },
];

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-icon">P</div>
        <div>
          <h2>Smart Parking</h2>
          <span>Cloud Dashboard</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        <p className="nav-label">MENU</p>

        {navigation.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === "/"}
            className={({ isActive }) =>
              `nav-link ${isActive ? "active" : ""}`
            }
          >
            <span className="nav-icon">{item.icon}</span>
            <span>{item.name}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <span className="connection-dot" />
        Cloud dashboard
      </div>
    </aside>
  );
}