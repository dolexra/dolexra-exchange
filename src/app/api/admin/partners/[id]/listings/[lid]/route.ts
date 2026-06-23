/**
 * PUT /api/admin/partners/[id]/listings/[lid]
 *
 * Update a listing's payment status, payment date, tx hash, and optionally
 * override the commission rate (recalculates commissionAmount).
 *
 * Replaces: WP Dolexra_Admin::process_update_listing() in class-dlx-admin.php
 */

import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { get, run } from '@/lib/db';
import {
  getPartnerById,
  sanitizeTxHash,
  calculateCommission,
  type PartnerListing,
} from '@/lib/partnerHelpers';
import crypto from 'crypto';

type Params = { params: Promise<{ id: string; lid: string }> };

export async function PUT(req: NextRequest, { params }: Params) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { id, lid } = await params;

    const partner = await getPartnerById(id);
    if (!partner) return NextResponse.json({ error: 'Partner not found' }, { status: 404 });

    const listing = await get<PartnerListing>(
      `SELECT * FROM PartnerListing WHERE id = ? AND partnerId = ?`, [lid, id]
    );
    if (!listing) return NextResponse.json({ error: 'Listing not found' }, { status: 404 });

    const body = await req.json();

    const paymentStatus = body.paymentStatus === 'Paid' ? 'Paid' : 'Pending';
    const paymentDate   = body.paymentDate ? String(body.paymentDate) : null;
    const txHash        = sanitizeTxHash(String(body.txHash ?? listing.txHash ?? ''));

    // Optional per-listing commission override (matches WP process_update_listing)
    const overrideRaw = body.commissionOverrideRate ?? null;
    let commissionRate   = listing.commissionRate;
    let commissionAmount = listing.commissionAmount;
    let commissionOverride = listing.commissionOverride;

    if (overrideRaw !== null && overrideRaw !== '') {
      commissionRate     = Math.max(0, Math.min(100, parseFloat(String(overrideRaw))));
      commissionAmount   = calculateCommission(listing.listingFee, commissionRate);
      commissionOverride = 1;
    }

    await run(
      `UPDATE PartnerListing
       SET paymentStatus=?, paymentDate=?, txHash=?,
           commissionRate=?, commissionAmount=?, commissionOverride=?,
           updatedAt=datetime('now')
       WHERE id=?`,
      [paymentStatus, paymentDate, txHash, commissionRate, commissionAmount, commissionOverride, lid]
    );

    await run(
      `INSERT INTO AuditLog (id, adminId, action, details) VALUES (?,?,?,?)`,
      [
        crypto.randomUUID(), session.id, 'PARTNER_LISTING_UPDATE',
        `Updated listing ${lid} for ${partner.partnerCode}: status=${paymentStatus}${txHash ? ', txHash=' + txHash : ''}`,
      ]
    );

    const updated = await get<PartnerListing>(`SELECT * FROM PartnerListing WHERE id = ?`, [lid]);
    return NextResponse.json({ listing: updated });
  } catch (err) {
    console.error('[PUT /api/admin/partners/[id]/listings/[lid]]', err);
    return NextResponse.json({ error: 'Failed to update listing' }, { status: 500 });
  }
}
