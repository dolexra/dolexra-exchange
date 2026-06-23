'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTokenStore, type Token } from '@/store';
import TokenInfoModal from './TokenInfoModal';

interface TokenRow extends Token {
  price?: string;
  change24h?: number;
  volume24h?: string;
  liquidity?: string;
  marketCap?: string;
}

export default function TokenMarketTable() {
  const { tokens, fetchTokens } = useTokenStore();
  const [rows, setRows] = useState<TokenRow[]>([]);
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<'price' | 'change24h' | 'volume24h'>('volume24h');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [infoToken, setInfoToken] = useState<TokenRow | null>(null);
  const PER_PAGE = 10;

  useEffect(() => { fetchTokens(); }, [fetchTokens]);

  useEffect(() => {
    if (tokens.length === 0) return;
    setRows(tokens.filter(t => t.isActive));
    fetchMarketData(tokens.filter(t => t.isActive));
  }, [tokens]);

  async function fetchMarketData(tokenList: Token[]) {
    const chunks = [];
    for (let i = 0; i < tokenList.length; i += 30) chunks.push(tokenList.slice(i, i + 30));
    for (const chunk of chunks) {
      try {
        const addrs = chunk.map(t => t.contractAddress).join(',');
        const res = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${addrs}`);
        const data = await res.json();
        const pairs = data.pairs || [];
        const priceMap: Record<string, { price: string; change: number; vol: string; liq: string }> = {};
        for (const p of pairs) {
          const sym = p.baseToken?.symbol;
          if (sym && !priceMap[sym]) {
            priceMap[sym] = {
              price: parseFloat(p.priceUsd || '0').toFixed(p.priceUsd > 1 ? 4 : 8),
              change: p.priceChange?.h24 || 0,
              vol: formatUsd(p.volume?.h24 || 0),
              liq: formatUsd(p.liquidity?.usd || 0),
            };
          }
        }
        setRows(prev => prev.map(r => priceMap[r.symbol] ? {
          ...r,
          price: priceMap[r.symbol].price,
          change24h: priceMap[r.symbol].change,
          volume24h: priceMap[r.symbol].vol,
          liquidity: priceMap[r.symbol].liq,
        } : r));
      } catch {}
    }
  }

  function formatUsd(n: number) {
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(2) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(2) + 'K';
    return '$' + n.toFixed(2);
  }

  function toggleSort(key: typeof sortKey) {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('desc'); }
  }

  const filtered = rows
    .filter(r => r.name.toLowerCase().includes(search.toLowerCase()) || r.symbol.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      let av = sortKey === 'price' ? parseFloat(a.price || '0') : sortKey === 'change24h' ? (a.change24h || 0) : parseFloat((a.volume24h || '0').replace(/[$BMK]/g, '') || '0');
      let bv = sortKey === 'price' ? parseFloat(b.price || '0') : sortKey === 'change24h' ? (b.change24h || 0) : parseFloat((b.volume24h || '0').replace(/[$BMK]/g, '') || '0');
      return sortDir === 'desc' ? bv - av : av - bv;
    });

  const paginated = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const totalPages = Math.ceil(filtered.length / PER_PAGE);

  const SortBtn = ({ k, label }: { k: typeof sortKey; label: string }) => (
    <button onClick={() => toggleSort(k)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: sortKey === k ? '#00f2ff' : 'rgba(255,255,255,0.5)', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
      {label} {sortKey === k && (sortDir === 'desc' ? '↓' : '↑')}
    </button>
  );

  return (
    <section style={{ marginTop: '3rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <h2 style={{ color: '#ffffff', fontSize: '1.4rem', fontWeight: 700, margin: 0 }}>Token Market</h2>
        <input
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          placeholder="Search tokens..."
          style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '8px', padding: '8px 14px', color: '#ffffff', fontSize: '0.9rem', width: '220px', outline: 'none' }}
        />
      </div>

      <div style={{ overflowX: 'auto', borderRadius: '12px', border: '1px solid rgba(0,242,255,0.1)' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '700px' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
              {['#','Token','Network','Contract'].map(h => (
                <th key={h} style={{ padding: '12px 16px', textAlign: 'left', color: 'rgba(255,255,255,0.5)', fontSize: '0.78rem', fontWeight: 500 }}>{h}</th>
              ))}
              <th style={{ padding: '12px 16px', textAlign: 'right' }}><SortBtn k="price" label="Price" /></th>
              <th style={{ padding: '12px 16px', textAlign: 'right' }}><SortBtn k="change24h" label="24h%" /></th>
              <th style={{ padding: '12px 16px', textAlign: 'right' }}><SortBtn k="volume24h" label="Volume" /></th>
              <th style={{ padding: '12px 16px', textAlign: 'right', color: 'rgba(255,255,255,0.5)', fontSize: '0.78rem' }}>Liquidity</th>
              <th style={{ padding: '12px 16px', textAlign: 'center', color: 'rgba(255,255,255,0.5)', fontSize: '0.78rem' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {paginated.map((token, idx) => {
              const changeColor = (token.change24h || 0) >= 0 ? '#00ff88' : '#ff4444';
              return (
                <tr key={token.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', transition: 'background 0.15s' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(0,242,255,0.03)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                  <td style={{ padding: '14px 16px', color: 'rgba(255,255,255,0.4)', fontSize: '0.85rem' }}>
                    {(page - 1) * PER_PAGE + idx + 1}
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      {token.logoUrl ? (
                        <img src={token.logoUrl} alt={token.symbol} style={{ width: '28px', height: '28px', borderRadius: '50%' }} onError={e => { e.currentTarget.style.display = 'none'; }} />
                      ) : (
                        <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'rgba(0,242,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', color: '#00f2ff', fontWeight: 700 }}>{token.symbol[0]}</div>
                      )}
                      <div>
                        <div style={{ color: '#ffffff', fontWeight: 600, fontSize: '0.9rem' }}>{token.name}</div>
                        <div style={{ color: '#00f2ff', fontSize: '0.75rem' }}>{token.symbol}</div>
                      </div>
                      {token.isVerified && <span title="Verified" style={{ color: '#00f2ff', fontSize: '0.7rem' }}>✓</span>}
                    </div>
                  </td>
                  <td style={{ padding: '14px 16px', color: 'rgba(255,255,255,0.6)', fontSize: '0.82rem' }}>{token.network}</td>
                  <td style={{ padding: '14px 16px' }}>
                    <a href={`https://bscscan.com/address/${token.contractAddress}`} target="_blank" rel="noopener noreferrer"
                      style={{ color: 'rgba(0,242,255,0.7)', fontSize: '0.78rem', textDecoration: 'none', fontFamily: 'monospace' }}>
                      {token.contractAddress.slice(0, 8)}...{token.contractAddress.slice(-6)}
                    </a>
                  </td>
                  <td style={{ padding: '14px 16px', textAlign: 'right', color: '#ffffff', fontWeight: 600, fontSize: '0.9rem' }}>
                    {token.price ? `$${token.price}` : '—'}
                  </td>
                  <td style={{ padding: '14px 16px', textAlign: 'right', color: changeColor, fontWeight: 600, fontSize: '0.85rem' }}>
                    {token.change24h !== undefined ? `${token.change24h >= 0 ? '+' : ''}${token.change24h.toFixed(2)}%` : '—'}
                  </td>
                  <td style={{ padding: '14px 16px', textAlign: 'right', color: 'rgba(255,255,255,0.7)', fontSize: '0.85rem' }}>{token.volume24h || '—'}</td>
                  <td style={{ padding: '14px 16px', textAlign: 'right', color: 'rgba(255,255,255,0.7)', fontSize: '0.85rem' }}>{token.liquidity || '—'}</td>
                  <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                    <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                      <Link href={`/swap?from=${token.contractAddress}`} style={{ background: '#00f2ff', color: '#05050f', fontSize: '0.72rem', fontWeight: 700, padding: '4px 10px', borderRadius: '6px', textDecoration: 'none' }}>Trade</Link>
                      <button onClick={() => setInfoToken(token)}
                        style={{ border: '1px solid rgba(0,242,255,0.3)', color: '#00f2ff', fontSize: '0.72rem', padding: '4px 10px', borderRadius: '6px', background: 'none', cursor: 'pointer' }}>Info</button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginTop: '1.5rem' }}>
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="btn-outline" style={{ padding: '6px 14px', fontSize: '0.85rem' }}>←</button>
          {Array.from({ length: totalPages }, (_, i) => (
            <button key={i + 1} onClick={() => setPage(i + 1)}
              style={{ padding: '6px 12px', fontSize: '0.85rem', borderRadius: '6px', border: '1px solid', cursor: 'pointer', background: page === i + 1 ? '#00f2ff' : 'transparent', color: page === i + 1 ? '#05050f' : '#00f2ff', borderColor: 'rgba(0,242,255,0.4)' }}>
              {i + 1}
            </button>
          ))}
          <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="btn-outline" style={{ padding: '6px 14px', fontSize: '0.85rem' }}>→</button>
        </div>
      )}

      {infoToken && (
        <TokenInfoModal token={infoToken} onClose={() => setInfoToken(null)} />
      )}
    </section>
  );
}
