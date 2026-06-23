import { ethers } from 'ethers';
import type { Token } from '@/store';

const BSC_RPC = process.env.NEXT_PUBLIC_BSC_RPC || 'https://bsc-dataseed1.binance.org';

// Extended ABI — includes name(), which the existing ERC20_ABI in swapEngine.ts doesn't have
const ERC20_METADATA_ABI = [
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function totalSupply() view returns (uint256)',
];

export interface FetchedTokenResult {
  ok: boolean;
  token?: Token;
  error?: string;
}

/**
 * Validates an address shape before hitting the RPC.
 */
export function isValidAddress(address: string): boolean {
  try {
    return ethers.isAddress(address);
  } catch {
    return false;
  }
}

/**
 * Fetches name/symbol/decimals for any ERC20 contract address on BSC.
 * Returns a Token-shaped object compatible with the rest of the app
 * (TokenSelector, SwapInterface, swapEngine) without touching their code.
 */
export async function fetchTokenMetadata(address: string): Promise<FetchedTokenResult> {
  if (!isValidAddress(address)) {
    return { ok: false, error: 'Not a valid contract address' };
  }

  const provider = new ethers.JsonRpcProvider(BSC_RPC);

  try {
    // Confirm there's actually contract code at this address (not an EOA)
    const code = await provider.getCode(address);
    if (!code || code === '0x') {
      return { ok: false, error: 'No contract found at this address' };
    }

    const contract = new ethers.Contract(address, ERC20_METADATA_ABI, provider);

    const [name, symbol, decimals] = await Promise.all([
      contract.name().catch(() => 'Unknown Token'),
      contract.symbol().catch(() => '???'),
      contract.decimals().catch(() => 18),
    ]);

    const token: Token = {
      id: `custom-${address.toLowerCase()}`,
      name: String(name),
      symbol: String(symbol),
      network: 'BSC',
      contractAddress: ethers.getAddress(address), // checksummed
      decimals: Number(decimals),
      logoUrl: undefined,
      isActive: true,
      isVerified: false,
      isLiquidityEnabled: false, // imported tokens are never auto-enabled for Liquidity; an admin must opt in explicitly
      isCustom: true, // flags this as an imported, unverified token
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    return { ok: true, token };
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Failed to read token contract';
    return { ok: false, error: msg.includes('could not decode') ? 'This address is not a valid ERC20 token' : msg.slice(0, 120) };
  }
}
