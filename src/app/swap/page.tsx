import { Suspense } from 'react';
import SwapInterface from '@/components/swap/SwapInterface';
import TokenMarketTable from '@/components/home/TokenMarketTable';

export default function SwapPage() {
  return (
    <div style={{ minHeight: '100vh', background: '#05050f', padding: '2rem 1rem' }}>
      <div className="swap-page-container" style={{ maxWidth: '480px', margin: '0 auto' }}>
        <h1 style={{ color: '#ffffff', fontSize: '1.8rem', fontWeight: 800, marginBottom: '0.5rem', textAlign: 'center' }}>Swap</h1>
        <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.9rem', textAlign: 'center', marginBottom: '2rem' }}>
          Trade tokens at best rates via PancakeSwap V2 &amp; V3
        </p>
        <Suspense fallback={<div style={{ color: 'rgba(255,255,255,0.4)', textAlign: 'center', padding: '2rem' }}>Loading...</div>}>
          <SwapInterface />
        </Suspense>
      </div>

      {/* Listed Tokens — shows every tradeable token, same data source as the
          Home page market table. Intentionally NOT filtered by
          isLiquidityEnabled; that flag only gates the Liquidity page. */}
      <div className="swap-listed-tokens" style={{ maxWidth: '1100px', margin: '3rem auto 0' }}>
        <TokenMarketTable />
      </div>
    </div>
  );
}
