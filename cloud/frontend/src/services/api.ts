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

export default api;