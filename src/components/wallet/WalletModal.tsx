'use client';
import { useState } from 'react';
import { useWalletStore } from '@/store';
import { connectWallet, getWalletStatus, isMobile, type WalletType } from '@/lib/walletService';

interface WalletOption {
  id: WalletType;
  name: string;
  logo: string;
  description: string;
}

const WALLETS: WalletOption[] = [
  { id: 'metamask', name: 'MetaMask', logo: 'https://upload.wikimedia.org/wikipedia/commons/3/36/MetaMask_Fox.svg', description: 'Connect using MetaMask browser extension' },
  { id: 'trustwallet', name: 'Trust Wallet', logo: 'https://trustwallet.com/assets/images/media/assets/TWT.png', description: 'Connect using Trust Wallet' },
  { id: 'safepal', name: 'SafePal', logo: 'https://assets.coingecko.com/coins/images/13769/small/SafePAL.png', description: 'Connect using SafePal wallet' },
  { id: 'binance', name: 'Binance Wallet', logo: 'https://upload.wikimedia.org/wikipedia/commons/1/12/Binance_logo.svg', description: 'Connect using Binance Chain Wallet' },
  { id: 'walletconnect', name: 'WalletConnect', logo: 'https://registry.walletconnect.com/api/v1/logo/md/walletconnect', description: 'Scan QR code with any compatible wallet' },
];

export default function WalletModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [loading, setLoading] = useState<WalletType | null>(null);
  const [error, setError] = useState('');
  const { setWallet, setConnecting } = useWalletStore();
  const mobile = typeof window !== 'undefined' && isMobile();

  if (!isOpen) return null;

  async function handleConnect(walletType: WalletType) {
    setError('');
    setLoading(walletType);
    setConnecting(true);
    try {
      const result = await connectWallet(walletType);
      if (result) {
        setWallet(result.address, walletType, result.provider, 56);
        onClose();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Connection failed';
      setError(msg.includes('rejected') ? 'Connection rejected by user' : msg);
    } finally {
      setLoading(null);
      setConnecting(false);
    }
  }

  return (
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: '1rem' }}
      onClick={onClose}
    >
      <div
        style={{ background: '#0d0d1a', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '16px', width: '100%', maxWidth: '420px', padding: '1.5rem' }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h2 style={{ color: '#ffffff', fontSize: '1.2rem', fontWeight: 700, margin: 0 }}>Connect Wallet</h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.6)', fontSize: '1.5rem', cursor: 'pointer', lineHeight: 1 }}>×</button>
        </div>

        {mobile && (
          <p style={{ color: 'rgba(0,242,255,0.8)', fontSize: '0.8rem', marginBottom: '1rem', padding: '0.5rem', background: 'rgba(0,242,255,0.05)', borderRadius: '8px', border: '1px solid rgba(0,242,255,0.15)' }}>
            📱 Mobile detected — tap a wallet to open its app or use WalletConnect
          </p>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {WALLETS.map(wallet => {
            const status = !mobile ? getWalletStatus(wallet.id) : 'unknown';
            const isLoading = loading === wallet.id;

            return (
              <button
                key={wallet.id}
                onClick={() => handleConnect(wallet.id)}
                disabled={!!loading}
                style={{
                  display: 'flex', alignItems: 'center', gap: '1rem',
                  background: isLoading ? 'rgba(0,242,255,0.1)' : 'rgba(255,255,255,0.04)',
                  border: `1px solid ${isLoading ? 'rgba(0,242,255,0.5)' : 'rgba(255,255,255,0.08)'}`,
                  borderRadius: '12px', padding: '1rem', cursor: loading ? 'not-allowed' : 'pointer',
                  textAlign: 'left', width: '100%', transition: 'all 0.2s',
                  opacity: loading && !isLoading ? 0.5 : 1,
                }}
                onMouseEnter={e => { if (!loading) e.currentTarget.style.borderColor = 'rgba(0,242,255,0.4)'; }}
                onMouseLeave={e => { if (!isLoading) e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; }}
              >
                <img
                  src={wallet.logo}
                  alt={wallet.name}
                  style={{ width: '36px', height: '36px', borderRadius: '8px', objectFit: 'contain' }}
                  onError={e => { e.currentTarget.src = `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect fill="%2300f2ff22" width="100" height="100" rx="10"/><text y="60" x="50" text-anchor="middle" font-size="50" fill="%2300f2ff">W</text></svg>`; }}
                />
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ color: '#ffffff', fontWeight: 600, fontSize: '0.95rem' }}>{wallet.name}</span>
                    {!mobile && status === 'installed' && (
                      <span style={{ background: 'rgba(0,242,255,0.15)', color: '#00f2ff', fontSize: '0.65rem', padding: '1px 6px', borderRadius: '4px' }}>Detected</span>
                    )}
                  </div>
                  <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.78rem' }}>{wallet.description}</span>
                </div>
                {isLoading ? (
                  <div style={{ width: '20px', height: '20px', border: '2px solid rgba(0,242,255,0.3)', borderTopColor: '#00f2ff', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                ) : (
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path d="M6 4l4 4-4 4" stroke="rgba(255,255,255,0.4)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                )}
              </button>
            );
          })}
        </div>

        {error && (
          <p style={{ color: '#ff4444', fontSize: '0.85rem', marginTop: '1rem', textAlign: 'center' }}>{error}</p>
        )}

        <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.75rem', textAlign: 'center', marginTop: '1rem' }}>
          BSC Mainnet (Chain ID: 56) only
        </p>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
