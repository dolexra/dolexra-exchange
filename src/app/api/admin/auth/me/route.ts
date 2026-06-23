import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { get } from '@/lib/db';

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const admin = await get<{ id: string; username: string; email: string; isFirstLogin: number; twoFactorEnabled: number }>(
      'SELECT id, username, email, isFirstLogin, twoFactorEnabled FROM Admin WHERE id = ?',
      [session.id]
    );
    if (!admin) {
      return NextResponse.json({ error: 'Admin not found' }, { status: 404 });
    }
    return NextResponse.json({ admin });
  } catch (err) {
    console.error('[GET /api/admin/auth/me] failed:', err);
    return NextResponse.json({ error: 'Failed to load admin session' }, { status: 500 });
  }
}
