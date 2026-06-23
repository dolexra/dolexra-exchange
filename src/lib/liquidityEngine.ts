import { ethers } from 'ethers';

const BSC_RPC = process.env.NEXT_PUBLIC_BSC_RPC || 'https://bsc-dataseed1.binance.org';

const PANCAKE_V2_FACTORY = '0xcA143Ce32Fe78f1f7019d7d551a6402fC5350c73';
const PANCAKE_V3_FACTORY = '0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865';

export const WBNB = '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c';
export const USDT = '0x55d398326f99059fF775485246999027B3197955';
export const BUSD = '0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56';

const V2_FACTORY_ABI = [
  'function getPair(address tokenA, address tokenB) external view returns (address pair)',
];

const V2_PAIR_ABI = [
  'function getReserves() external view returns (uint112 reserve0, uint112 reserve1, uint32 blockTimestampLast)',
  'function token0() external view returns (address)',
  'function token1() external view returns (address)',
  'function totalSupply() external view returns (uint256)',
  'function balanceOf(address) external view returns (uint256)',
];

const V3_FACTORY_ABI = [
  'function getPool(address tokenA, address tokenB, uint24 fee) external view returns (address pool)',
];

const V3_POOL_ABI = [
  'function slot0() external view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)',
  'function liquidity() external view returns (uint128)',
  'function fee() external view returns (uint24)',
];

const V2_ROUTER_ABI = [
  'function addLiquidity(address tokenA, address tokenB, uint amountADesired, uint amountBDesired, uint amountAMin, uint amountBMin, address to, uint deadline) external returns (uint amountA, uint amountB, uint liquidity)',
  'function addLiquidityETH(address token, uint amountTokenDesired, uint amountTokenMin, uint amountETHMin, address to, uint deadline) external payable returns (uint amountToken, uint amountETH, uint liquidity)',
  'function removeLiquidity(address tokenA, address tokenB, uint liquidity, uint amountAMin, uint amountBMin, address to, uint deadline) external returns (uint amountA, uint amountB)',
  'function removeLiquidityETH(address token, uint liquidity, uint amountTokenMin, uint amountETHMin, address to, uint deadline) external returns (uint amountToken, uint amountETH)',
  'function quote(uint amountA, uint reserveA, uint reserveB) external pure returns (uint amountB)',
];

export const V2_ROUTER = '0x10ED43C718714eb63d5aA57B78B54704E256024E';

export interface PoolInfo {
  type: 'V2' | 'V3';
  address: string;
  tokenA: string;
  tokenB: string;
  feeTier?: number;
  reserveA?: string;
  reserveB?: string;
  liquidity?: string;
  tvlUsd?: number;
  apr?: number;
}

function getProvider() {
  return new ethers.JsonRpcProvider(BSC_RPC);
}

export async function discoverBestPool(tokenA: string, tokenB: string): Promise<PoolInfo | null> {
  const provider = getProvider();
  const candidates: (PoolInfo & { score: number })[] = [];

  // Try V2 direct
  try {
    const factory = new ethers.Contract(PANCAKE_V2_FACTORY, V2_FACTORY_ABI, provider);
    const pairAddr = await factory.getPair(tokenA, tokenB) as string;
    if (pairAddr && pairAddr !== ethers.ZeroAddress) {
      const pair = new ethers.Contract(pairAddr, V2_PAIR_ABI, provider);
      const [r0, r1] = await pair.getReserves() as [bigint, bigint];
      const t0 = await pair.token0() as string;
      const [rA, rB] = t0.toLowerCase() === tokenA.toLowerCase() ? [r0, r1] : [r1, r0];
      const liquidityScore = Number(rA + rB);
      candidates.push({ type: 'V2', address: pairAddr, tokenA, tokenB, reserveA: rA.toString(), reserveB: rB.toString(), score: liquidityScore });
    }
  } catch {}

  // Try V3 with all fee tiers
  const feeTiers = [100, 500, 2500, 10000];
  for (const fee of feeTiers) {
    try {
      const factory = new ethers.Contract(PANCAKE_V3_FACTORY, V3_FACTORY_ABI, provider);
      const poolAddr = await factory.getPool(tokenA, tokenB, fee) as string;
      if (poolAddr && poolAddr !== ethers.ZeroAddress) {
        const pool = new ethers.Contract(poolAddr, V3_POOL_ABI, provider);
        const liq = await pool.liquidity() as bigint;
        if (liq > 0n) {
          candidates.push({ type: 'V3', address: poolAddr, tokenA, tokenB, feeTier: fee, liquidity: liq.toString(), score: Number(liq) });
        }
      }
    } catch {}
  }

  // Try V2 via intermediary tokens
  const intermediaries = [WBNB, USDT, BUSD].filter(t => t.toLowerCase() !== tokenA.toLowerCase() && t.toLowerCase() !== tokenB.toLowerCase());
  for (const mid of intermediaries) {
    try {
      const factory = new ethers.Contract(PANCAKE_V2_FACTORY, V2_FACTORY_ABI, provider);
      const p1 = await factory.getPair(tokenA, mid) as string;
      const p2 = await factory.getPair(mid, tokenB) as string;
      if (p1 !== ethers.ZeroAddress && p2 !== ethers.ZeroAddress) {
        candidates.push({ type: 'V2', address: p1, tokenA, tokenB: mid, score: 1000 }); // Lower priority
      }
    } catch {}
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0];
  const { score: _, ...pool } = best;
  return pool;
}

export async function getV2LPBalance(pairAddress: string, walletAddress: string): Promise<{ lpBalance: string; share: number; tokenAAmount: string; tokenBAmount: string }> {
  try {
    const provider = getProvider();
    const pair = new ethers.Contract(pairAddress, V2_PAIR_ABI, provider);
    const [lpBal, totalSupply, r0, r1] = await Promise.all([
      pair.balanceOf(walletAddress) as Promise<bigint>,
      pair.totalSupply() as Promise<bigint>,
      pair.getReserves().then((r: [bigint, bigint]) => r[0]),
      pair.getReserves().then((r: [bigint, bigint, unknown]) => r[1]),
    ]);
    const share = totalSupply > 0n ? Number(lpBal) / Number(totalSupply) : 0;
    return {
      lpBalance: ethers.formatUnits(lpBal, 18),
      share,
      tokenAAmount: (Number(r0) * share / 1e18).toFixed(6),
      tokenBAmount: (Number(r1) * share / 1e18).toFixed(6),
    };
  } catch {
    return { lpBalance: '0', share: 0, tokenAAmount: '0', tokenBAmount: '0' };
  }
}

export { V2_PAIR_ABI, V2_FACTORY_ABI, V2_ROUTER_ABI };
