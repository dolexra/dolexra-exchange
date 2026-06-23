/**
 * partnerEmail.ts
 *
 * Sends the auto-reply email triggered by a new partner registration.
 * PHP equivalent: Fluent Forms' built-in email notification on Form ID 6 submission.
 *
 * Uses Nodemailer with SMTP (any provider — Gmail, Zoho, SendGrid SMTP, etc.).
 * Set env vars:
 *   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM, SMTP_FROM_NAME
 *
 * Alternatively, swap sendPartnerWelcomeEmail() body for the Resend SDK
 * if you prefer Resend — the interface stays the same.
 */

import nodemailer from 'nodemailer';

// ─── Transporter (lazy singleton, not reconnected on every call) ──────────────
let _transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter {
  if (_transporter) return _transporter;

  _transporter = nodemailer.createTransport({
    host:   process.env.SMTP_HOST    ?? 'smtp.gmail.com',
    port:   parseInt(process.env.SMTP_PORT ?? '587'),
    secure: process.env.SMTP_SECURE === 'true', // true for 465, false for 587
    auth: {
      user: process.env.SMTP_USER ?? '',
      pass: process.env.SMTP_PASS ?? '',
    },
  });

  return _transporter;
}

// ─── Auto-reply: new partner registration ─────────────────────────────────────

export interface WelcomeEmailParams {
  to:           string;   // Partner's email
  partnerName:  string;   // "Alice Smith"
  partnerCode:  string;   // "DLX-1001"
  tempPassword: string;   // Auto-generated password (plaintext, shown once)
  dashboardUrl: string;   // Full URL to /partners/dashboard
}

export async function sendPartnerWelcomeEmail(p: WelcomeEmailParams): Promise<void> {
  const fromName    = process.env.SMTP_FROM_NAME ?? 'Dolexra Exchange';
  const fromAddress = process.env.SMTP_FROM      ?? process.env.SMTP_USER ?? '';

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Welcome to Dolexra Exchange Partner Programme</title>
  <style>
    body { margin:0; padding:0; background:#05050f; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
    .wrapper { max-width:560px; margin:32px auto; background:#0d0d1a; border:1px solid rgba(0,242,255,0.2); border-radius:16px; overflow:hidden; }
    .header { background:linear-gradient(135deg,#0d0d1a 0%,#001a1f 100%); padding:32px 32px 24px; border-bottom:1px solid rgba(0,242,255,0.15); }
    .logo { color:#00f2ff; font-size:1.5rem; font-weight:800; letter-spacing:0.08em; }
    .tagline { color:rgba(255,255,255,0.45); font-size:0.78rem; margin-top:4px; }
    .body { padding:28px 32px 32px; }
    h1 { color:#ffffff; font-size:1.25rem; font-weight:700; margin:0 0 12px; }
    p { color:rgba(255,255,255,0.7); font-size:0.9rem; line-height:1.6; margin:0 0 16px; }
    .detail-box { background:rgba(0,242,255,0.05); border:1px solid rgba(0,242,255,0.15); border-radius:10px; padding:16px 20px; margin-bottom:20px; }
    .detail-row { display:flex; justify-content:space-between; padding:5px 0; border-bottom:1px solid rgba(255,255,255,0.05); }
    .detail-row:last-child { border-bottom:none; }
    .detail-label { color:rgba(255,255,255,0.45); font-size:0.8rem; }
    .detail-value { color:#ffffff; font-size:0.85rem; font-weight:600; font-family:monospace; }
    .cta { display:inline-block; background:#00f2ff; color:#05050f; font-weight:700; font-size:0.95rem; padding:12px 28px; border-radius:8px; text-decoration:none; margin-top:4px; }
    .warning { color:rgba(255,200,0,0.85); font-size:0.78rem; margin-top:16px; }
    .footer { padding:20px 32px; border-top:1px solid rgba(255,255,255,0.06); }
    .footer p { color:rgba(255,255,255,0.3); font-size:0.75rem; margin:0; line-height:1.5; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="header">
      <div class="logo">DOLEXRA</div>
      <div class="tagline">BSC DeFi Exchange · Partner Programme</div>
    </div>
    <div class="body">
      <h1>Welcome, ${escHtml(p.partnerName)}!</h1>
      <p>
        Your application to the <strong>Dolexra Listing Partner Programme</strong> has been
        received and your account has been created. Once our team reviews your application
        and marks it <em>active</em>, you will have full access to your partner dashboard.
      </p>

      <div class="detail-box">
        <div class="detail-row">
          <span class="detail-label">Partner ID</span>
          <span class="detail-value">${escHtml(p.partnerCode)}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Login Email</span>
          <span class="detail-value">${escHtml(p.to)}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Temporary Password</span>
          <span class="detail-value">${escHtml(p.tempPassword)}</span>
        </div>
      </div>

      <p>Use the button below to log in and change your password:</p>
      <a href="${p.dashboardUrl}" class="cta">Go to Partner Dashboard →</a>

      <p class="warning">
        ⚠️ This password is shown only once. Please log in and change it immediately
        from your dashboard settings. Do not share it with anyone.
      </p>

      <p style="margin-top:24px;">
        Questions? Reply to this email or contact us via the support page on Dolexra Exchange.
      </p>
    </div>
    <div class="footer">
      <p>
        You are receiving this email because you submitted a partner application on
        Dolexra Exchange. If this was not you, please ignore this message.
      </p>
    </div>
  </div>
</body>
</html>
`;

  const text = `
Welcome to Dolexra Exchange Partner Programme, ${p.partnerName}!

Your partner application has been received. Your account details:

  Partner ID:         ${p.partnerCode}
  Login Email:        ${p.to}
  Temporary Password: ${p.tempPassword}

Dashboard: ${p.dashboardUrl}

⚠ Change your password immediately after logging in.

Questions? Reply to this email or visit the support page on Dolexra Exchange.
`.trim();

  await getTransporter().sendMail({
    from:    `"${fromName}" <${fromAddress}>`,
    to:      p.to,
    subject: `[Dolexra] Partner Account Created — ${p.partnerCode}`,
    text,
    html,
  });
}

// ─── Admin notification: new registration alert ───────────────────────────────

export async function sendPartnerAdminNotification(params: {
  partnerName:  string;
  partnerCode:  string;
  email:        string;
  telegramId:   string;
  country:      string;
}): Promise<void> {
  const adminEmail  = process.env.ADMIN_EMAIL ?? process.env.SMTP_USER ?? '';
  if (!adminEmail) return;   // Skip silently if not configured

  const fromName    = process.env.SMTP_FROM_NAME ?? 'Dolexra Exchange';
  const fromAddress = process.env.SMTP_FROM      ?? process.env.SMTP_USER ?? '';

  const text = `
New partner application received on Dolexra Exchange.

  Partner ID:  ${params.partnerCode}
  Name:        ${params.partnerName}
  Email:       ${params.email}
  Telegram:    ${params.telegramId || '—'}
  Country:     ${params.country    || '—'}

Review and activate in the admin panel: /admin/partners
`.trim();

  await getTransporter().sendMail({
    from:    `"${fromName}" <${fromAddress}>`,
    to:      adminEmail,
    subject: `[Dolexra Admin] New Partner Registration — ${params.partnerCode}`,
    text,
  });
}

// ─── Mini HTML escaper (avoids pulling in a full template engine) ─────────────

function escHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
