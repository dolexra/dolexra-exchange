'use client';
import type { Token } from '@/store';

export default function TokenInfoModal({ token, onClose }: {
  token: Token;
  onClose: () => void;
}) {
  const links: { label: string; url?: string; icon: string }[] = [
    { label: 'Website', url: token.websiteUrl, icon: '🌐' },
    { label: 'Whitepaper', url: token.whitepaperUrl, icon: '📄' },
    { label: 'Twitter / X', url: token.twitterUrl, icon: '𝕏' },
    { label: 'Telegram', url: token.telegramUrl, icon: '✈️' },
    { label: 'GeckoTerminal', url: token.geckoTerminalUrl, icon: '🦎' },
  ];
  const hasAnyLink = links.some(l => l.url);

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200, padding: '1rem' }}
      onClick={onClose}>
      <div style={{ background: '#0d0d1a', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '16px', width: '100%', maxWidth: '420px', maxHeight: '85vh', overflow: 'auto' }}
        onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div style={{ padding: '1.5rem', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              {token.logoUrl ? (
                <img src={token.logoUrl} alt="" style={{ width: '44px', height: '44px', borderRadius: '50%' }} onError={e => { e.currentTarget.style.display = 'none'; }} />
              ) : (
                <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: 'rgba(0,242,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#00f2ff', fontWeight: 700, fontSize: '1.1rem' }}>{token.symbol[0]}</div>
              )}
              <div>
                <div style={{ color: '#ffffff', fontWeight: 700, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {token.name}
                  {token.isVerified && <span style={{ color: '#00f2ff', fontSize: '0.9rem' }} title="Verified">✓</span>}
                </div>
                <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.85rem' }}>{token.symbol} · {token.network}</div>
              </div>
            </div>
            <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', fontSize: '1.4rem', cursor: 'pointer', lineHeight: 1 }}>×</button>
          </div>
        </div>

        {/* Body */}
        <div style={{ padding: '1.5rem' }}>
          {/* Contract details */}
          <div style={{ marginBottom: '1.25rem' }}>
            <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.72rem', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Contract Address</div>
            <a href={`https://bscscan.com/address/${token.contractAddress}`} target="_blank" rel="noopener noreferrer"
              style={{ color: '#00f2ff', fontSize: '0.82rem', fontFamily: 'monospace', textDecoration: 'none', wordBreak: 'break-all' }}>
              {token.contractAddress}
            </a>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1.25rem' }}>
            <div style={{ background: 'rgba(0,242,255,0.04)', borderRadius: '10px', padding: '0.75rem' }}>
              <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.7rem' }}>Decimals</div>
              <div style={{ color: '#ffffff', fontWeight: 600 }}>{token.decimals}</div>
            </div>
            <div style={{ background: 'rgba(0,242,255,0.04)', borderRadius: '10px', padding: '0.75rem' }}>
              <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.7rem' }}>Status</div>
              <div style={{ color: token.isActive ? '#00ff88' : '#ff4444', fontWeight: 600 }}>{token.isActive ? 'Active' : 'Inactive'}</div>
            </div>
          </div>

          {/* Links — sourced from our own database, not external redirects */}
          <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.72rem', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Resources
          </div>
          {!hasAnyLink ? (
            <div style={{ color: 'rgba(255,255,255,0.35)', fontSize: '0.85rem', padding: '1rem 0', textAlign: 'center' }}>
              No additional resources have been added for this token yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {links.filter(l => l.url).map(l => (
                <a key={l.label} href={l.url} target="_blank" rel="noopener noreferrer"
                  style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '10px', textDecoration: 'none', color: '#ffffff', fontSize: '0.88rem' }}
                  onMouseEnter={e => { e.currentTarget.style.background = 'rgba(0,242,255,0.06)'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.03)'; }}>
                  <span>{l.icon}</span>
                  <span style={{ flex: 1 }}>{l.label}</span>
                  <span style={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.75rem' }}>↗</span>
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
