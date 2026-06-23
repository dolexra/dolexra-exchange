import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { get, run } from '@/lib/db';
import crypto from 'crypto';

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const listing = await get(`SELECT * FROM PartnerListing WHERE id = ?`, [id]);
  if (!listing) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ listing });
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { id } = await params;
    const listing = await get<{
      id: string; tokenName: string; listingFee: number;
      partnerId: string; status: string; paymentStatus: string;
    }>(`SELECT * FROM PartnerListing WHERE id = ?`, [id]);
    if (!listing) return NextResponse.json({ error: 'Listing not found' }, { status: 404 });

    const body = await req.json();
    const fields: string[] = [];
    const vals:   unknown[] = [];

    if (body.status !== undefined) {
      const s = ['pending','approved','rejected'].includes(body.status) ? body.status : listing.status;
      fields.push('status = ?'); vals.push(s);
    }
    if (body.paymentStatus !== undefined) {
      const p = body.paymentStatus === 'Paid' ? 'Paid' : 'Pending';
      fields.push('paymentStatus = ?'); vals.push(p);
      if (p === 'Paid') { fields.push('paymentDate = datetime(\'now\')'); }
    }
    if (body.txHash !== undefined) {
      const clean = String(body.txHash).trim().replace(/[^a-fA-F0-9x]/g, '');
      fields.push('txHash = ?'); vals.push(clean);
    }
    if (body.notes !== undefined) {
      fields.push('notes = ?'); vals.push(String(body.notes).slice(0, 2000));
    }
    if (body.listingFee !== undefined) {
      const fee = Math.max(0, parseFloat(String(body.listingFee)) || 0);
      fields.push('listingFee = ?'); vals.push(fee);
    }
    if (body.commissionRate !== undefined) {
      const rate = Math.max(0, Math.min(100, parseFloat(String(body.commissionRate)) || 0));
      fields.push('commissionRate = ?'); vals.push(rate);
      const fee = body.listingFee ?? listing.listingFee;
      fields.push('commissionAmount = ?');
      vals.push(Math.round((fee * rate / 100) * 100) / 100);
      fields.push('commissionOverride = ?'); vals.push(1);
    }

    if (fields.length === 0) return NextResponse.json({ success: true });

    fields.push("updatedAt = datetime('now')");
    vals.push(id);

    await run(`UPDATE PartnerListing SET ${fields.join(', ')} WHERE id = ?`, vals);

    await run(`INSERT INTO AuditLog (id, adminId, action, details) VALUES (?,?,?,?)`,
      [crypto.randomUUID(), session.id, 'LISTING_UPDATE',
       `Updated listing ${id} (${listing.tokenName})`]);

    const updated = await get(`SELECT * FROM PartnerListing WHERE id = ?`, [id]);
    return NextResponse.json({ listing: updated });
  } catch (err) {
    console.error('[PATCH /api/admin/listings/[id]]', err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { id } = await params;
    const listing = await get<{ tokenName: string }>(`SELECT tokenName FROM PartnerListing WHERE id = ?`, [id]);
    if (!listing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    await run(`DELETE FROM PartnerListing WHERE id = ?`, [id]);
    await run(`INSERT INTO AuditLog (id, adminId, action, details) VALUES (?,?,?,?)`,
      [crypto.randomUUID(), session.id, 'LISTING_DELETE', `Deleted listing ${id}`]);

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
