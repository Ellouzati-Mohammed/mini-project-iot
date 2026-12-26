import { fileURLToPath } from "node:url";

const defaultOutbox = fileURLToPath(new URL("../../data/outbox.jsonl", import.meta.url));

export function loadConfig(env = process.env) {
  const users = [
    { id: 1, role: "ADMIN", username: env.ADMIN_USERNAME, password: env.ADMIN_PASSWORD },
    { id: 2, role: "CLIENT", username: env.CLIENT_USERNAME, password: env.CLIENT_PASSWORD },
  ];

  if (users.some((user) => !user.username || !user.password)) {
    throw new Error("Set ADMIN_USERNAME, ADMIN_PASSWORD, CLIENT_USERNAME and CLIENT_PASSWORD in .env.");
  }

  return {
    port: Number(env.PORT || 3000),
    users,
    jwt: { secret: env.JWT_SECRET, expiresIn: env.JWT_EXPIRES_IN || "8h" },
    capacity: Number(env.PARKING_CAPACITY || 2),
    debounceMs: Number(env.DEBOUNCE_MS || 300),
    cloud: {
      url: (env.CLOUD_API_URL || "http://localhost:4000/api").replace(/\/+$/, ""),
      timeoutMs: Number(env.CLOUD_TIMEOUT_MS || 3000),
      retryMs: Number(env.CLOUD_RETRY_MS || 5000),
      outboxFile: env.CLOUD_OUTBOX_FILE || defaultOutbox,
    },
  };
}
