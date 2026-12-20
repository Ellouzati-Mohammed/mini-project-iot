import { useLocation } from "react-router-dom";

const pageTitles: Record<string, string> = {
  "/": "Dashboard",
  "/history": "IoT History",
  "/audit-logs": "Audit Logs",
  "/chatbot": "AI Assistant",
};

export default function Navbar() {
  const location = useLocation();
  const title = pageTitles[location.pathname] || "Dashboard";

  return (
    <header className="navbar">
      <div>
        <h1>{title}</h1>
        <p>Smart Parking Monitoring System</p>
      </div>

      <div className="navbar-right">
        <span className="status-indicator">
          <span className="connection-dot" />
          System
        </span>
      </div>
    </header>
  );
}