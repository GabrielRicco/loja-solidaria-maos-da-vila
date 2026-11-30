import 'express';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      corpoBruto?: string;
      admin?: { id: number; nome: string; email: string };
      parceiro?: { id: number; nome: string };
    }
  }
}

export {};
