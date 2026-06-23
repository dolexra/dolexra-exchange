import { ethers } from 'ethers';

const BSC_RPC = process.env.NEXT_PUBLIC_BSC_RPC || 'https://bsc-dataseed1.binance.org';
const V2_ROUTER = '0x10ED43C718714eb63d5aA57B78B54704E256024E';
const V3_QUOTER = '0xB048BBC1Ee6B733FFfcfb9e9cef7375518e25997';
const WBNB = '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c';
const USDT = '0x55d398326f99059fF775485246999027B3197955';
const BUSD = '0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56';

const V2_ROUTER_ABI = [
  'function getAmountsOut(uint amountIn, address[] memory path) public view returns (uint[] memory amounts)',
  'function swapExactTokensForTokens(uint amountIn, uint amountOutMin, address[] calldata path, address to, uint deadline) external returns (uint[] memory amounts)',
  'function swapExactETHForTokens(uint amountOutMin, address[] calldata path, address to, uint deadline) external payable returns (uint[] memory amounts)',
  'function swapExactTokensForETH(uint amountIn, uint amountOutMin, address[] calldata path, address to, uint deadline) external returns (uint[] memory amounts)',
];

const V3_QUOTER_ABI = [
  'function quoteExactInputSingle(address tokenIn, address tokenOut, uint24 fee, uint256 amountIn, uint160 sqrtPriceLimitX96) external returns (uint256 amountOut)',
  'function quoteExactInput(bytes memory path, uint256 amountIn) external returns (uint256 amountOut)',
];

const ERC20_ABI = [
  'function decimals() view returns (uint8)',
  'function symbol() view returns (string)',
  'function balanceOf(address) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
];

interface QuoteCandidate {
  amount: bigint;
  route: string[];
  version: 'V2' | 'V3' | 'V2_MULTIHOP';
  feeTier?: number;
}

export interface SwapQuote {
  amountOut: string;
  amountOutMin: string;
  route: string[];
  routeVersion: 'V2' | 'V3' | 'V2_MULTIHOP';
  priceImpact: number;
  gasEstimate: string;
  path: string[];
  feeTier?: number;
}

export interface SwapResult {
  success: boolean;
  txHash?: string;
  error?: string;
}

function getProvider(): ethers.JsonRpcProvider {
  return new ethers.JsonRpcProvider(BSC_RPC);
}

async function tryV2Quote(
  tokenIn: string,
  tokenOut: string,
  amountIn: bigint,
  path: string[]
): Promise<bigint | null> {
  try {
    const provider = getProvider();
    const router = new ethers.Contract(V2_ROUTER, V2_ROUTER_ABI, provider);
    const amounts = await router.getAmountsOut(amountIn, path);
    return amounts[amounts.length - 1] as bigint;
  } catch {
    return null;
  }
}

async function tryV3Quote(
  tokenIn: string,
  tokenOut: string,
  amountIn: bigint,
  feeTier: number
): Promise<bigint | null> {
  try {
    const provider = getProvider();
    const quoter = new ethers.Contract(V3_QUOTER, V3_QUOTER_ABI, provider);
    const amountOut = await quoter.quoteExactInputSingle(tokenIn, tokenOut, feeTier, amountIn, 0);
    return amountOut as bigint;
  } catch {
    return null;
  }
}

function calculatePriceImpact(amountIn: bigint, amountOut: bigint, tokenInDecimals: number, tokenOutDecimals: number): number {
  // Simplified price impact - in production use the actual reserve data
  const inFloat = Number(amountIn) / Math.pow(10, tokenInDecimals);
  const outFloat = Number(amountOut) / Math.pow(10, tokenOutDecimals);
  // Estimate: larger trades have more impact
  const ratio = inFloat / (outFloat + inFloat);
  return Math.min(ratio * 100, 100);
}

