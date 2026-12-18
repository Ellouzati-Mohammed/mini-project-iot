
import type { LoginResponse, User } from '../types/auth';

const users = [
  {
    id: '1',
    username: 'client',
    password: 'client123',
    role: 'CLIENT' as const,
  },
  {
    id: '2',
    username: 'admin',
    password: 'admin123',
    role: 'ADMIN' as const,
  },
];

export async function mockLogin(
  username: string,
  password: string
): Promise<LoginResponse> {
  await new Promise(resolve => setTimeout(resolve, 500));

  const account = users.find(
    user =>
      user.username === username &&
      user.password === password
  );

  if (!account) {
    throw new Error('Identifiants incorrects');
  }

  const user: User = {
    id: account.id,
    username: account.username,
    role: account.role,
  };

  return {
    token: `mock-jwt-${account.id}`,
    user,
  };
}
