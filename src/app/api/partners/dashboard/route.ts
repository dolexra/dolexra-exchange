/**
 * GET  /api/partners/dashboard   — fetch profile + stats + listings for the logged-in partner
 * POST /api/partners/dashboard   — partner login (email + password → issues JWT session cookie)
 *
 * Replaces: WP [dolexra_partner_dashboard] shortcode (class-dlx-shortcodes.php)
 *            + WP partner login form (maybe_handle_login())
 *
 * Auth: partner session stored as a signed JWT in the `partner_token` cookie.
 * The JWT payload is { partnerId, partnerCode, email }.
 */

import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { query, get } from '@/lib/db';
import {
  getPartnerById,
  getPartnerByEmail,
  getPartnerStats,
  txExplorerUrl,
  type PartnerListing,
} from '@/lib/partnerHelpers';

const JWT_SECRET = new TextEncoder().encode(
  process.env.PARTNER_JWT_SECRET ?? process.env.JWT_SECRET ?? 'dolexra-partner-secret-change-me'
);
const COOKIE_NAME = 'partner_token';

// ─── Session helper ───────────────────────────────────────────────────────────

async function getPartnerSession(req: NextRequest) {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return payload as { partnerId: string; partnerCode: string; email: string };
  } catch {
    return null;
  }
}

// ─── GET — fetch dashboard data ───────────────────────────────────────────────

export async function GET(req: NextRequest) {
  const session = await getPartnerSession(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const partner = await getPartnerById(session.partnerId);
    if (!partner) {
      return NextResponse.json({ error: 'Partner not found' }, { status: 404 });
    }

    // WP: 'inactive' partners are blocked from the dashboard
    if (partner.status === 'inactive') {
      return NextResponse.json({
        error: 'Your partner account is currently inactive. Please contact Dolexra support.',
      }, { status: 403 });
    }

    const stats    = await getPartnerStats(partner.id);
    const listings = await query<PartnerListing>(
      `SELECT * FROM PartnerListing WHERE partnerId = ? ORDER BY createdAt DESC`,
      [partner.id]
    );

    // Attach BscScan links (mirrors WP Dolexra_Helpers::tx_explorer_url)
    const listingsWithLinks = listings.map(l => ({
      ...l,
      txExplorerUrl: txExplorerUrl(l.txHash),
    }));

    // Parse websiteUrls from JSON string
    let websiteUrls: string[] = [];
    try { websiteUrls = JSON.parse(partner.websiteUrls); } catch {}

    return NextResponse.json({
      partner: {
        id:                 partner.id,
        partnerCode:        partner.partnerCode,
        name:               partner.name,
        email:              partner.email,
        telegramId:         partner.telegramId,
        walletAddress:      partner.walletAddress,
        country:            partner.country,
        projectDescription: partner.projectDescription,
        websiteUrls,
        status:             partner.status,
        createdAt:          partner.createdAt,
      },
      stats,
      listings: listingsWithLinks,
    });
  } catch (err) {
    console.error('[GET /api/partners/dashboard]', err);
    return NextResponse.json({ error: 'Failed to load dashboard' }, { status: 500 });
  }
}

// ─── POST — partner login ─────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
    }

    const partner = await getPartnerByEmail(email.trim().toLowerCase());

    if (!partner || !partner.passwordHash) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const valid = await bcrypt.compare(password, partner.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    // WP: inactive partners are blocked at login (maybe_handle_login())
    if (partner.status === 'inactive') {
      return NextResponse.json({
        error: 'Your account is inactive. Please contact Dolexra support.',
      }, { status: 403 });
    }

    const token = await new SignJWT({
      partnerId:   partner.id,
      partnerCode: partner.partnerCode,
      email:       partner.email,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setExpirationTime('7d')
      .sign(JWT_SECRET);

    const res = NextResponse.json({ success: true, partnerCode: partner.partnerCode });
    res.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      secure:   process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge:   60 * 60 * 24 * 7, // 7 days
      path:     '/',
    });

    return res;
  } catch (err) {
    console.error('[POST /api/partners/dashboard (login)]', err);
    return NextResponse.json({ error: 'Login failed. Please try again.' }, { status: 500 });
  }
}

// ─── DELETE — logout ──────────────────────────────────────────────────────────

export async function DELETE() {
  const res = NextResponse.json({ success: true });
  res.cookies.delete(COOKIE_NAME);
  return res;
}
