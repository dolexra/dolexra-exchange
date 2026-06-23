import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { WalletProvider, WalletType } from '@/lib/walletService';

export interface Token {
  id: string;
  name: string;
  symbol: string;
  network: string;
  contractAddress: string;
  logoUrl?: string;
  decimals: number;
  isActive: boolean;
  isVerified: boolean;
  isLiquidityEnabled: boolean;
  isCustom?: boolean; // true for tokens resolved on-the-fly from a pasted contract address (see tokenFetcher.ts)
  websiteUrl?: string;
  whitepaperUrl?: string;
  twitterUrl?: string;
  telegramUrl?: string;
  geckoTerminalUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StakingPool {
  id: string;
  name: string;
  description?: string;
  stakeTokenId: string;
  rewardTokenId: string;
  stakeTokenAddr: string;
  rewardTokenAddr: string;
  contractAddress?: string;
  apr: number;
  lockDuration: number;
  minStake: string;
  maxStake: string;
  poolCap: string;
  rewardBudget: string;
  startDate?: string;
  endDate?: string;
  isActive: boolean;
  isPaused: boolean;
  isFeatured: boolean;
  poolType: string;
  stakeTokenName?: string;
  stakeTokenSymbol?: string;
  stakeTokenLogo?: string;
  rewardTokenName?: string;
  rewardTokenSymbol?: string;
  rewardTokenLogo?: string;
}

interface WalletState {
  address: string | null;
  walletType: WalletType | null;
  provider: WalletProvider | null;
  chainId: number | null;
  isConnecting: boolean;
  setWallet: (address: string, walletType: WalletType, provider: WalletProvider, chainId?: number) => void;
  disconnect: () => void;
  setConnecting: (v: boolean) => void;
}

interface TokenState {
  tokens: Token[];
  lastFetched: number;
  setTokens: (tokens: Token[]) => void;
  fetchTokens: () => Promise<void>;
}

interface StakingState {
  pools: StakingPool[];
  fetchPools: () => Promise<void>;
}

export const useWalletStore = create<WalletState>()(
  persist(
    (set) => ({
      address: null,
      walletType: null,
      provider: null,
      chainId: null,
      isConnecting: false,
      setWallet: (address, walletType, provider, chainId = 56) =>
        set({ address, walletType, provider, chainId, isConnecting: false }),
      disconnect: () => set({ address: null, walletType: null, provider: null, chainId: null }),
      setConnecting: (v) => set({ isConnecting: v }),
    }),
    {
      name: 'dolexra-wallet',
      partialize: (state) => ({ address: state.address, walletType: state.walletType }),
    }
  )
);

export const useTokenStore = create<TokenState>()((set, get) => ({
  tokens: [],
  lastFetched: 0,
  setTokens: (tokens) => set({ tokens, lastFetched: Date.now() }),
  fetchTokens: async () => {
    const now = Date.now();
    if (now - get().lastFetched < 30000) return; // 30s cache
    try {
      const res = await fetch('/api/tokens');

      // Guard against an empty or non-JSON body (e.g. a server error that
      // didn't produce a JSON response) before calling res.json(), which
      // throws an unhelpful "Unexpected end of JSON input" otherwise.
      const text = await res.text();
      if (!text) {
        console.error('[fetchTokens] /api/tokens returned an empty response body. Status:', res.status);
        return;
      }

      let data: { tokens?: unknown[]; error?: string };
      try {
        data = JSON.parse(text);
      } catch {
        console.error('[fetchTokens] /api/tokens did not return valid JSON. Status:', res.status, 'Body:', text.slice(0, 200));
        return;
      }

      if (data.error) {
        console.error('[fetchTokens] API returned an error:', data.error);
      }

      set({ tokens: (data.tokens as never[]) || [], lastFetched: now });
    } catch (err) {
      console.error('[fetchTokens] Network or unexpected error:', err);
    }
  },
}));

export const useStakingStore = create<StakingState>()((set) => ({
  pools: [],
  fetchPools: async () => {
    try {
      const res = await fetch('/api/staking');
      const data = await res.json();
      set({ pools: data.pools || [] });
    } catch (err) {
      console.error('Failed to fetch staking pools:', err);
    }
  },
}));
