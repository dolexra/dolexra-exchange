'use client';
import { useState, useEffect, useRef } from 'react';
import type { Token } from '@/store';
import { fetchTokenMetadata, isValidAddress } from '@/lib/tokenFetcher';

export default function TokenSelector({ tokens, onSelect, onClose }: {
  tokens: Token[];
  onSelect: (token: Token) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  const [resolving, setResolving] = useState(false);
  const [resolveError, setResolveError] = useState('');
  const [resolvedToken, setResolvedToken] = useState<Token | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const trimmedSearch = search.trim();
  const looksLikeAddress = isValidAddress(trimmedSearch);

  const filtered = tokens.filter(t => t.isActive && (
    t.name.toLowerCase().includes(search.toLowerCase()) ||
    t.symbol.toLowerCase().includes(search.toLowerCase()) ||
    t.contractAddress.toLowerCase().includes(search.toLowerCase())
  ));

  // Already in the curated list? No need to resolve on-chain.
  const matchInList = looksLikeAddress
    ? tokens.find(t => t.contractAddress.toLowerCase() === trimmedSearch.toLowerCase())
    : null;

  // When the input looks like a full contract address and isn't already
  // in the list, debounce-fetch its metadata directly from the chain.
  useEffect(() => {
    setResolvedToken(null);
    setResolveError('');

    if (!looksLikeAddress || matchInList) return;

    if (debounceRef.current) clearTimeout(debounceRef.current);
    setResolving(true);

    debounceRef.current = setTimeout(async () => {
      const result = await fetchTokenMetadata(trimmedSearch);
      setResolving(false);
      if (result.ok && result.token) {
        setResolvedToken(result.token);
      } else {
        setResolveError(result.error || 'Could not resolve this token');
      }
    }, 500);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [trimmedSearch, looksLikeAddress, matchInList]);

  function TokenRow({ token }: { token: Token }) {
    return (
      <button onClick={() => onSelect(token)}
        style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 1.25rem', background: 'none', border: 'none', cursor: 'pointer', borderBottom: '1px solid rgba(255,255,255,0.03)', textAlign: 'left' }}
        onMouseEnter={e => { e.currentTarget.style.background = 'rgba(0,242,255,0.05)'; }}
        onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}>
        {token.logoUrl ? (
          <img src={token.logoUrl} alt="" style={{ width: '32px', height: '32px', borderRadius: '50%' }} onError={e => { e.currentTarget.style.display = 'none'; }} />
        ) : (
          <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'rgba(0,242,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#00f2ff', fontWeight: 700 }}>{token.symbol[0]}</div>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ color: '#ffffff', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
            {token.symbol}
            {token.isCustom && (
              <span style={{ background: 'rgba(255,136,0,0.15)', color: '#ff8800', fontSize: '0.6rem', padding: '1px 6px', borderRadius: '4px', fontWeight: 700 }}>
                IMPORTED
              </span>
            )}
          </div>
          <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.78rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {token.name}
          </div>
          {token.isCustom && (
            <div style={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.68rem', fontFamily: 'monospace', marginTop: '2px' }}>
              {token.contractAddress.slice(0, 10)}...{token.contractAddress.slice(-8)}
            </div>
          )}
        </div>
        {token.isVerified && <span style={{ color: '#00f2ff', fontSize: '0.75rem' }}>✓</span>}
      </button>
    );
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200, padding: '1rem' }}
      onClick={onClose}>
      <div style={{ background: '#0d0d1a', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '16px', width: '100%', maxWidth: '400px', maxHeight: '80vh', display: 'flex', flexDirection: 'column' }}
        onClick={e => e.stopPropagation()}>
        <div style={{ padding: '1.25rem', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
            <h3 style={{ color: '#ffffff', margin: 0, fontWeight: 700 }}>Select Token</h3>
            <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', fontSize: '1.4rem', cursor: 'pointer', lineHeight: 1 }}>×</button>
          </div>
          <input
            autoFocus value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search name, symbol, or paste contract address..."
            style={{ width: '100%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '10px', padding: '10px 14px', color: '#ffffff', fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box', fontFamily: looksLikeAddress ? 'monospace' : 'inherit' }}
          />
        </div>

        <div style={{ overflowY: 'auto', flex: 1 }}>
          {/* On-chain resolution state for pasted addresses */}
          {looksLikeAddress && !matchInList && (
            <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
              {resolving && (
                <div style={{ color: '#00f2ff', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>🔍</span> Looking up token on-chain...
                </div>
              )}
              {!resolving && resolveError && (
                <div style={{ color: '#ff4444', fontSize: '0.85rem' }}>
                  {resolveError}
                </div>
              )}
              {!resolving && resolvedToken && (
                <div>
                  <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.75rem', marginBottom: '6px' }}>
                    Found on-chain — not in the curated list:
                  </div>
                  <TokenRow token={resolvedToken} />
                  <div style={{ color: '#ff8800', fontSize: '0.72rem', marginTop: '6px', padding: '0 0.25rem', lineHeight: 1.4 }}>
                    ⚠️ This token is unverified. Anyone can create a token with any name or symbol — always confirm the contract address independently before trading.
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Curated list results */}
          {filtered.length === 0 && !(looksLikeAddress && (resolving || resolvedToken || resolveError)) ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'rgba(255,255,255,0.4)' }}>
              No tokens found.<br />
              <span style={{ fontSize: '0.78rem' }}>Paste a full contract address to import any token.</span>
            </div>
          ) : (
            filtered.map(token => <TokenRow key={token.id} token={token} />)
          )}
        </div>
      </div>
    </div>
  );
}
