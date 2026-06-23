import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { get, run } from '@/lib/db';
import crypto from 'crypto';

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const speakeasy = (await import('speakeasy')).default;
    const secret = speakeasy.generateSecret({ name: `Dolexra (${session.username})`, length: 20 });

    const QRCode = (await import('qrcode')).default;
    const qrDataUrl = await QRCode.toDataURL(secret.otpauth_url!);

    // Store temp secret
    await run('UPDATE Admin SET twoFactorSecret = ? WHERE id = ?', [secret.base32, session.id]);

    return NextResponse.json({ secret: secret.base32, qrCode: qrDataUrl });
  } catch (err) {
    console.error('[GET /api/admin/auth/2fa] failed:', err);
    return NextResponse.json({ error: 'Failed to generate 2FA secret' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { token, action } = await req.json();
    const admin = await get<{ twoFactorSecret: string; twoFactorEnabled: number }>(
      'SELECT twoFactorSecret, twoFactorEnabled FROM Admin WHERE id = ?', [session.id]
    );

    if (!admin) return NextResponse.json({ error: 'Admin not found' }, { status: 404 });

    if (action === 'enable') {
      const speakeasy = (await import('speakeasy')).default;
      const verified = speakeasy.totp.verify({
        secret: admin.twoFactorSecret,
        encoding: 'base32',
        token,
        window: 2,
      });
      if (!verified) return NextResponse.json({ error: 'Invalid OTP' }, { status: 400 });

      await run('UPDATE Admin SET twoFactorEnabled = 1, updatedAt = datetime("now") WHERE id = ?', [session.id]);
      await run('INSERT INTO AuditLog (id, adminId, action) VALUES (?, ?, ?)',
        [crypto.randomUUID(), session.id, '2FA_ENABLE']);
      return NextResponse.json({ success: true });
    }

    if (action === 'disable') {
      await run('UPDATE Admin SET twoFactorEnabled = 0, twoFactorSecret = NULL, updatedAt = datetime("now") WHERE id = ?', [session.id]);
      await run('INSERT INTO AuditLog (id, adminId, action) VALUES (?, ?, ?)',
        [crypto.randomUUID(), session.id, '2FA_DISABLE']);
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err) {
    console.error('[POST /api/admin/auth/2fa] failed:', err);
    return NextResponse.json({ error: 'Failed to process 2FA request' }, { status: 500 });
  }
}
