import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:4000/api",
  headers: {
    "Content-Type": "application/json",
  },
});

export interface IotEvent {
  _id: string;
  source: string;
  event_type: string;
  entity: string;
  value: unknown;
  global_occupancy: number | null;
  metadata: Record<string, unknown> | null;
  timestamp: string;
}

export interface PaginatedResponse<T> {
  success: boolean;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  data: T[];
}

export interface HealthResponse {
  success: boolean;
  message: string;
}

export interface AuditLog {
  _id: string;
  event_type: string;
  action: string;
  actor_id?: string;
  actor_username?: string;
  result: string;
  reason?: string;
  resource?: string;
  ip_address?: string;
  metadata?: Record<string, unknown>;
  fog_event_id?: string;
  created_at: string;
}

export interface ChatSource {
  collection: string;
  id: string;
  source?: string;
  event_type: string;
  entity?: string;
  value?: unknown;
  global_occupancy?: number | null;
  timestamp?: string;
  action?: string;
  actor_username?: string;
  result?: string;
  reason?: string;
  resource?: string;
  ip_address?: string;
  created_at?: string;
}

export interface ChatResponse {
  success: boolean;
  question: string;
  answer: string;
  sources: ChatSource[];
}

export const sendChatMessage = async (question: string) => {
  const response = await api.post<ChatResponse>("/chat", {
    question,
  });

  return response.data;
};

export const getHealth = async () => {
  const response = await api.get<HealthResponse>("/health");
  return response.data;
};

export const getIotEvents = async (page = 1, limit = 100) => {
  const response = await api.get<PaginatedResponse<IotEvent>>("/iot", {
    params: { page, limit },
  });

  return response.data;
};

export const getAuditLogs = async (page = 1, limit = 100) => {
  const response = await api.get<PaginatedResponse<AuditLog>>("/audit", {
    params: { page, limit },
  });

  return response.data;
};

export default api;