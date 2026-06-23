/**
 * GET    /api/admin/partners/[id]  — get full partner + listings + stats
 * PUT    /api/admin/partners/[id]  — update partner profile / status / override
 * DELETE /api/admin/partners/[id]  — delete partner and all listings
 *
 * Replaces: WP Dolexra_Admin::render_edit_page(), process_update_partner(),
 *            delete_partner() in class-dlx-admin.php
 */

import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { get, run, query } from '@/lib/db';
import {
  getPartnerById,
  getPartnerStats,
  sanitizeWallet,
  sanitizeTxHash,
  getTierLabel,
  type Partner,
  type PartnerListing,
} from '@/lib/partnerHelpers';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

type Params = { params: Promise<{ id: string }> };

// ─── GET ──────────────────────────────────────────────────────────────────────

export async function GET(_req: NextRequest, { params }: Params) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { id } = await params;
    const partner = await getPartnerById(id);
    if (!partner) return NextResponse.json({ error: 'Partner not found' }, { status: 404 });

    const stats    = await getPartnerStats(id);
    const listings = await query<PartnerListing>(
      `SELECT * FROM PartnerListing WHERE partnerId = ? ORDER BY createdAt DESC`, [id]
    );

    let websiteUrls: string[] = [];
    try { websiteUrls = JSON.parse(partner.websiteUrls); } catch {}

    return NextResponse.json({
      partner: { ...partner, websiteUrls, passwordHash: undefined },
      stats:   { ...stats, tierLabel: getTierLabel(stats.currentTierRate) },
      listings,
    });
  } catch (err) {
    console.error('[GET /api/admin/partners/[id]]', err);
    return NextResponse.json({ error: 'Failed to load partner' }, { status: 500 });
  }
}

// ─── PUT ──────────────────────────────────────────────────────────────────────

export async function PUT(req: NextRequest, { params }: Params) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { id } = await params;
    const partner = await getPartnerById(id);
    if (!partner) return NextResponse.json({ error: 'Partner not found' }, { status: 404 });

    const body = await req.json();

    const name       = String(body.name      ?? partner.name).trim().slice(0, 190);
    const email      = String(body.email     ?? partner.email).trim().toLowerCase().slice(0, 190);
    const telegramId = String(body.telegramId ?? partner.telegramId).trim().slice(0, 190);
    const walletAddress = sanitizeWallet(String(body.walletAddress ?? partner.walletAddress)).slice(0, 255);
    const country    = String(body.country   ?? partner.country).trim().slice(0, 190);
    const status     = body.status === 'active' ? 'active' : 'inactive';

    // commissionOverride: empty string → null (clear override); number → validated float
    const overrideRaw = body.commissionOverride;
    const commissionOverride: number | null =
      overrideRaw === null || overrideRaw === '' || overrideRaw === undefined
        ? null
        : Math.max(0, Math.min(100, parseFloat(String(overrideRaw))));

    // Optional password reset
    let passwordHash = partner.passwordHash;
    if (body.newPassword && String(body.newPassword).trim().length >= 8) {
      passwordHash = await bcrypt.hash(String(body.newPassword).trim(), 12);
    }

    await run(
      `UPDATE Partner SET name=?, email=?, telegramId=?, walletAddress=?, country=?,
       status=?, commissionOverride=?, passwordHash=?, updatedAt=datetime('now')
       WHERE id=?`,
      [name, email, telegramId, walletAddress, country, status, commissionOverride, passwordHash, id]
    );

    await run(
      `INSERT INTO AuditLog (id, adminId, action, details) VALUES (?,?,?,?)`,
      [crypto.randomUUID(), session.id, 'PARTNER_UPDATE', `Updated partner ${partner.partnerCode}`]
    );

    const updated = await getPartnerById(id);
    return NextResponse.json({ partner: { ...updated, passwordHash: undefined } });
  } catch (err) {
    console.error('[PUT /api/admin/partners/[id]]', err);
    return NextResponse.json({ error: 'Failed to update partner' }, { status: 500 });
  }
}

// ─── DELETE ───────────────────────────────────────────────────────────────────

export async function DELETE(_req: NextRequest, { params }: Params) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { id } = await params;
    const partner = await getPartnerById(id);
    if (!partner) return NextResponse.json({ error: 'Partner not found' }, { status: 404 });

    // Delete listings first (WP: delete_partner() does this explicitly before
    // the partner row to avoid FK constraint issues)
    await run(`DELETE FROM PartnerListing WHERE partnerId = ?`, [id]);
    await run(`DELETE FROM Partner WHERE id = ?`, [id]);

    await run(
      `INSERT INTO AuditLog (id, adminId, action, details) VALUES (?,?,?,?)`,
      [crypto.randomUUID(), session.id, 'PARTNER_DELETE',
       `Deleted partner ${partner.partnerCode} (${partner.email}) and all listings`]
    );

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[DELETE /api/admin/partners/[id]]', err);
    return NextResponse.json({ error: 'Failed to delete partner' }, { status: 500 });
  }
}
