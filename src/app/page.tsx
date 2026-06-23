import TokenTicker from '@/components/home/TokenTicker';
import TokenMarketTable from '@/components/home/TokenMarketTable';
import LiveTradeFeed from '@/components/home/LiveTradeFeed';
import StakingPoolsPreview from '@/components/home/StakingPoolsPreview';
import HeroSection from '@/components/home/HeroSection';

export default function HomePage() {
  return (
    <div style={{ background: '#05050f', minHeight: '100vh' }}>
      <TokenTicker />
      <HeroSection />
      <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '0 1rem 4rem' }}>
        <TokenMarketTable />
        <div className="responsive-grid-2" style={{ marginTop: '3rem' }}>
          <LiveTradeFeed />
          <StakingPoolsPreview />
        </div>
      </div>
    </div>
  );
}
