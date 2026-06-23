/**
 * GET  /api/admin/partners/[id]/listings  — all listings for a partner
 * POST /api/admin/partners/[id]/listings  — add a new listing with commission calculation
 *
 * Replaces: WP Dolexra_Admin::process_add_listing() in class-dlx-admin.php
 *
 * Commission resolution (exact port of WP logic):
 *   1. Per-listing commissionOverride param (highest priority)
 *   2. Partner-level commissionOverride
 *   3. Tier rate: listings 1–5 → 10%, 6–10 → 15%, 11+ → 20%
 *
 * commissionAmount = round(listingFee × rate / 100, 2)
 */

import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { query, run, get } from '@/lib/db';
import {
  getPartnerById,
  resolveCommissionRate,
  calculateCommission,
  type PartnerListing,
} from '@/lib/partnerHelpers';
import crypto from 'crypto';

type Params = { params: Promise<{ id: string }> };

// ─── GET ──────────────────────────────────────────────────────────────────────

export async function GET(_req: NextRequest, { params }: Params) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { id } = await params;
    const listings = await query<PartnerListing>(
      `SELECT * FROM PartnerListing WHERE partnerId = ? ORDER BY createdAt DESC`, [id]
    );
    return NextResponse.json({ listings });
  } catch (err) {
    console.error('[GET /api/admin/partners/[id]/listings]', err);
    return NextResponse.json({ listings: [], error: 'Failed to load listings' }, { status: 500 });
  }
}

// ─── POST ─────────────────────────────────────────────────────────────────────

export async function POST(req: NextRequest, { params }: Params) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { id } = await params;
    const partner = await getPartnerById(id);
    if (!partner) return NextResponse.json({ error: 'Partner not found' }, { status: 404 });

    const body = await req.json();

    const tokenName       = String(body.tokenName       ?? '').trim();
    const contractAddress = String(body.contractAddress ?? '').trim();
    const listingDate     = body.listingDate ? String(body.listingDate) : null;
    const pkg             = body.package === 'Promo' ? 'Promo' : 'Standard';
    const listingFee      = Math.max(0, parseFloat(String(body.listingFee ?? '0')));

    if (!tokenName || !contractAddress) {
      return NextResponse.json({ error: 'tokenName and contractAddress are required.' }, { status: 400 });
    }

    // Commission calculation (port of WP process_add_listing)
    const { rate, isOverride } = await resolveCommissionRate(
      id,
      partner.commissionOverride,
      body.commissionOverride ?? null,
    );
    const commissionAmount = calculateCommission(listingFee, rate);

    const lid = crypto.randomUUID();
    await run(
      `INSERT INTO PartnerListing
         (id, partnerId, tokenName, contractAddress, listingDate, package,
          listingFee, commissionRate, commissionAmount, commissionOverride,
          paymentStatus, paymentDate, txHash, createdAt, updatedAt)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,datetime('now'),datetime('now'))`,
      [
        lid, id, tokenName, contractAddress,
        listingDate, pkg,
        listingFee, rate, commissionAmount,
        isOverride ? 1 : 0,
        'Pending', null, '',
      ]
    );

    await run(
      `INSERT INTO AuditLog (id, adminId, action, details) VALUES (?,?,?,?)`,
      [
        crypto.randomUUID(), session.id, 'PARTNER_LISTING_ADD',
        `Added listing "${tokenName}" for partner ${partner.partnerCode} — fee: ${listingFee} USDT, commission: ${commissionAmount} USDT @ ${rate}%`,
      ]
    );

    const listing = await get<PartnerListing>(`SELECT * FROM PartnerListing WHERE id = ?`, [lid]);
    return NextResponse.json({ listing }, { status: 201 });
  } catch (err) {
    console.error('[POST /api/admin/partners/[id]/listings]', err);
    return NextResponse.json({ error: 'Failed to add listing' }, { status: 500 });
  }
}
