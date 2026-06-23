import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { query, get, run } from '@/lib/db';
import { signToken, generateId } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const { username, password, otpCode } = await req.json();

    if (!username || !password) {
      return NextResponse.json({ error: 'Username and password required' }, { status: 400 });
    }

    const admin = await get<{
      id: string; username: string; passwordHash: string;
      twoFactorEnabled: number; twoFactorSecret: string;
      isFirstLogin: number; recoveryCodes: string;
    }>('SELECT * FROM Admin WHERE username = ?', [username]);

    if (!admin) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    const valid = await bcrypt.compare(password, admin.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    if (admin.twoFactorEnabled) {
      if (!otpCode) {
        return NextResponse.json({ require2FA: true }, { status: 200 });
      }
      const speakeasy = await import('speakeasy');
      const verified = speakeasy.default.totp.verify({
        secret: admin.twoFactorSecret,
        encoding: 'base32',
        token: otpCode,
        window: 2,
      });

      if (!verified) {
        if (admin.recoveryCodes) {
          const codes: string[] = JSON.parse(admin.recoveryCodes);
          let matched = false;
          const updatedCodes: string[] = [];
          for (const code of codes) {
            if (await bcrypt.compare(otpCode, code)) {
              matched = true;
            } else {
              updatedCodes.push(code);
            }
          }
          if (matched) {
            await run('UPDATE Admin SET recoveryCodes = ?, updatedAt = datetime(\'now\') WHERE id = ?',
              [JSON.stringify(updatedCodes), admin.id]);
          } else {
            return NextResponse.json({ error: 'Invalid OTP code' }, { status: 401 });
          }
        } else {
          return NextResponse.json({ error: 'Invalid OTP code' }, { status: 401 });
        }
      }
    }

    const token = await signToken({ id: admin.id, username: admin.username });

    await run('INSERT INTO AuditLog (id, adminId, action, ipAddress) VALUES (?, ?, ?, ?)',
      [generateId(), admin.id, 'LOGIN', req.headers.get('x-forwarded-for') || 'unknown']);

    await run('UPDATE Admin SET updatedAt = datetime(\'now\') WHERE id = ?', [admin.id]);

    const response = NextResponse.json({
      success: true,
      isFirstLogin: admin.isFirstLogin === 1,
      admin: { id: admin.id, username: admin.username }
    });

    response.cookies.set('admin_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 86400,
      path: '/',
    });

    return response;
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}