'use client';
import Link from 'next/link';
import { useState, useEffect } from 'react';

const STATS = [
  { label: 'Network', value: 'BSC Mainnet' },
  { label: 'Chain ID', value: '56' },
  { label: 'Protocol', value: 'PancakeSwap V2+V3' },
  { label: 'Status', value: '🟢 Live' },
];

export default function HeroSection() {
  const [tvl, setTvl] = useState('—');
  useEffect(() => {
    fetch('https://api.llama.fi/protocol/pancakeswap')
      .then(r => r.json())
      .then(d => {
        const val = d.currentChainTvls?.BSC;
        if (val) setTvl('$' + (val / 1e9).toFixed(2) + 'B');
      })
      .catch(() => {});
  }, []);

  return (
    <section style={{ padding: '4rem 1rem 3rem', textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
      {/* Background glow */}
      <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', width: '600px', height: '300px', background: 'radial-gradient(ellipse, rgba(0,242,255,0.06) 0%, transparent 70%)', pointerEvents: 'none' }} />

      <div style={{ maxWidth: '800px', margin: '0 auto', position: 'relative' }}>
        <div style={{ display: 'inline-block', border: '1px solid rgba(0,242,255,0.3)', borderRadius: '20px', padding: '4px 16px', marginBottom: '1.5rem', color: '#00f2ff', fontSize: '0.8rem' }}>
          ✦ Powered by PancakeSwap V2 &amp; V3
        </div>

        <h1 style={{ fontSize: 'clamp(2.5rem,6vw,4rem)', fontWeight: 900, margin: '0 0 1rem', lineHeight: 1.1 }}>
          <span style={{ color: '#ffffff' }}>Trade on </span>
          <span style={{ color: '#00f2ff' }}>Dolexra</span>
          <br />
          <span style={{ color: '#ffffff' }}>BSC Exchange</span>
        </h1>

        <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: '1.1rem', marginBottom: '2.5rem', lineHeight: 1.6 }}>
          Swap, stake, and provide liquidity on Binance Smart Chain.<br />
          Best routes. Live prices. Zero mock data.
        </p>

        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap', marginBottom: '3rem' }}>
          <Link href="/swap" className="btn-primary" style={{ padding: '14px 32px', fontSize: '1rem', textDecoration: 'none', display: 'inline-block' }}>
            Start Trading
          </Link>
          <Link href="/liquidity" className="btn-outline" style={{ padding: '14px 32px', fontSize: '1rem', textDecoration: 'none', display: 'inline-block' }}>
            Add Liquidity
          </Link>
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: '2rem', flexWrap: 'wrap' }}>
          {STATS.map(s => (
            <div key={s.label} style={{ textAlign: 'center' }}>
              <div style={{ color: '#00f2ff', fontWeight: 700, fontSize: '1rem' }}>{s.value}</div>
              <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.75rem' }}>{s.label}</div>
            </div>
          ))}
          <div style={{ textAlign: 'center' }}>
            <div style={{ color: '#00f2ff', fontWeight: 700, fontSize: '1rem' }}>{tvl}</div>
            <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.75rem' }}>BSC TVL</div>
          </div>
        </div>
      </div>
    </section>
  );
}
