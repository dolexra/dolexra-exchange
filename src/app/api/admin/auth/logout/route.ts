import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { run } from '@/lib/db';
import crypto from 'crypto';

export async function POST() {
  try {
    const session = await getAdminSession();
    if (session) {
      await run('INSERT INTO AuditLog (id, adminId, action) VALUES (?, ?, ?)',
        [crypto.randomUUID(), session.id, 'LOGOUT']);
    }
  } catch (err) {
    // Logging the logout action is best-effort — never block the actual
    // logout (cookie clearing) over an audit-log write failure.
    console.error('[POST /api/admin/auth/logout] Audit log write failed:', err);
  }
  const response = NextResponse.json({ success: true });
  response.cookies.delete('admin_token');
  return response;
}
