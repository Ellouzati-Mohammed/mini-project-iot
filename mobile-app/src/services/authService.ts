
import type { LoginResponse } from '../types/auth';
import { mockLogin } from '../mocks/mockAuth';

const USE_MOCK_AUTH = true;

export async function login(
  username: string,
  password: string
): Promise<LoginResponse> {
  if (USE_MOCK_AUTH) {
    return mockLogin(username, password);
  }

  // À remplacer par l'API réelle du Fog.
  throw new Error('Authentication API not implemented');
}