export async function getSwapQuote(
  tokenIn: string,
  tokenOut: string,
  amountIn: string,
  tokenInDecimals: number,
  tokenOutDecimals: number,
  slippageBps: number = 50 // 0.5%
): Promise<SwapQuote | null> {
  const amountInWei = ethers.parseUnits(amountIn, tokenInDecimals);

  const candidates: QuoteCandidate[] = [];

  function addCandidate(amount: bigint | null, route: string[], version: QuoteCandidate['version'], feeTier?: number): void {
    if (amount && amount > 0n) {
      candidates.push({ amount, route, version, feeTier });
    }
  }

  // Route 1: Direct V2
  addCandidate(
    await tryV2Quote(tokenIn, tokenOut, amountInWei, [tokenIn, tokenOut]),
    [tokenIn, tokenOut], 'V2'
  );

  // Route 2: V2 via WBNB
  if (tokenIn !== WBNB && tokenOut !== WBNB) {
    addCandidate(
      await tryV2Quote(tokenIn, tokenOut, amountInWei, [tokenIn, WBNB, tokenOut]),
      [tokenIn, WBNB, tokenOut], 'V2_MULTIHOP'
    );
  }

  // Route 3: V2 via WBNB -> USDT
  if (tokenIn !== WBNB && tokenOut !== WBNB && tokenOut !== USDT) {
    addCandidate(
      await tryV2Quote(tokenIn, tokenOut, amountInWei, [tokenIn, WBNB, USDT, tokenOut]),
      [tokenIn, WBNB, USDT, tokenOut], 'V2_MULTIHOP'
    );
  }

  // Route 4: V3 direct (various fee tiers)
  const feeTiers = [100, 500, 2500, 10000];
  for (const fee of feeTiers) {
    addCandidate(
      await tryV3Quote(tokenIn, tokenOut, amountInWei, fee),
      [tokenIn, tokenOut], 'V3', fee
    );
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => (b.amount > a.amount ? 1 : -1));
  const bestQuote: QuoteCandidate = candidates[0];

  const amountOut = ethers.formatUnits(bestQuote.amount, tokenOutDecimals);
  const slippageMultiplier = BigInt(10000 - slippageBps);
  const amountOutMinWei = (bestQuote.amount * slippageMultiplier) / 10000n;
  const amountOutMin = ethers.formatUnits(amountOutMinWei, tokenOutDecimals);
  
  const priceImpact = calculatePriceImpact(amountInWei, bestQuote.amount, tokenInDecimals, tokenOutDecimals);

  return {
    amountOut,
    amountOutMin,
    route: bestQuote.route,
    routeVersion: bestQuote.version,
    priceImpact,
    gasEstimate: bestQuote.version === 'V3' ? '180000' : bestQuote.route.length > 2 ? '200000' : '150000',
    path: bestQuote.route,
    feeTier: bestQuote.feeTier,
  };
}

export async function checkAllowance(
  tokenAddress: string,
  ownerAddress: string,
  spenderAddress: string
): Promise<bigint> {
  try {
    const provider = getProvider();
    const token = new ethers.Contract(tokenAddress, ERC20_ABI, provider);
    return await token.allowance(ownerAddress, spenderAddress) as bigint;
  } catch {
    return 0n;
  }
}

export async function getTokenBalance(tokenAddress: string, walletAddress: string): Promise<string> {
  try {
    const provider = getProvider();
    if (tokenAddress.toLowerCase() === WBNB.toLowerCase()) {
      const balance = await provider.getBalance(walletAddress);
      return ethers.formatEther(balance);
    }
    const token = new ethers.Contract(tokenAddress, ERC20_ABI, provider);
    const decimals = await token.decimals() as number;
    const balance = await token.balanceOf(walletAddress) as bigint;
    return ethers.formatUnits(balance, decimals);
  } catch {
    return '0';
  }
}

export { V2_ROUTER, WBNB, USDT, BUSD, ERC20_ABI, V2_ROUTER_ABI };
