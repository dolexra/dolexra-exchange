import LiquidityInterface from '@/components/liquidity/LiquidityInterface';

export default function LiquidityPage() {
  return (
    <div style={{ minHeight: '100vh', background: '#05050f', padding: '2rem 1rem' }}>
      <div style={{ maxWidth: '900px', margin: '0 auto' }}>
        <h1 style={{ color: '#ffffff', fontSize: '2rem', fontWeight: 800, marginBottom: '0.5rem' }}>Liquidity</h1>
        <p style={{ color: 'rgba(255,255,255,0.5)', marginBottom: '2rem' }}>Provide liquidity and earn fees. Pool auto-discovered from Admin Token Registry.</p>
        <LiquidityInterface />
      </div>
    </div>
  );
}
