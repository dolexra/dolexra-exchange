'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { useStakingStore } from '@/store';

export default function StakingPoolsPreview() {
  const { pools, fetchPools } = useStakingStore();

  useEffect(() => { fetchPools(); }, [fetchPools]);

  const featured = pools.filter(p => p.isFeatured).slice(0, 3);
  const display = featured.length > 0 ? featured : pools.slice(0, 3);

  return (
    <section>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h2 style={{ color: '#ffffff', fontSize: '1.2rem', fontWeight: 700, margin: 0 }}>Top Staking Pools</h2>
        <Link href="/staking" style={{ color: '#00f2ff', fontSize: '0.85rem', textDecoration: 'none' }}>View All →</Link>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        {display.length === 0 ? (
          <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(0,242,255,0.1)', borderRadius: '12px', padding: '2rem', textAlign: 'center', color: 'rgba(255,255,255,0.4)' }}>
            No active staking pools yet
          </div>
        ) : display.map(pool => (
          <div key={pool.id} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(0,242,255,0.1)', borderRadius: '12px', padding: '1rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1 }}>
              {pool.stakeTokenLogo && <img src={pool.stakeTokenLogo} alt="" style={{ width: '32px', height: '32px', borderRadius: '50%' }} onError={e => { e.currentTarget.style.display = 'none'; }} />}
              <div>
                <div style={{ color: '#ffffff', fontWeight: 600, fontSize: '0.9rem' }}>{pool.name}</div>
                <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.75rem' }}>
                  Stake {pool.stakeTokenSymbol} → Earn {pool.rewardTokenSymbol}
                </div>
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ color: '#00ff88', fontWeight: 700, fontSize: '1.1rem' }}>{pool.apr}%</div>
              <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.72rem' }}>APR</div>
            </div>
            <Link href="/staking" style={{ background: '#00f2ff', color: '#05050f', fontSize: '0.8rem', fontWeight: 700, padding: '6px 14px', borderRadius: '8px', textDecoration: 'none', whiteSpace: 'nowrap' }}>
              Stake
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
