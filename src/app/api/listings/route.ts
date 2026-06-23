import { NextRequest, NextResponse } from 'next/server';
import { run, get } from '@/lib/db';
import { sendListingAutoReply, sendListingAdminNotification } from '@/lib/listingEmail';
import crypto from 'crypto';

function sanitizeWallet(w: string) {
  return w.trim().replace(/[^a-zA-Z0-9:.\\-_]/g, '').slice(0, 255);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Required fields
    const applicantName  = String(body.applicantName  ?? '').trim().slice(0, 190);
    const applicantEmail = String(body.applicantEmail ?? '').trim().toLowerCase();
    const tokenName      = String(body.tokenName      ?? '').trim().slice(0, 190);
    const tokenSymbol    = String(body.tokenSymbol    ?? '').trim().toUpperCase().slice(0, 20);
    const network        = String(body.network        ?? 'BSC').trim();
    const contractAddress = sanitizeWallet(String(body.contractAddress ?? ''));
    const decimals       = parseInt(String(body.decimals ?? '18')) || 18;
    const pkg            = body.package === 'Promo' ? 'Promo' : 'Standard';
    const listingFee     = parseFloat(String(body.listingFee ?? '0')) || 0;

    // Optional fields
    const logoUrl         = String(body.logoUrl         ?? '').trim().slice(0, 500);
    const websiteUrl      = String(body.websiteUrl      ?? '').trim().slice(0, 500);
    const whitepaperUrl   = String(body.whitepaperUrl   ?? '').trim().slice(0, 500);
    const twitterUrl      = String(body.twitterUrl      ?? '').trim().slice(0, 500);
    const telegramUrl     = String(body.telegramUrl     ?? '').trim().slice(0, 500);
    const geckoTerminalUrl = String(body.geckoTerminalUrl ?? '').trim().slice(0, 500);
    const notes           = String(body.notes ?? '').trim().slice(0, 2000);

    if (!applicantEmail || !applicantEmail.includes('@')) {
      return NextResponse.json({ error: 'Valid applicant email is required.' }, { status: 400 });
    }
    if (!tokenName || !tokenSymbol) {
      return NextResponse.json({ error: 'Token name and symbol are required.' }, { status: 400 });
    }
    if (!contractAddress) {
      return NextResponse.json({ error: 'Contract address is required.' }, { status: 400 });
    }

    const id = crypto.randomUUID();
    await run(
      `INSERT INTO PartnerListing
         (id, partnerId, tokenName, tokenSymbol, network, contractAddress,
          logoUrl, websiteUrl, whitepaperUrl, twitterUrl, telegramUrl,
          geckoTerminalUrl, decimals, package, listingFee, commissionRate,
          commissionAmount, paymentStatus, txHash, applicantEmail, applicantName,
          notes, status, createdAt, updatedAt)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,datetime('now'),datetime('now'))`,
      [
        id, '', tokenName, tokenSymbol, network, contractAddress,
        logoUrl, websiteUrl, whitepaperUrl, twitterUrl, telegramUrl,
        geckoTerminalUrl, decimals, pkg, listingFee, 0, 0,
        'Pending', '', applicantEmail, applicantName,
        notes, 'pending',
      ]
    );

    // Emails — best effort, never block the submission
    const emailData = {
      applicantName, applicantEmail, tokenName, tokenSymbol,
      network, contractAddress, package: pkg,
      listingFee: listingFee.toFixed(2),
    };
    sendListingAutoReply(emailData).catch(() => {});
    sendListingAdminNotification(emailData).catch(() => {});

    return NextResponse.json({
      success: true,
      id,
      message: 'Your listing application has been received. Check your email for confirmation.',
    }, { status: 201 });

  } catch (err) {
    console.error('[POST /api/listings]', err);
    return NextResponse.json({ error: 'Submission failed. Please try again.' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  // Public: no auth needed — returns approved/paid listings only for public display
  try {
    const { query: q } = await import('@/lib/db');
    const listings = await q(
      `SELECT id, tokenName, tokenSymbol, network, contractAddress, logoUrl,
              websiteUrl, geckoTerminalUrl, package, status, createdAt
       FROM PartnerListing
       WHERE status = 'approved'
       ORDER BY createdAt DESC LIMIT 50`
    );
    return NextResponse.json({ listings });
  } catch (err) {
    return NextResponse.json({ listings: [], error: String(err) });
  }
}
