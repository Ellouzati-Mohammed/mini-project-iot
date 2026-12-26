
import { getToken } from './tokenStorage';

 const API_URL = process.env.EXPO_PUBLIC_FOG_API_URL!;

export async function apiRequest(
  endpoint: string,
  options: RequestInit = {}
) {
  if (!API_URL) {
    throw new Error('URL du serveur Fog non configurée.');
  }

  const token = await getToken();

  let response: Response;
  try {
    response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  } catch {
    throw new Error('Serveur Fog injoignable. Vérifiez le réseau.');
  }

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data?.error?.message ||
      data?.message ||
      'Erreur lors de la requête API.'
    );
  }

  return data;
}
