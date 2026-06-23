import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { query, get, run } from './db';
import crypto from 'crypto';

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'dolexra-super-secret-jwt-key-change-in-production'
);

export interface AdminPayload {
  id: string;
  username: string;
  iat?: number;
  exp?: number;
}

export async function signToken(payload: AdminPayload): Promise<string> {
  return await new SignJWT(payload as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('24h')
    .sign(JWT_SECRET);
}

export async function verifyToken(token: string): Promise<AdminPayload | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return payload as unknown as AdminPayload;
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<AdminPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get('admin_token')?.value;
  if (!token) return null;
  return verifyToken(token);
}

export function generateId(): string {
  return crypto.randomUUID();
}

export function generateRecoveryCodes(count = 8): string[] {
  return Array.from({ length: count }, () =>
    crypto.randomBytes(4).toString('hex').toUpperCase() + '-' +
    crypto.randomBytes(4).toString('hex').toUpperCase()
  );
}
