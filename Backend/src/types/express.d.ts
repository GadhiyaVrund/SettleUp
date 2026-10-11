declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        name: string | null;
        email: string;
        phone: string | null;
        createdAt: Date;
      };
      userId?: string;
    }
  }
}

export {};
