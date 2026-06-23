import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getAdminSession } from '@/lib/auth';
import { get, run } from '@/lib/db';
import crypto from 'crypto';

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

export async function POST(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { currentPassword, newPassword } = await req.json();

    if (!PASSWORD_REGEX.test(newPassword)) {
      return NextResponse.json({
        error: 'Password must be at least 8 characters with uppercase, lowercase, number, and special character'
      }, { status: 400 });
    }

    const admin = await get<{ passwordHash: string }>('SELECT passwordHash FROM Admin WHERE id = ?', [session.id]);
    if (!admin) return NextResponse.json({ error: 'Admin not found' }, { status: 404 });

    const adminFull = await get<{ isFirstLogin: number }>('SELECT isFirstLogin FROM Admin WHERE id = ?', [session.id]);
    if (adminFull?.isFirstLogin !== 1) {
      const valid = await bcrypt.compare(currentPassword, admin.passwordHash);
      if (!valid) return NextResponse.json({ error: 'Current password is incorrect' }, { status: 400 });
    }

    const hash = await bcrypt.hash(newPassword, 12);
    
    await run('UPDATE Admin SET passwordHash = ?, isFirstLogin = 0, updatedAt = datetime(\'now\') WHERE id = ?',
      [hash, session.id]);

    await run('INSERT INTO AuditLog (id, adminId, action) VALUES (?, ?, ?)',
      [crypto.randomUUID(), session.id, 'PASSWORD_CHANGE']);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Settings password change error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}