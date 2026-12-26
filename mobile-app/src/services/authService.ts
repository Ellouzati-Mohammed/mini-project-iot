import { saveAuthData, clearAuthData } from './tokenStorage';

const API_URL = process.env.EXPO_PUBLIC_FOG_API_URL;

export interface AuthUser {
  id: number;
  username: string;
  role: 'ADMIN' | 'CLIENT';
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export async function login(
  username: string,
  password: string
): Promise<AuthResponse> {
  


  if (!API_URL) {
    throw new Error('URL du serveur Fog non configurée.');
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username, password }),
  });
  } catch {
    throw new Error('Serveur Fog injoignable. Vérifiez le réseau.');
  }

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      response.status === 429
        ? 'Trop de tentatives. Réessayez plus tard.'
        : response.status === 401
          ? 'Nom d’utilisateur ou mot de passe incorrect.'
          : 'Erreur du serveur Fog.'
    );
  }

  if (!data.token || !data.user) {
    throw new Error('Réponse invalide du serveur.');
  }

  await saveAuthData(data.token, data.user);
  return data;
}

export async function logout(): Promise<void> {
  await clearAuthData();
}