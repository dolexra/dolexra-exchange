/**
 * GET /api/partners/verify/[code]
 *
 * Public endpoint — look up a partner by their DLX code.
 * Returns only publicly visible fields (name + telegramId) for verified
 * (active + paid listing) partners; returns 404 for any other case.
 *
 * Replaces: WP get_verified_partners_table() in class-dlx-shortcodes.php.
 * That function showed partners with at least 1 "Paid" listing — we do the same.
 */

import { NextRequest, NextResponse } from 'next/server';
import { get } from '@/lib/db';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await params;

    if (!code || !code.startsWith('DLX-')) {
      return NextResponse.json({ error: 'Invalid partner code format.' }, { status: 400 });
    }

    // Must have at least one Paid listing to appear in public directory
    // (mirrors WP INNER JOIN ... WHERE l.payment_status = 'Paid')
    const partner = await get<{ name: string; telegramId: string; partnerCode: string; status: string }>(
      `SELECT p.name, p.telegramId, p.partnerCode, p.status
       FROM Partner p
       INNER JOIN PartnerListing l ON l.partnerId = p.id
       WHERE p.partnerCode = ? AND l.paymentStatus = 'Paid'
       LIMIT 1`,
      [code.toUpperCase()]
    );

    if (!partner) {
      return NextResponse.json({ error: 'Partner not found or not verified.' }, { status: 404 });
    }

    return NextResponse.json({
      partnerCode:  partner.partnerCode,
      name:         partner.name,
      telegramId:   partner.telegramId,
      verified:     true,
    });
  } catch (err) {
    console.error('[GET /api/partners/verify]', err);
    return NextResponse.json({ error: 'Lookup failed.' }, { status: 500 });
  }
}
