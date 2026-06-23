import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { get, run } from '@/lib/db';
import crypto from 'crypto';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { id } = await params;
    const token = await get('SELECT * FROM Token WHERE id = ?', [id]);
    if (!token) return NextResponse.json({ error: 'Token not found' }, { status: 404 });
    return NextResponse.json({ token });
  } catch (err) {
    console.error('[GET /api/admin/tokens/[id]] failed:', err);
    return NextResponse.json({ error: 'Failed to load token' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { id } = await params;

    const existing = await get<{ id: string; symbol: string }>('SELECT * FROM Token WHERE id = ?', [id]);
    if (!existing) return NextResponse.json({ error: 'Token not found' }, { status: 404 });

    const body = await req.json();
    const { name, symbol, network, contractAddress, logoUrl, websiteUrl,
      whitepaperUrl, twitterUrl, telegramUrl, geckoTerminalUrl, decimals, isActive, isVerified } = body;

    await run(
      `UPDATE Token SET name=?,symbol=?,network=?,contractAddress=?,logoUrl=?,websiteUrl=?,
       whitepaperUrl=?,twitterUrl=?,telegramUrl=?,geckoTerminalUrl=?,decimals=?,
       isActive=?,isVerified=?,updatedAt=datetime('now') WHERE id=?`,
      [name, symbol, network, contractAddress, logoUrl || null, websiteUrl || null,
       whitepaperUrl || null, twitterUrl || null, telegramUrl || null, geckoTerminalUrl || null,
       decimals, isActive ? 1 : 0, isVerified ? 1 : 0, id]
    );

    await run('INSERT INTO AuditLog (id, adminId, action, details) VALUES (?, ?, ?, ?)',
      [crypto.randomUUID(), session.id, 'TOKEN_EDIT', `Edited token: ${symbol}`]);

    const token = await get('SELECT * FROM Token WHERE id = ?', [id]);
    return NextResponse.json({ token });
  } catch (err) {
    console.error('[PUT /api/admin/tokens/[id]] failed:', err);
    return NextResponse.json({ error: 'Failed to update token' }, { status: 500 });
  }
}

// Lightweight partial update — used by the Admin Token Registry's
// "Enable for Liquidity" toggle so a single flag can be flipped without
// resending the full edit form (and without risk of overwriting other
// fields from a stale form state).
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { id } = await params;

    const existing = await get<{ id: string; symbol: string }>('SELECT * FROM Token WHERE id = ?', [id]);
    if (!existing) return NextResponse.json({ error: 'Token not found' }, { status: 404 });

    const body = await req.json();

    if (typeof body.isLiquidityEnabled !== 'boolean') {
      return NextResponse.json({ error: 'isLiquidityEnabled (boolean) is required' }, { status: 400 });
    }

    await run(
      `UPDATE Token SET isLiquidityEnabled=?, updatedAt=datetime('now') WHERE id=?`,
      [body.isLiquidityEnabled ? 1 : 0, id]
    );

    await run('INSERT INTO AuditLog (id, adminId, action, details) VALUES (?, ?, ?, ?)', [
      crypto.randomUUID(),
      session.id,
      'TOKEN_LIQUIDITY_TOGGLE',
      `${body.isLiquidityEnabled ? 'Enabled' : 'Disabled'} liquidity for token: ${existing.symbol}`,
    ]);

    const token = await get('SELECT * FROM Token WHERE id = ?', [id]);
    return NextResponse.json({ token });
  } catch (err) {
    console.error('[PATCH /api/admin/tokens/[id]] failed:', err);
    return NextResponse.json({ error: 'Failed to update token' }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { id } = await params;

    const token = await get<{ symbol: string }>('SELECT symbol FROM Token WHERE id = ?', [id]);
    if (!token) return NextResponse.json({ error: 'Token not found' }, { status: 404 });

    await run('DELETE FROM Token WHERE id = ?', [id]);
    await run('INSERT INTO AuditLog (id, adminId, action, details) VALUES (?, ?, ?, ?)',
      [crypto.randomUUID(), session.id, 'TOKEN_DELETE', `Deleted token: ${token.symbol}`]);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[DELETE /api/admin/tokens/[id]] failed:', err);
    return NextResponse.json({ error: 'Failed to delete token' }, { status: 500 });
  }
}
