/**
 * listingEmail.ts
 * 
 * Handles two email triggers for token listing submissions:
 *  1. Auto-reply to the applicant
 *  2. Admin notification to Listing@dolexra.com
 * 
 * Templates are loaded from the SystemSettings table so the admin
 * can edit them at any time without a code deploy.
 */

import nodemailer from 'nodemailer';
import { get } from './db';

let _transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter {
  if (_transporter) return _transporter;
  _transporter = nodemailer.createTransport({
    host:   process.env.SMTP_HOST   ?? 'smtp.gmail.com',
    port:   parseInt(process.env.SMTP_PORT ?? '587'),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER ?? '',
      pass: process.env.SMTP_PASS ?? '',
    },
  });
  return _transporter;
}

export interface ListingEmailData {
  applicantName:   string;
  applicantEmail:  string;
  tokenName:       string;
  tokenSymbol:     string;
  network:         string;
  contractAddress: string;
  package:         string;
  listingFee:      string;
  logoUrl?:        string;
  websiteUrl?:     string;
}

function interpolate(template: string, data: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => data[key] ?? `{{${key}}}`);
}

async function getTemplate(key: string, fallback: string): Promise<string> {
  const row = await get<{ value: string }>(`SELECT value FROM SystemSettings WHERE key = ?`, [key]);
  return row?.value ?? fallback;
}

export async function sendListingAutoReply(data: ListingEmailData): Promise<void> {
  const fromName    = process.env.SMTP_FROM_NAME ?? 'Dolexra Exchange';
  const fromAddress = process.env.SMTP_FROM      ?? process.env.SMTP_USER ?? '';
  if (!fromAddress || !data.applicantEmail) return;

  const vars: Record<string, string> = {
    applicantName:   data.applicantName,
    applicantEmail:  data.applicantEmail,
    tokenName:       data.tokenName,
    tokenSymbol:     data.tokenSymbol,
    network:         data.network,
    contractAddress: data.contractAddress,
    package:         data.package,
    listingFee:      data.listingFee,
  };

  const subjectTpl = await getTemplate('listing_autoreply_subject',
    'Token Listing Application Received — Dolexra Exchange');
  const bodyTpl = await getTemplate('listing_autoreply_body',
    `Dear {{applicantName}},\n\nYour listing application for {{tokenName}} ({{tokenSymbol}}) has been received.\n\nBest regards,\nDolexra Exchange`);

  const subject = interpolate(subjectTpl, vars);
  const text    = interpolate(bodyTpl, vars);
  const html    = `<pre style="font-family:inherit;white-space:pre-wrap">${text}</pre>`;

  try {
    await getTransporter().sendMail({
      from:    `"${fromName}" <${fromAddress}>`,
      to:      data.applicantEmail,
      subject,
      text,
      html,
    });
  } catch (err) {
    console.error('[listingEmail] Auto-reply failed (non-fatal):', err);
  }
}

export async function sendListingAdminNotification(data: ListingEmailData): Promise<void> {
  const adminEmail  = process.env.LISTING_ADMIN_EMAIL ?? 'Listing@dolexra.com';
  const fromName    = process.env.SMTP_FROM_NAME ?? 'Dolexra Exchange';
  const fromAddress = process.env.SMTP_FROM      ?? process.env.SMTP_USER ?? '';
  if (!fromAddress) return;

  const vars: Record<string, string> = {
    applicantName:   data.applicantName,
    applicantEmail:  data.applicantEmail,
    tokenName:       data.tokenName,
    tokenSymbol:     data.tokenSymbol,
    network:         data.network,
    contractAddress: data.contractAddress,
    package:         data.package,
    listingFee:      data.listingFee,
  };

  const subjectTpl = await getTemplate('listing_admin_subject',
    'New Token Listing Application: {{tokenName}}');
  const bodyTpl = await getTemplate('listing_admin_body',
    `New listing application:\n\nApplicant: {{applicantName}} ({{applicantEmail}})\nToken: {{tokenName}} ({{tokenSymbol}})\nContract: {{contractAddress}}\nPackage: {{package}}`);

  const subject = interpolate(subjectTpl, vars);
  const text    = interpolate(bodyTpl, vars);

  try {
    await getTransporter().sendMail({
      from:    `"${fromName}" <${fromAddress}>`,
      to:      adminEmail,
      subject,
      text,
    });
  } catch (err) {
    console.error('[listingEmail] Admin notification failed (non-fatal):', err);
  }
}
