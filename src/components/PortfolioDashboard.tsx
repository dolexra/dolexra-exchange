'use client';
import { useEffect, useState } from 'react';
import { ethers } from 'ethers';
import { useWalletStore, useTokenStore, type Token } from '@/store';
import { ERC20_ABI } from '@/lib/swapEngine';

const WBNB = '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c';

interface PortfolioItem extends Token {
  balance: string;
  valueUsd: string;
  price: string;
}

export default function PortfolioDashboard() {
  const { tokens, fetchTokens } = useTokenStore();
  const { address } = useWalletStore();
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [totalValue, setTotalValue] = useState('0');
  const [loading, setLoading] = useState(false);
  const [bnbBalance, setBnbBalance] = useState('0');

  useEffect(() => { fetchTokens(); }, [fetchTokens]);

  useEffect(() => {
    if (address && tokens.length > 0) loadPortfolio();
  }, [address, tokens]);

  async function loadPortfolio() {
    if (!address) return;
    setLoading(true);
    try {
      const prov = new ethers.JsonRpcProvider(process.env.NEXT_PUBLIC_BSC_RPC || 'https://bsc-dataseed1.binance.org');
      
      // BNB native balance
      const nativeBal = await prov.getBalance(address);
      const bnb = parseFloat(ethers.formatEther(nativeBal));
      setBnbBalance(bnb.toFixed(6));

      // Batch fetch token balances
      const items: PortfolioItem[] = [];
      for (const token of tokens.filter(t => t.isActive)) {
        try {
          let balance = '0';
          if (token.contractAddress.toLowerCase() === WBNB.toLowerCase()) {
            balance = bnb.toFixed(6);
          } else {
            const contract = new ethers.Contract(token.contractAddress, ERC20_ABI, prov);
            const bal = await contract.balanceOf(address) as bigint;
            balance = parseFloat(ethers.formatUnits(bal, token.decimals)).toFixed(6);
          }
          if (parseFloat(balance) > 0) {
            items.push({ ...token, balance, valueUsd: '—', price: '—' });
          }
        } catch {}
      }

      // Fetch prices for tokens with balances
      if (items.length > 0) {
        const addrs = items.map(t => t.contractAddress).join(',');
        try {
          const res = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${addrs}`);
          const data = await res.json();
          const priceMap: Record<string, string> = {};
          for (const pair of (data.pairs || [])) {
            const sym = pair.baseToken?.symbol;
            if (sym && !priceMap[sym]) priceMap[sym] = pair.priceUsd || '0';
          }

          let total = bnb * parseFloat(priceMap['WBNB'] || priceMap['BNB'] || '600');
          const updatedItems = items.map(item => {
            const price = priceMap[item.symbol] || '0';
            const value = parseFloat(item.balance) * parseFloat(price);
            total += value;
            return { ...item, price: parseFloat(price) > 0 ? '$' + parseFloat(price).toFixed(price > '1' ? 2 : 6) : '—', valueUsd: value > 0 ? '$' + value.toFixed(2) : '—' };
          });
          setPortfolio(updatedItems);
          setTotalValue('$' + total.toFixed(2));
        } catch {
          setPortfolio(items);
        }
      } else {
        setPortfolio([]);
      }
    } catch {} finally { setLoading(false); }
  }

  if (!address) {
    return (
      <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(0,242,255,0.1)', borderRadius: '16px', padding: '4rem', textAlign: 'center' }}>
        <div style={{ color: '#00f2ff', fontSize: '2rem', marginBottom: '1rem' }}>👜</div>
        <h3 style={{ color: '#ffffff', marginBottom: '0.5rem' }}>Connect Your Wallet</h3>
        <p style={{ color: 'rgba(255,255,255,0.5)' }}>Connect your wallet to view your token portfolio</p>
      </div>
    );
  }

  return (
    <div>
      {/* Summary */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginBottom: '2rem' }}>
        {[
          { label: 'Total Portfolio Value', value: loading ? '...' : totalValue },
          { label: 'Native BNB', value: `${bnbBalance} BNB` },
          { label: 'Listed Tokens', value: `${portfolio.length} with balance` },
        ].map(s => (
          <div key={s.label} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(0,242,255,0.1)', borderRadius: '12px', padding: '1.25rem', textAlign: 'center' }}>
            <div style={{ color: '#00f2ff', fontSize: '1.3rem', fontWeight: 800 }}>{s.value}</div>
            <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.8rem' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: 'rgba(255,255,255,0.4)' }}>Loading balances...</div>
      ) : portfolio.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: 'rgba(255,255,255,0.4)', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(0,242,255,0.1)', borderRadius: '16px' }}>
          No listed token balances found for this wallet.<br />
          <span style={{ fontSize: '0.85rem' }}>Tokens with zero balance are hidden.</span>
        </div>
      ) : (
        <div style={{ border: '1px solid rgba(0,242,255,0.1)', borderRadius: '12px', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                {['Token', 'Balance', 'Price', 'Value USD', 'Actions'].map(h => (
                  <th key={h} style={{ padding: '12px 16px', textAlign: h === 'Actions' ? 'center' : 'left', color: 'rgba(255,255,255,0.5)', fontSize: '0.78rem', fontWeight: 500 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {portfolio.map(item => (
                <tr key={item.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(0,242,255,0.02)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                  <td style={{ padding: '14px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      {item.logoUrl ? (
                        <img src={item.logoUrl} alt="" style={{ width: '28px', height: '28px', borderRadius: '50%' }} onError={e => { e.currentTarget.style.display = 'none'; }} />
                      ) : (
                        <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'rgba(0,242,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#00f2ff', fontWeight: 700, fontSize: '0.8rem' }}>{item.symbol[0]}</div>
                      )}
                      <div>
                        <div style={{ color: '#ffffff', fontWeight: 600 }}>{item.symbol}</div>
                        <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.75rem' }}>{item.name}</div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '14px 16px', color: '#ffffff', fontWeight: 600 }}>{item.balance}</td>
                  <td style={{ padding: '14px 16px', color: 'rgba(255,255,255,0.7)' }}>{item.price}</td>
                  <td style={{ padding: '14px 16px', color: '#00f2ff', fontWeight: 700 }}>{item.valueUsd}</td>
                  <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                    <a href={`/swap?from=${item.contractAddress}`} style={{ background: '#00f2ff', color: '#05050f', fontSize: '0.75rem', fontWeight: 700, padding: '4px 12px', borderRadius: '6px', textDecoration: 'none' }}>Trade</a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
