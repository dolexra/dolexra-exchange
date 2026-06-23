'use client';
import { useEffect, useState, useRef } from 'react';
import { useTokenStore, type Token } from '@/store';

interface TokenPrice {
  symbol: string;
  price: string;
  change24h: string;
  logoUrl?: string;
}

export default function TokenTicker() {
  const { tokens, fetchTokens } = useTokenStore();
  const [prices, setPrices] = useState<Record<string, TokenPrice>>({});

  useEffect(() => { fetchTokens(); }, [fetchTokens]);

  useEffect(() => {
    if (tokens.length === 0) return;
    fetchPrices(tokens);
    const interval = setInterval(() => fetchPrices(tokens), 30000);
    return () => clearInterval(interval);
  }, [tokens]);

  async function fetchPrices(tokenList: Token[]) {
    const addresses = tokenList.map(t => t.contractAddress).join(',');
    try {
      const res = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${addresses}`);
      const data = await res.json();
      const pairs = data.pairs || [];
      const newPrices: Record<string, TokenPrice> = {};
      for (const pair of pairs) {
        const sym = pair.baseToken?.symbol;
        if (sym && !newPrices[sym]) {
          newPrices[sym] = {
            symbol: sym,
            price: parseFloat(pair.priceUsd || '0').toFixed(pair.priceUsd > 1 ? 2 : 6),
            change24h: pair.priceChange?.h24?.toFixed(2) || '0',
            logoUrl: tokenList.find(t => t.symbol === sym)?.logoUrl,
          };
        }
      }
      setPrices(newPrices);
    } catch {}
  }

  const displayTokens = tokens.filter(t => t.isActive);
  if (displayTokens.length === 0) return null;

  return (
    <div style={{ background: 'rgba(0,242,255,0.03)', borderBottom: '1px solid rgba(0,242,255,0.1)', overflow: 'hidden', padding: '8px 0', width: '100%', maxWidth: '100vw', position: 'relative' }}>
      <div className="ticker-inner" style={{ display: 'flex', gap: '3rem', whiteSpace: 'nowrap', width: 'max-content' }}>
        {[...displayTokens, ...displayTokens].map((token, i) => {
          const price = prices[token.symbol];
          const change = parseFloat(price?.change24h || '0');
          const changeColor = change >= 0 ? '#00ff88' : '#ff4444';
          return (
            <div key={`${token.id}-${i}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              {token.logoUrl && (
                <img src={token.logoUrl} alt={token.symbol} style={{ width: '18px', height: '18px', borderRadius: '50%' }}
                  onError={e => { e.currentTarget.style.display = 'none'; }} />
              )}
              <span style={{ color: '#00f2ff', fontWeight: 600, fontSize: '0.85rem' }}>{token.symbol}</span>
              {price ? (
                <>
                  <span style={{ color: '#ffffff', fontSize: '0.85rem' }}>${price.price}</span>
                  <span style={{ color: changeColor, fontSize: '0.8rem' }}>
                    {change >= 0 ? '+' : ''}{price.change24h}%
                  </span>
                </>
              ) : (
                <span style={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.8rem' }}>Loading...</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
