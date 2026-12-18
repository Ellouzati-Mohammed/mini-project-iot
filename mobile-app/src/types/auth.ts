
export type UserRole = 'CLIENT' | 'ADMIN';

export interface User {
  id: string;
  username: string;
  role: UserRole;
}

export interface LoginResponse {
  token: string;
  user: User;
}
