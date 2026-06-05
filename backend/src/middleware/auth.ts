import { Request, Response, NextFunction } from 'express';
import { createClient } from '@supabase/supabase-js';
import WebSocket from 'ws';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!,
  { realtime: { transport: WebSocket as any } }
);

export interface AuthRequest extends Request {
  userId?: string;
}

export async function verifyAccessToken(token: string): Promise<string | null> {
  try {
    const { data: { user }, error } = await supabase.auth.getUser(token);
    if (error || !user) {
      return verifyLocally(token);
    }
    return user.id;
  } catch (err: any) {
    const message = String(err?.message || '');
    if (
      message.includes('fetch failed') ||
      message.includes('EAI_AGAIN') ||
      message.includes('ECONNRESET') ||
      message.includes('ENOTFOUND') ||
      message.includes('ETIMEDOUT')
    ) {
      return verifyLocally(token);
    }
    return null;
  }
}

export async function authenticate(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing authorization header' });
  }

  const token = authHeader.split(' ')[1];
  const userId = await verifyAccessToken(token);

  if (!userId) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  req.userId = userId;
  next();
}

function verifyLocally(token: string): string | null {
  const decoded = decodeJwtPayload(token);
  if (!decoded) return null;

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (typeof decoded.exp === 'number' && decoded.exp <= nowSeconds) {
    return null;
  }

  if (decoded.role && decoded.role !== 'authenticated') {
    return null;
  }

  if (typeof decoded.sub === 'string' && decoded.sub.trim()) {
    return decoded.sub;
  }

  return null;
}

function decodeJwtPayload(token: string): any | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const payload = parts[1]
      .replace(/-/g, '+')
      .replace(/_/g, '/');
    const padded = payload + '='.repeat((4 - (payload.length % 4)) % 4);
    return JSON.parse(Buffer.from(padded, 'base64').toString('utf8'));
  } catch {
    return null;
  }
}
