const DEXSCREENER_TOKENS_URL = 'https://api.dexscreener.com/latest/dex/tokens';

interface DexScreenerPair {
  baseToken?: { address?: string; symbol?: string };
  priceUsd?: string;
  liquidity?: { usd?: number };
}

interface PriceCacheEntry {
  price: number;
  fetchedAt: number;
}

const CACHE_TTL_MS = 20_000; // 20s — avoids hammering the API on every keystroke
const priceCache = new Map<string, PriceCacheEntry>();

/**
 * Fetches the current USD price for a single token contract address.
 * Returns null if no price could be resolved (no liquidity, bad address, network error).
 */
export async function fetchTokenUsdPrice(contractAddress: string): Promise<number | null> {
  const key = contractAddress.toLowerCase();

  const cached = priceCache.get(key);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.price;
  }

  try {
    const res = await fetch(`${DEXSCREENER_TOKENS_URL}/${contractAddress}`);
    if (!res.ok) return null;

    const data = await res.json();
    const pairs: DexScreenerPair[] = data.pairs || [];
    if (pairs.length === 0) return null;

    // Prefer the pair with the deepest liquidity for the most reliable price
    const best = pairs.reduce((a, b) => {
      const aLiq = a.liquidity?.usd || 0;
      const bLiq = b.liquidity?.usd || 0;
      return bLiq > aLiq ? b : a;
    });

    const price = parseFloat(best.priceUsd || '0');
    if (!price || Number.isNaN(price)) return null;

    priceCache.set(key, { price, fetchedAt: Date.now() });
    return price;
  } catch {
    return null;
  }
}

/**
 * Fetches USD prices for multiple token addresses in a single request.
 * Returns a map of lowercased address -> price (omits tokens with no resolvable price).
 */
export async function fetchTokenUsdPrices(contractAddresses: string[]): Promise<Record<string, number>> {
  const unique = Array.from(new Set(contractAddresses.map(a => a.toLowerCase())));
  if (unique.length === 0) return {};

  const now = Date.now();
  const result: Record<string, number> = {};
  const toFetch: string[] = [];

  for (const addr of unique) {
    const cached = priceCache.get(addr);
    if (cached && now - cached.fetchedAt < CACHE_TTL_MS) {
      result[addr] = cached.price;
    } else {
      toFetch.push(addr);
    }
  }

  if (toFetch.length === 0) return result;

  try {
    const res = await fetch(`${DEXSCREENER_TOKENS_URL}/${toFetch.join(',')}`);
    if (!res.ok) return result;

    const data = await res.json();
    const pairs: DexScreenerPair[] = data.pairs || [];

    const bestPairByToken = new Map<string, DexScreenerPair>();
    for (const pair of pairs) {
      const addr = pair.baseToken?.address?.toLowerCase();
      if (!addr) continue;
      const existing = bestPairByToken.get(addr);
      const liq = pair.liquidity?.usd || 0;
      const existingLiq = existing?.liquidity?.usd || 0;
      if (!existing || liq > existingLiq) {
        bestPairByToken.set(addr, pair);
      }
    }

    for (const [addr, pair] of bestPairByToken) {
      const price = parseFloat(pair.priceUsd || '0');
      if (price && !Number.isNaN(price)) {
        result[addr] = price;
        priceCache.set(addr, { price, fetchedAt: now });
      }
    }
  } catch {
    // Network failure — return whatever was already cached
  }

  return result;
}

/**
 * Formats a USD value for display, e.g. $1,234.56 or $0.0042
 */
export function formatUsdValue(amount: number, price: number | null | undefined): string {
  if (price === null || price === undefined || !amount || Number.isNaN(amount)) return '—';
  const value = amount * price;
  if (value === 0) return '$0.00';
  if (value < 0.01) return '<$0.01';
  if (value < 1000) return '$' + value.toFixed(2);
  return '$' + value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}
