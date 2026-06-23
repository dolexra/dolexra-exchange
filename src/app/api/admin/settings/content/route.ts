import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { query, run } from '@/lib/db';

// Public GET (no auth) — pages are public
export async function GET() {
  try {
    const pages = await query<{ slug: string; title: string; content: string; updatedAt: string }>(
      `SELECT slug, title, content, updatedAt FROM ContentPage ORDER BY slug ASC`
    );
    return NextResponse.json({ pages });
  } catch (err) {
    return NextResponse.json({ pages: [], error: String(err) });
  }
}

export async function PUT(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await req.json();
    const { slug, title, content } = body;
    if (!slug) return NextResponse.json({ error: 'slug is required' }, { status: 400 });

    await run(
      `INSERT INTO ContentPage (slug, title, content, updatedAt)
       VALUES (?, ?, ?, datetime('now'))
       ON CONFLICT(slug) DO UPDATE SET title=excluded.title, content=excluded.content, updatedAt=excluded.updatedAt`,
      [slug, title ?? slug, content ?? '']
    );
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
