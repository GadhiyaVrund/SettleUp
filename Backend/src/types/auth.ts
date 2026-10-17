export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthContext {
  user: AuthUser;
  sessionId: string;
}
