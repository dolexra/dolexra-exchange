import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { query, get } from '@/lib/db';

export async function GET(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const sp      = new URL(req.url).searchParams;
    const search  = sp.get('search')  ?? '';
    const status  = sp.get('status')  ?? '';
    const payment = sp.get('payment') ?? '';
    const page    = Math.max(1, parseInt(sp.get('page')  ?? '1'));
    const limit   = Math.min(50, parseInt(sp.get('limit') ?? '20'));
    const offset  = (page - 1) * limit;

    let where = '1=1';
    const args: unknown[] = [];

    if (search) {
      where += ' AND (tokenName LIKE ? OR tokenSymbol LIKE ? OR contractAddress LIKE ? OR applicantEmail LIKE ? OR applicantName LIKE ?)';
      const like = `%${search}%`;
      args.push(like, like, like, like, like);
    }
    if (status) { where += ' AND status = ?'; args.push(status); }
    if (payment) { where += ' AND paymentStatus = ?'; args.push(payment); }

    const countRow = await get<{ c: number }>(
      `SELECT COUNT(*) as c FROM PartnerListing WHERE partnerId = '' AND ${where}`, args
    );
    const total = countRow?.c ?? 0;

    const listings = await query(
      `SELECT * FROM PartnerListing WHERE partnerId = '' AND ${where}
       ORDER BY createdAt DESC LIMIT ? OFFSET ?`,
      [...args, limit, offset]
    );

    return NextResponse.json({ listings, total, page, limit });
  } catch (err) {
    console.error('[GET /api/admin/listings]', err);
    return NextResponse.json({ listings: [], total: 0, error: String(err) }, { status: 500 });
  }
}
