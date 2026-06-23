import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

// PUBLIC token list — consumed by useTokenStore.fetchTokens(), which feeds
// Swap, Liquidity, the Home page market table, and the ticker. This route
// must never require authentication; it is not the Admin Token Registry.
// (The admin equivalent, with pagination/search/auth, lives separately at
// /api/admin/tokens — do not merge these two routes again.)
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const activeOnly = searchParams.get('active') !== 'false';

    let sql = 'SELECT * FROM Token';
    if (activeOnly) sql += ' WHERE isActive = 1';
    sql += ' ORDER BY symbol ASC';

    const tokens = await query(sql);
    return NextResponse.json({ tokens });
  } catch (err) {
    console.error('[GET /api/tokens] Database query failed:', err);
    return NextResponse.json(
      { tokens: [], error: 'Failed to load tokens. Check server logs for details.' },
      { status: 500 }
    );
  }
}
