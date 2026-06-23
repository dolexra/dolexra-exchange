/**
 * GET  /api/admin/partners   — paginated partner directory with search
 * POST /api/admin/partners   — manually create a partner (admin use)
 *
 * Replaces: WP Dolexra_Admin::render_directory_page() + process_update_partner()
 *           for the initial creation case.
 * Auth: admin JWT (same as all other /api/admin/* routes in this project).
 */

import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { query, get, run } from '@/lib/db';
import {
  allocatePartnerCode,
  generatePassword,
  getPartnerStats,
  type Partner,
} from '@/lib/partnerHelpers';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

// ─── GET — directory listing ──────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const sp      = new URL(req.url).searchParams;
    const search  = sp.get('search')  ?? '';
    const status  = sp.get('status')  ?? '';
    const page    = Math.max(1, parseInt(sp.get('page')  ?? '1'));
    const limit   = Math.min(50, parseInt(sp.get('limit') ?? '20'));
    const offset  = (page - 1) * limit;

    let where  = '1=1';
    const args: unknown[] = [];

    if (search) {
      where += ' AND (name LIKE ? OR email LIKE ? OR partnerCode LIKE ? OR telegramId LIKE ?)';
      const like = `%${search}%`;
      args.push(like, like, like, like);
    }
    if (status === 'active' || status === 'inactive') {
      where += ' AND status = ?';
      args.push(status);
    }

    const countRow = await get<{ c: number }>(
      `SELECT COUNT(*) as c FROM Partner WHERE ${where}`, args
    );
    const total = countRow?.c ?? 0;

    const partners = await query<Partner>(
      `SELECT * FROM Partner WHERE ${where} ORDER BY createdAt DESC LIMIT ? OFFSET ?`,
      [...args, limit, offset]
    );

    // Attach listing count to each partner row for the admin table
    const enriched = await Promise.all(partners.map(async p => {
      const stats = await getPartnerStats(p.id);
      return {
        ...p,
        websiteUrls:      undefined,  // omit from list view
        passwordHash:     undefined,  // never expose
        totalListings:    stats.totalListings,
        totalEarned:      stats.totalEarned,
        pendingBalance:   stats.pendingBalance,
        currentTierRate:  stats.currentTierRate,
      };
    }));

    return NextResponse.json({ partners: enriched, total, page, limit });
  } catch (err) {
    console.error('[GET /api/admin/partners]', err);
    return NextResponse.json({ partners: [], total: 0, error: 'Failed to load partners' }, { status: 500 });
  }
}

// ─── POST — manual partner creation ──────────────────────────────────────────

export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await req.json();
    const { name, email, telegramId = '', walletAddress = '', country = '', status = 'inactive' } = body;

    if (!email || !name) {
      return NextResponse.json({ error: 'name and email are required.' }, { status: 400 });
    }

    const cleanEmail = email.trim().toLowerCase();
    const existing   = await get(`SELECT id FROM Partner WHERE email = ?`, [cleanEmail]);
    if (existing) {
      return NextResponse.json({ error: 'A partner with this email already exists.' }, { status: 409 });
    }

    const { code: partnerCode, sequentialId } = await allocatePartnerCode();
    const tempPassword = generatePassword(14);
    const passwordHash = await bcrypt.hash(tempPassword, 12);

    const id = crypto.randomUUID();
    await run(
      `INSERT INTO Partner
         (id, sequentialId, partnerCode, name, email, telegramId, walletAddress,
          country, projectDescription, websiteUrls, status, commissionOverride,
          passwordHash, createdAt, updatedAt)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,datetime('now'),datetime('now'))`,
      [
        id, sequentialId, partnerCode,
        name.trim(), cleanEmail, String(telegramId).trim(),
        String(walletAddress).trim(), String(country).trim(),
        null, '[]',
        status === 'active' ? 'active' : 'inactive',
        null, passwordHash,
      ]
    );

    await run(
      `INSERT INTO AuditLog (id, adminId, action, details) VALUES (?,?,?,?)`,
      [crypto.randomUUID(), session.id, 'PARTNER_CREATE', `Created partner ${partnerCode} (${cleanEmail})`]
    );

    const partner = await get<Partner>(`SELECT * FROM Partner WHERE id = ?`, [id]);
    return NextResponse.json({ partner, tempPassword }, { status: 201 });
  } catch (err) {
    console.error('[POST /api/admin/partners]', err);
    return NextResponse.json({ error: 'Failed to create partner' }, { status: 500 });
  }
}
