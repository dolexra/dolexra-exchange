'use client';

import { ethers } from 'ethers';

const BSC_CHAIN_ID = 56;
const BSC_CHAIN_ID_HEX = '0x38';
const WALLETCONNECT_PROJECT_ID = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || 'de318a99e5a5d6a59ee9c27cdbd73948';

export type WalletType = 'metamask' | 'trustwallet' | 'safepal' | 'binance' | 'walletconnect';

export interface WalletProvider {
  isMetaMask?: boolean;
  isTrust?: boolean;
  isTrustWallet?: boolean;
  isSafePal?: boolean;
  isBinance?: boolean;
  isBinanceW3WSDK?: boolean;
  providers?: WalletProvider[];
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  on: (event: string, handler: (...args: unknown[]) => void) => void;
  removeListener: (event: string, handler: (...args: unknown[]) => void) => void;
}

declare global {
  interface Window {
    ethereum?: WalletProvider;
    trustwallet?: WalletProvider;
    BinanceChain?: WalletProvider;
    safepal?: WalletProvider;
    web3?: { currentProvider?: WalletProvider };
  }
}

export function isMobile(): boolean {
  if (typeof window === 'undefined') return false;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

function findMetaMaskProvider(): WalletProvider | null {
  if (typeof window === 'undefined') return null;

  const eth = window.ethereum;
  if (!eth) return null;

  // Multiple providers: look in providers array
  if (eth.providers && Array.isArray(eth.providers)) {
    const mm = eth.providers.find(p => p.isMetaMask === true && !p.isTrust && !p.isTrustWallet);
    if (mm) return mm;
  }

  // Single provider that is MetaMask (not Trust Wallet impersonating MetaMask)
  if (eth.isMetaMask === true && !eth.isTrust && !eth.isTrustWallet) {
    return eth;
  }

  return null;
}

function findTrustWalletProvider(): WalletProvider | null {
  if (typeof window === 'undefined') return null;

  // Trust Wallet injects window.trustwallet
  if (window.trustwallet) return window.trustwallet;

  const eth = window.ethereum;
  if (!eth) return null;

  // Multiple providers
  if (eth.providers && Array.isArray(eth.providers)) {
    const tw = eth.providers.find(p => p.isTrust === true || p.isTrustWallet === true);
    if (tw) return tw;
  }

  if (eth.isTrust === true || eth.isTrustWallet === true) return eth;

  return null;
}

function findSafePalProvider(): WalletProvider | null {
  if (typeof window === 'undefined') return null;

  if (window.safepal) return window.safepal;

  const eth = window.ethereum;
  if (!eth) return null;

  if (eth.providers && Array.isArray(eth.providers)) {
    const sp = eth.providers.find(p => p.isSafePal === true);
    if (sp) return sp;
  }

  if (eth.isSafePal === true) return eth;
  return null;
}

function findBinanceProvider(): WalletProvider | null {
  if (typeof window === 'undefined') return null;

  if (window.BinanceChain) return window.BinanceChain;

  const eth = window.ethereum;
  if (!eth) return null;

  if (eth.providers && Array.isArray(eth.providers)) {
    const bn = eth.providers.find(p => p.isBinance === true || p.isBinanceW3WSDK === true);
    if (bn) return bn;
  }

  if (eth.isBinance === true || eth.isBinanceW3WSDK === true) return eth;
  return null;
}

async function ensureBSCNetwork(provider: WalletProvider): Promise<void> {
  const chainId = await provider.request({ method: 'eth_chainId' }) as string;
  if (chainId !== BSC_CHAIN_ID_HEX) {
    try {
      await provider.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: BSC_CHAIN_ID_HEX }],
      });
    } catch (switchError: unknown) {
      if ((switchError as { code?: number }).code === 4902) {
        await provider.request({
          method: 'wallet_addEthereumChain',
          params: [{
            chainId: BSC_CHAIN_ID_HEX,
            chainName: 'BNB Smart Chain',
            nativeCurrency: { name: 'BNB', symbol: 'BNB', decimals: 18 },
            rpcUrls: ['https://bsc-dataseed1.binance.org/', 'https://bsc-dataseed2.binance.org/'],
            blockExplorerUrls: ['https://bscscan.com/'],
          }],
        });
      } else {
        throw switchError;
      }
    }
  }
}

export async function connectWallet(walletType: WalletType): Promise<{ address: string; provider: WalletProvider } | null> {
  if (isMobile()) {
    return connectMobileWallet(walletType);
  }
  return connectDesktopWallet(walletType);
}

