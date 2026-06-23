import PortfolioDashboard from '@/components/PortfolioDashboard';

export default function PortfolioPage() {
  return (
    <div style={{ minHeight: '100vh', background: '#05050f', padding: '2rem 1rem' }}>
      <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
        <h1 style={{ color: '#ffffff', fontSize: '2rem', fontWeight: 800, marginBottom: '0.5rem' }}>Portfolio</h1>
        <p style={{ color: 'rgba(255,255,255,0.5)', marginBottom: '2rem' }}>Your token balances across all listed tokens on BSC</p>
        <PortfolioDashboard />
      </div>
    </div>
  );
}
