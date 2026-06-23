'use client';
import { useEffect, useState } from 'react';

interface Trade {
  time: string;
  pair: string;
  type: string;
  price: string;
  amount: string;
  wallet: string;
  txHash: string;
  valueUsd: string;
}

export default function LiveTradeFeed() {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    try {
      const res = await fetch('/api/trades');
      const data = await res.json();
      setTrades(data.trades || []);
    } catch {} finally { setLoading(false); }
  }

  useEffect(() => {
    load();
    const i = setInterval(load, 15000);
    return () => clearInterval(i);
  }, []);

  function timeAgo(iso: string) {
    const diff = Date.now() - new Date(iso).getTime();
    const s = Math.floor(diff / 1000);
    if (s < 60) return s + 's ago';
    if (s < 3600) return Math.floor(s / 60) + 'm ago';
    return Math.floor(s / 3600) + 'h ago';
  }

  return (
    <section>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h2 style={{ color: '#ffffff', fontSize: '1.2rem', fontWeight: 700, margin: 0 }}>Live Trades</h2>
        <span style={{ color: '#00ff88', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
          <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#00ff88', display: 'inline-block', animation: 'pulse 2s infinite' }} />
          Live
        </span>
      </div>

      <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(0,242,255,0.1)', borderRadius: '12px', overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '500px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                {['Time','Pair','Type','Price','Amount','Wallet'].map(h => (
                  <th key={h} style={{ padding: '10px 12px', textAlign: 'left', color: 'rgba(255,255,255,0.4)', fontSize: '0.75rem', fontWeight: 500 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} style={{ padding: '2rem', textAlign: 'center', color: 'rgba(255,255,255,0.3)' }}>Loading trades...</td></tr>
              ) : trades.length === 0 ? (
                <tr><td colSpan={6} style={{ padding: '2rem', textAlign: 'center', color: 'rgba(255,255,255,0.3)' }}>No recent trades found</td></tr>
              ) : (
                trades.slice(0, 100).map((t, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                    <td style={{ padding: '8px 12px', color: 'rgba(255,255,255,0.5)', fontSize: '0.78rem' }}>{timeAgo(t.time)}</td>
                    <td style={{ padding: '8px 12px', color: '#00f2ff', fontSize: '0.8rem', fontWeight: 600 }}>{t.pair}</td>
                    <td style={{ padding: '8px 12px' }}>
                      <span style={{
                        background: t.type === 'buy' ? 'rgba(0,255,136,0.15)' : t.type === 'sell' ? 'rgba(255,68,68,0.15)' : 'rgba(0,242,255,0.15)',
                        color: t.type === 'buy' ? '#00ff88' : t.type === 'sell' ? '#ff4444' : '#00f2ff',
                        padding: '2px 8px', borderRadius: '4px', fontSize: '0.73rem', fontWeight: 700, textTransform: 'uppercase'
                      }}>
                        {t.type}
                      </span>
                    </td>
                    <td style={{ padding: '8px 12px', color: '#ffffff', fontSize: '0.8rem' }}>${parseFloat(t.price).toFixed(4)}</td>
                    <td style={{ padding: '8px 12px', color: 'rgba(255,255,255,0.7)', fontSize: '0.8rem' }}>{parseFloat(t.amount).toFixed(4)}</td>
                    <td style={{ padding: '8px 12px' }}>
                      {t.txHash ? (
                        <a href={`https://bscscan.com/tx/${t.txHash}`} target="_blank" rel="noopener noreferrer"
                          style={{ color: 'rgba(0,242,255,0.7)', fontSize: '0.75rem', textDecoration: 'none', fontFamily: 'monospace' }}>
                          {t.wallet}
                        </a>
                      ) : (
                        <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.75rem', fontFamily: 'monospace' }}>{t.wallet}</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }`}</style>
    </section>
  );
}