async function connectDesktopWallet(walletType: WalletType): Promise<{ address: string; provider: WalletProvider } | null> {
  let provider: WalletProvider | null = null;

  switch (walletType) {
    case 'metamask':
      provider = findMetaMaskProvider();
      if (!provider) {
        window.open('https://metamask.io/download/', '_blank');
        return null;
      }
      break;
    case 'trustwallet':
      provider = findTrustWalletProvider();
      if (!provider) {
        window.open('https://trustwallet.com/browser-extension', '_blank');
        return null;
      }
      break;
    case 'safepal':
      provider = findSafePalProvider();
      if (!provider) {
        window.open('https://www.safepal.com/download', '_blank');
        return null;
      }
      break;
    case 'binance':
      provider = findBinanceProvider();
      if (!provider) {
        window.open('https://www.bnbchain.org/en/binance-wallet', '_blank');
        return null;
      }
      break;
    case 'walletconnect':
      return connectWalletConnect();
  }

  if (!provider) return null;

  const accounts = await provider.request({ method: 'eth_requestAccounts' }) as string[];
  if (!accounts || accounts.length === 0) return null;

  await ensureBSCNetwork(provider);

  return { address: accounts[0], provider };
}

async function connectMobileWallet(walletType: WalletType): Promise<{ address: string; provider: WalletProvider } | null> {
  // On mobile, check if wallet browser is injecting the provider
  const eth = window.ethereum;

  if (walletType === 'walletconnect') {
    return connectWalletConnect();
  }

  // If user is already in the wallet's in-app browser, try direct connection
  switch (walletType) {
    case 'metamask':
      if (eth?.isMetaMask) {
        const accounts = await eth.request({ method: 'eth_requestAccounts' }) as string[];
        if (accounts?.length > 0) {
          await ensureBSCNetwork(eth);
          return { address: accounts[0], provider: eth };
        }
      }
      // Deep link to MetaMask app
      const mmDeeplink = `https://metamask.app.link/dapp/${window.location.host}${window.location.pathname}`;
      window.location.href = mmDeeplink;
      return null;

    case 'trustwallet':
      if (eth?.isTrust || eth?.isTrustWallet || window.trustwallet) {
        const twProvider = window.trustwallet || eth;
        const accounts = await twProvider!.request({ method: 'eth_requestAccounts' }) as string[];
        if (accounts?.length > 0) {
          await ensureBSCNetwork(twProvider!);
          return { address: accounts[0], provider: twProvider! };
        }
      }
      const twDeeplink = `trust://open_url?coin_id=20000714&url=${encodeURIComponent(window.location.href)}`;
      window.location.href = twDeeplink;
      return null;

    case 'safepal':
      if (eth?.isSafePal || window.safepal) {
        const sp = window.safepal || eth;
        const accounts = await sp!.request({ method: 'eth_requestAccounts' }) as string[];
        if (accounts?.length > 0) {
          await ensureBSCNetwork(sp!);
          return { address: accounts[0], provider: sp! };
        }
      }
      window.location.href = `safepalwallet://open?url=${encodeURIComponent(window.location.href)}`;
      return null;

    case 'binance':
      if (eth?.isBinance || window.BinanceChain) {
        const bn = window.BinanceChain || eth;
        const accounts = await bn!.request({ method: 'eth_requestAccounts' }) as string[];
        if (accounts?.length > 0) {
          await ensureBSCNetwork(bn!);
          return { address: accounts[0], provider: bn! };
        }
      }
      return connectWalletConnect();
  }

  return null;
}

async function connectWalletConnect(): Promise<{ address: string; provider: WalletProvider } | null> {
  try {
    const { EthereumProvider } = await import('@walletconnect/ethereum-provider');
    const wcProvider = await EthereumProvider.init({
      projectId: WALLETCONNECT_PROJECT_ID,
      chains: [BSC_CHAIN_ID],
      showQrModal: true,
      metadata: {
        name: 'Dolexra Exchange',
        description: 'Decentralized Exchange on BSC',
        url: typeof window !== 'undefined' ? window.location.origin : 'https://dolexra.com',
        icons: ['/logo.png'],
      },
    });

    await wcProvider.connect();
    const accounts = await wcProvider.request({ method: 'eth_accounts' }) as string[];

    if (!accounts || accounts.length === 0) return null;

    return { address: accounts[0], provider: wcProvider as unknown as WalletProvider };
  } catch (err) {
    console.error('WalletConnect error:', err);
    return null;
  }
}

export function getWalletStatus(walletType: WalletType): 'installed' | 'not_installed' | 'unknown' {
  if (typeof window === 'undefined') return 'unknown';
  if (isMobile()) return 'unknown';

  switch (walletType) {
    case 'metamask': return findMetaMaskProvider() ? 'installed' : 'not_installed';
    case 'trustwallet': return findTrustWalletProvider() ? 'installed' : 'not_installed';
    case 'safepal': return findSafePalProvider() ? 'installed' : 'not_installed';
    case 'binance': return findBinanceProvider() ? 'installed' : 'not_installed';
    case 'walletconnect': return 'installed'; // Always available
    default: return 'unknown';
  }
}
