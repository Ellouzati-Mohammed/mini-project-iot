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
  

  console.log('FOG API URL =', API_URL);

  if (!API_URL) {
    throw new Error('URL du sderveur Fogdfgf non configurée.');
  }

  const response = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username, password }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.error?.message || 'Identifiants incorrects.');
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