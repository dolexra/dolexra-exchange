/**
 * partnerHelpers.ts
 *
 * TypeScript port of class-dlx-helpers.php from dolexra-partner-manager v1.0.0.
 * Every function maps 1-to-1 with its PHP counterpart; comments note the
 * original method name so the source diff is easy to trace.
 *
 * Runs ONLY on the server (Node.js). Do not import from client components.
 */

import { query, run, get } from './db';
import crypto from 'crypto';

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export interface Partner {
  id: string;
  sequentialId: number;
  partnerCode: string;
  name: string;
  email: string;
  telegramId: string;
  walletAddress: string;
  country: string;
  projectDescription: string | null;
  websiteUrls: string;   // JSON-encoded string[]
  status: string;
  commissionOverride: number | null;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface PartnerListing {
  id: string;
  partnerId: string;
  tokenName: string;
  contractAddress: string;
  listingDate: string | null;
  package: string;
  listingFee: number;
  commissionRate: number;
  commissionAmount: number;
  commissionOverride: number; // 0 | 1 (SQLite boolean)
  paymentStatus: string;
  paymentDate: string | null;
  txHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface PartnerStats {
  totalListings: number;
  totalEarned: number;
  pendingBalance: number;
  currentTierRate: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Partner code generation
// PHP: Dolexra_Helpers::generate_partner_code_from_table()
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Allocates the next sequential partner code atomically.
 *
 * WP algorithm: SELECT MAX(id) FROM wp_dlx_partners → DLX-(1001+max)
 * Here we use a dedicated PartnerSequence row with an atomic increment
 * so concurrent registrations can't collide, which SQLite's MAX(id)
 * approach is vulnerable to under async Node.js request handling.
 *
 * Result: DLX-1001, DLX-1002, ... (matches WP numbering exactly).
 */
export async function allocatePartnerCode(): Promise<{ code: string; sequentialId: number }> {
  // Upsert the sequence row and increment atomically.
  // INSERT OR IGNORE seeds value=0 on the very first call.
  await run(
    `INSERT OR IGNORE INTO PartnerSequence (id, value) VALUES ('partner_seq', 0)`
  );
  await run(
    `UPDATE PartnerSequence SET value = value + 1 WHERE id = 'partner_seq'`
  );
  const row = await get<{ value: number }>(
    `SELECT value FROM PartnerSequence WHERE id = 'partner_seq'`
  );
  const seq = row?.value ?? 1;
  return { code: `DLX-${1000 + seq}`, sequentialId: seq };
}

// ─────────────────────────────────────────────────────────────────────────────
// Commission / tier logic
// PHP: Dolexra_Helpers::get_tier_rate(), calculate_commission()
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Tier rate from 1-indexed listing sequence number.
 * PHP source: get_tier_rate($listing_number)
 *   1–5   → 10 %
 *   6–10  → 15 %
 *   11+   → 20 %
 */
export function getTierRate(listingNumber: number): number {
  if (listingNumber <= 5)  return 10;
  if (listingNumber <= 10) return 15;
  return 20;
}

export function getTierLabel(rate: number): string {
  if (rate <= 10) return 'Tier 1 (10%)';
  if (rate <= 15) return 'Tier 2 (15%)';
  return 'Tier 3 (20%)';
}

/**
 * PHP: calculate_commission($fee, $rate)
 * amount = round(fee × rate / 100, 2)
 */
export function calculateCommission(fee: number, rate: number): number {
  return Math.round((fee * rate / 100) * 100) / 100;
}

export function formatUsdt(amount: number): string {
  return amount.toFixed(2) + ' USDT';
}

/**
 * Resolve the effective commission rate for a new listing on a given partner.
 * Precedence (from WP process_add_listing):
 *   1. Per-listing override (passed in)
 *   2. Partner-level commissionOverride
 *   3. Tier rate based on this partner's listing count
 *
 * Returns { rate, isOverride }
 */
export async function resolveCommissionRate(
  partnerId: string,
  partnerOverride: number | null,
  listingOverrideRaw: string | null,
): Promise<{ rate: number; isOverride: boolean }> {
  const listingCount = await countPartnerListings(partnerId);
  const tierRate = getTierRate(listingCount + 1);

  if (listingOverrideRaw !== null && listingOverrideRaw !== '') {
    const rate = Math.max(0, Math.min(100, parseFloat(listingOverrideRaw)));
    return { rate, isOverride: true };
  }
  if (partnerOverride !== null) {
    return { rate: partnerOverride, isOverride: true };
  }
  return { rate: tierRate, isOverride: false };
}

// ─────────────────────────────────────────────────────────────────────────────
// Stats helpers
// PHP: Dolexra_Helpers::get_partner_stats(), count_partner_listings()
// ─────────────────────────────────────────────────────────────────────────────

export async function countPartnerListings(partnerId: string): Promise<number> {
  const row = await get<{ c: number }>(
    `SELECT COUNT(*) as c FROM PartnerListing WHERE partnerId = ?`, [partnerId]
  );
  return row?.c ?? 0;
}

export async function getPartnerStats(partnerId: string): Promise<PartnerStats> {
  const totalListings = await countPartnerListings(partnerId);

  const earnedRow = await get<{ s: number }>(
    `SELECT COALESCE(SUM(commissionAmount), 0) as s FROM PartnerListing
     WHERE partnerId = ? AND paymentStatus = 'Paid'`,
    [partnerId]
  );

  const pendingRow = await get<{ s: number }>(
    `SELECT COALESCE(SUM(commissionAmount), 0) as s FROM PartnerListing
     WHERE partnerId = ? AND paymentStatus = 'Pending'`,
    [partnerId]
  );

  return {
    totalListings,
    totalEarned:      earnedRow?.s  ?? 0,
    pendingBalance:   pendingRow?.s ?? 0,
    currentTierRate:  getTierRate(totalListings + 1),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Sanitization helpers
// PHP: Dolexra_Helpers::sanitize_wallet(), sanitize_txhash()
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Strips everything except characters valid in major chain wallet addresses.
 * PHP: preg_replace('/[^a-zA-Z0-9:.\-_]/', '', trim($wallet))
 */
export function sanitizeWallet(wallet: string): string {
  return wallet.trim().replace(/[^a-zA-Z0-9:.\-_]/g, '');
}

/**
 * Strips everything except hex characters and the 0x prefix.
 * PHP: preg_replace('/[^a-fA-F0-9x]/', '', trim($hash))
 */
export function sanitizeTxHash(hash: string): string {
  return hash.trim().replace(/[^a-fA-F0-9x]/g, '');
}

/**
 * Validate and normalise a URL. Returns empty string if invalid.
 * PHP equivalent: esc_url_raw() — strips dangerous protocols.
 */
export function sanitizeUrl(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    return u.toString();
  } catch {
    return '';
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// DB row helpers
// PHP: Dolexra_Helpers::get_partner(), get_partner_by_user_id()
// ─────────────────────────────────────────────────────────────────────────────

export async function getPartnerById(id: string): Promise<Partner | null> {
  const row = await get<Partner>(`SELECT * FROM Partner WHERE id = ?`, [id]);
  return row ?? null;
}

export async function getPartnerByEmail(email: string): Promise<Partner | null> {
  const row = await get<Partner>(`SELECT * FROM Partner WHERE email = ?`, [email]);
  return row ?? null;
}

export async function getPartnerByCode(code: string): Promise<Partner | null> {
  const row = await get<Partner>(`SELECT * FROM Partner WHERE partnerCode = ?`, [code]);
  return row ?? null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Password utilities (replaces WP wp_generate_password / wp_check_password)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Generate a random 14-character password matching WP wp_generate_password
 * behavior (alphanumeric + special, no ambiguous characters).
 */
export function generatePassword(length = 14): string {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*';
  return Array.from({ length }, () => chars[crypto.randomInt(0, chars.length)]).join('');
}

// ─────────────────────────────────────────────────────────────────────────────
// BscScan tx link
// PHP: Dolexra_Helpers::tx_explorer_url()
// ─────────────────────────────────────────────────────────────────────────────

export function txExplorerUrl(txHash: string): string {
  if (!txHash) return '';
  const base = process.env.TX_EXPLORER_BASE ?? 'https://bscscan.com/tx/';
  return base + txHash;
}
