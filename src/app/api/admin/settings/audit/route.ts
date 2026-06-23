import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { query } from '@/lib/db';

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const logs = await query(
      'SELECT * FROM AuditLog WHERE adminId = ? ORDER BY createdAt DESC LIMIT 100',
      [session.id]
    );

    return NextResponse.json({ logs });
  } catch (err) {
    console.error('[GET /api/admin/settings/audit] failed:', err);
    return NextResponse.json({ logs: [], error: 'Failed to load audit log' }, { status: 500 });
  }
}
