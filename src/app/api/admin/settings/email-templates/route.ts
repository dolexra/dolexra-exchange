import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { query, run } from '@/lib/db';

const EMAIL_KEYS = [
  'listing_autoreply_subject',
  'listing_autoreply_body',
  'listing_admin_subject',
  'listing_admin_body',
];

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const rows = await query<{ key: string; value: string }>(
      `SELECT key, value FROM SystemSettings WHERE key IN (${EMAIL_KEYS.map(() => '?').join(',')})`,
      EMAIL_KEYS
    );
    const templates: Record<string, string> = {};
    for (const row of rows) templates[row.key] = row.value;
    return NextResponse.json({ templates });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await req.json();
    for (const key of EMAIL_KEYS) {
      if (body[key] !== undefined) {
        await run(
          `INSERT INTO SystemSettings (key, value, updatedAt)
           VALUES (?, ?, datetime('now'))
           ON CONFLICT(key) DO UPDATE SET value=excluded.value, updatedAt=excluded.updatedAt`,
          [key, String(body[key])]
        );
      }
    }
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
