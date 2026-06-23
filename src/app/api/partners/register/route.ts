/**
 * POST /api/partners/register
 *
 * Replaces: WordPress Fluent Forms Form ID 6  +  class-dlx-fluentform.php
 *
 * Field mapping (from class-dlx-fluentform.php header comment):
 *   names        → name   (handles both array {first/last} and plain string)
 *   email        → email
 *   input_text   → telegramId
 *   input_text_2 → walletAddress
 *   country-list → country
 *   description  → projectDescription
 *   url, url_1, url_2, url_3 → websiteUrls (JSON array, up to 4)
 *
 * Steps (mirrors WP handle_submission() exactly):
 *   1. Extract & sanitize fields
 *   2. Minimum-requirements check (email required)
 *   3. Duplicate-email guard (idempotent — same email = skip, no error)
 *   4. Allocate partner code atomically (DLX-1001, DLX-1002, …)
 *   5. Generate temp password + bcrypt hash
 *   6. INSERT into Partner table
 *   7. Send welcome email + admin notification (best-effort, never blocks insert)
 */

import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { run, get } from '@/lib/db';
import {
  allocatePartnerCode,
  sanitizeWallet,
  sanitizeUrl,
  generatePassword,
  getPartnerByEmail,
} from '@/lib/partnerHelpers';
import {
  sendPartnerWelcomeEmail,
  sendPartnerAdminNotification,
} from '@/lib/partnerEmail';
import crypto from 'crypto';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // ── Step 1: Extract & sanitize ──────────────────────────────────────────
    // Name: handles both { first_name, last_name } object and plain string
    // (mirrors extract_name() in class-dlx-fluentform.php)
    const nameRaw = body.names ?? body.name ?? '';
    let name = '';
    if (typeof nameRaw === 'object' && nameRaw !== null) {
      const first = String(nameRaw.first_name ?? '').trim();
      const last  = String(nameRaw.last_name  ?? '').trim();
      name = [first, last].filter(Boolean).join(' ') || Object.values(nameRaw).join(' ').trim();
    } else {
      name = String(nameRaw).trim();
    }
    name = name.slice(0, 190);

    const email        = String(body.email               ?? '').trim().toLowerCase().slice(0, 190);
    const telegramId   = String(body.input_text  ?? body.telegramId   ?? '').trim().slice(0, 190);
    const walletRaw    = String(body.input_text_2 ?? body.walletAddress ?? '').trim();
    const walletAddress = sanitizeWallet(walletRaw).slice(0, 255);
    const country      = String(body['country-list'] ?? body.country ?? '').trim().slice(0, 190);
    const projectDescription = String(body.description ?? body.projectDescription ?? '').trim() || null;

    // Up to 4 URLs (url, url_1, url_2, url_3 from WP form)
    const urlKeys = ['url', 'url_1', 'url_2', 'url_3', 'websiteUrl0', 'websiteUrl1', 'websiteUrl2', 'websiteUrl3'];
    const websiteUrlsArr: string[] = [];
    for (const key of urlKeys) {
      if (body[key]) {
        const clean = sanitizeUrl(String(body[key]));
        if (clean && !websiteUrlsArr.includes(clean)) {
          websiteUrlsArr.push(clean);
          if (websiteUrlsArr.length === 4) break;
        }
      }
    }
    const websiteUrls = JSON.stringify(websiteUrlsArr);

    // ── Step 2: Minimum-requirements check ──────────────────────────────────
    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: 'A valid email address is required.' }, { status: 400 });
    }
    if (!name) {
      return NextResponse.json({ error: 'Name is required.' }, { status: 400 });
    }

    // ── Step 3: Duplicate-email guard ───────────────────────────────────────
    // Idempotent — matches WP: same email returns early without error so the
    // form can report "received" even on a double-submit.
    const existing = await getPartnerByEmail(email);
    if (existing) {
      // Return the existing code so the frontend can show a meaningful message
      // without revealing whether the account is active or not.
      return NextResponse.json({
        success: true,
        duplicate: true,
        partnerCode: existing.partnerCode,
        message: 'This email is already registered. Check your inbox for login details.',
      });
    }

    // ── Step 4: Allocate partner code ───────────────────────────────────────
    const { code: partnerCode, sequentialId } = await allocatePartnerCode();

    // ── Step 5: Generate temp password ──────────────────────────────────────
    const tempPassword = generatePassword(14);
    const passwordHash = await bcrypt.hash(tempPassword, 12);

    // ── Step 6: Insert Partner row ──────────────────────────────────────────
    const id = crypto.randomUUID();
    await run(
      `INSERT INTO Partner
         (id, sequentialId, partnerCode, name, email, telegramId, walletAddress,
          country, projectDescription, websiteUrls, status, commissionOverride,
          passwordHash, createdAt, updatedAt)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,datetime('now'),datetime('now'))`,
      [
        id, sequentialId, partnerCode,
        name || '(unknown)', email, telegramId, walletAddress,
        country, projectDescription, websiteUrls,
        'inactive',     // status — admin must activate manually (matches WP)
        null,           // commissionOverride
        passwordHash,
      ]
    );

    // ── Step 7: Emails (best-effort — never block the registration) ─────────
    const dashboardUrl = (process.env.NEXT_PUBLIC_APP_URL ?? 'https://dex.dolexra.com') + '/partners/dashboard';

    try {
      await sendPartnerWelcomeEmail({
        to:           email,
        partnerName:  name,
        partnerCode,
        tempPassword,
        dashboardUrl,
      });
    } catch (emailErr) {
      console.error('[Partner register] Welcome email failed (non-fatal):', emailErr);
    }

    try {
      await sendPartnerAdminNotification({
        partnerName: name,
        partnerCode,
        email,
        telegramId,
        country,
      });
    } catch (adminEmailErr) {
      console.error('[Partner register] Admin notification failed (non-fatal):', adminEmailErr);
    }

    return NextResponse.json({
      success: true,
      partnerCode,
      message: 'Registration successful. Check your email for login credentials.',
    }, { status: 201 });

  } catch (err) {
    console.error('[POST /api/partners/register] Unexpected error:', err);
    return NextResponse.json({ error: 'Registration failed. Please try again.' }, { status: 500 });
  }
}
