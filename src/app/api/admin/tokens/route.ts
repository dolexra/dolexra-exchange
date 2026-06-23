import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { query, run, get } from '@/lib/db';
import crypto from 'crypto';

export async function GET(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const search = searchParams.get('search') || '';
  const network = searchParams.get('network') || '';
  const status = searchParams.get('status') || '';
  const page = parseInt(searchParams.get('page') || '1');
  const limit = parseInt(searchParams.get('limit') || '20');
  const offset = (page - 1) * limit;

  // Build the WHERE clause and its params once, then reuse for both the
  // count query and the paginated select. The previous version tried to
  // derive the count query by slicing the already-built `sql` string at
  // the position of " AND" — but when zero filters are applied (the
  // default view, no search/network/status set), sql.indexOf(' AND')
  // returns -1, and sql.slice(-1) returns just the last character of the
  // string ("1" from "WHERE 1=1"), producing the malformed query
  // "WHERE 1=1=1". That's why the table could render real rows while the
  // total count silently came back as 0.
  let whereClause = '1=1';
  const params: unknown[] = [];

  if (search) {
    whereClause += ' AND (name LIKE ? OR symbol LIKE ? OR contractAddress LIKE ?)';
    const s = `%${search}%`;
    params.push(s, s, s);
  }
  if (network) { whereClause += ' AND network = ?'; params.push(network); }
  if (status === 'active') { whereClause += ' AND isActive = 1'; }
  if (status === 'inactive') { whereClause += ' AND isActive = 0'; }

  const countResult = await query<{ count: number }>(
    `SELECT count(*) as count FROM Token WHERE ${whereClause}`,
    params
  );
  const total = countResult[0]?.count || 0;

  const tokens = await query(
    `SELECT * FROM Token WHERE ${whereClause} ORDER BY createdAt DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  return NextResponse.json({ tokens, total, page, limit });
}

export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const { name, symbol, network = 'BSC', contractAddress, logoUrl, websiteUrl,
    whitepaperUrl, twitterUrl, telegramUrl, geckoTerminalUrl, decimals = 18 } = body;

  if (!name || !symbol || !contractAddress) {
    return NextResponse.json({ error: 'Name, symbol, and contract address are required' }, { status: 400 });
  }

  const id = crypto.randomUUID();
  await run(
    `INSERT INTO Token (id,name,symbol,network,contractAddress,logoUrl,websiteUrl,whitepaperUrl,twitterUrl,telegramUrl,geckoTerminalUrl,decimals,isActive,isVerified)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,1,0)`,
    [id, name, symbol, network, contractAddress, logoUrl || null, websiteUrl || null,
     whitepaperUrl || null, twitterUrl || null, telegramUrl || null, geckoTerminalUrl || null, decimals]
  );

  await run('INSERT INTO AuditLog (id, adminId, action, details) VALUES (?, ?, ?, ?)',
    [crypto.randomUUID(), session.id, 'TOKEN_ADD', `Added token: ${symbol}`]);

  const token = await get('SELECT * FROM Token WHERE id = ?', [id]);
  return NextResponse.json({ token }, { status: 201 });
}
