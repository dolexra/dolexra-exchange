'use client';
import { useEffect, useState } from 'react';
import { ethers } from 'ethers';
import { useWalletStore, useStakingStore, type StakingPool } from '@/store';
import { ERC20_ABI } from '@/lib/swapEngine';

const STAKING_CONTRACT = process.env.NEXT_PUBLIC_STAKING_CONTRACT || '0x6B17b9D38E4D1A209BD2B7B97f79E2ed6EA8c710';

const STAKING_ABI = [
  'function deposit(uint256 _pid, uint256 _amount) external',
  'function withdraw(uint256 _pid, uint256 _amount) external',
  'function emergencyWithdraw(uint256 _pid) external',
  'function pendingReward(uint256 _pid, address _user) external view returns (uint256)',
  'function userInfo(uint256 _pid, address _user) external view returns (uint256 amount, uint256 rewardDebt)',
  'function poolInfo(uint256 _pid) external view returns (address lpToken, uint256 allocPoint, uint256 lastRewardBlock, uint256 accTokenPerShare)',
  'function poolLength() external view returns (uint256)',
];

export default function StakingDashboard() {
  const { pools, fetchPools } = useStakingStore();
  const { address, provider } = useWalletStore();
  const [selectedPool, setSelectedPool] = useState<StakingPool | null>(null);
  const [stakeAmount, setStakeAmount] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [stakeBalance, setStakeBalance] = useState('0');
  const [stakedAmount, setStakedAmount] = useState('0');
  const [pendingReward, setPendingReward] = useState('0');
  const [txStatus, setTxStatus] = useState<'idle' | 'approving' | 'staking' | 'withdrawing' | 'claiming' | 'success' | 'error'>('idle');
  const [txHash, setTxHash] = useState('');
  const [txError, setTxError] = useState('');
  const [filter, setFilter] = useState<'all' | 'flexible' | 'locked'>('all');

  useEffect(() => { fetchPools(); }, [fetchPools]);

  useEffect(() => {
    if (!selectedPool || !address) return;
    loadUserData(selectedPool);
  }, [selectedPool, address]);

  async function loadUserData(pool: StakingPool) {
    if (!address) return;
    try {
      const prov = new ethers.JsonRpcProvider(process.env.NEXT_PUBLIC_BSC_RPC || 'https://bsc-dataseed1.binance.org');
      // Get stake token balance
      const stakeToken = new ethers.Contract(pool.stakeTokenAddr, ERC20_ABI, prov);
      const bal = await stakeToken.balanceOf(address) as bigint;
      setStakeBalance(parseFloat(ethers.formatUnits(bal, 18)).toFixed(6));

      // Get staked amount from contract (pool index 0 by default - adapt for multi-pool)
      try {
        const staking = new ethers.Contract(STAKING_CONTRACT, STAKING_ABI, prov);
        const userInfo = await staking.userInfo(0, address) as [bigint, bigint];
        setStakedAmount(parseFloat(ethers.formatUnits(userInfo[0], 18)).toFixed(6));
        const pending = await staking.pendingReward(0, address) as bigint;
        setPendingReward(parseFloat(ethers.formatUnits(pending, 18)).toFixed(6));
      } catch {
        setStakedAmount('0');
        setPendingReward('0');
      }
    } catch {}
  }

  async function handleStake() {
    if (!selectedPool || !address || !provider || !stakeAmount) return;
    setTxError('');
    try {
      const ethersProvider = new ethers.BrowserProvider(provider as unknown as ethers.Eip1193Provider);
      const signer = await ethersProvider.getSigner();
      const amountWei = ethers.parseUnits(stakeAmount, 18);

      setTxStatus('approving');
      const stakeToken = new ethers.Contract(selectedPool.stakeTokenAddr, ERC20_ABI, signer);
      const allowance = await stakeToken.allowance(address, STAKING_CONTRACT) as bigint;
      if (allowance < amountWei) {
        const approveTx = await stakeToken.approve(STAKING_CONTRACT, ethers.MaxUint256);
        await approveTx.wait();
      }

      setTxStatus('staking');
      const staking = new ethers.Contract(STAKING_CONTRACT, STAKING_ABI, signer);
      const tx = await staking.deposit(0, amountWei);
      setTxHash(tx.hash);
      await tx.wait();
      setTxStatus('success');
      setStakeAmount('');
      loadUserData(selectedPool);
    } catch (e: unknown) {
      setTxStatus('error');
      setTxError(e instanceof Error ? (e.message.includes('rejected') ? 'Rejected by user' : e.message.slice(0, 100)) : 'Transaction failed');
    }
  }

  async function handleWithdraw() {
    if (!selectedPool || !address || !provider || !withdrawAmount) return;
    setTxError('');
    try {
      const ethersProvider = new ethers.BrowserProvider(provider as unknown as ethers.Eip1193Provider);
      const signer = await ethersProvider.getSigner();
      setTxStatus('withdrawing');
      const staking = new ethers.Contract(STAKING_CONTRACT, STAKING_ABI, signer);
      const tx = await staking.withdraw(0, ethers.parseUnits(withdrawAmount, 18));
      setTxHash(tx.hash);
      await tx.wait();
      setTxStatus('success');
      setWithdrawAmount('');
      loadUserData(selectedPool);
    } catch (e: unknown) {
      setTxStatus('error');
      setTxError(e instanceof Error ? (e.message.includes('rejected') ? 'Rejected by user' : e.message.slice(0, 100)) : 'Transaction failed');
    }
  }

  async function handleClaim() {
    if (!selectedPool || !address || !provider) return;
    setTxError('');
    try {
      const ethersProvider = new ethers.BrowserProvider(provider as unknown as ethers.Eip1193Provider);
      const signer = await ethersProvider.getSigner();
      setTxStatus('claiming');
      const staking = new ethers.Contract(STAKING_CONTRACT, STAKING_ABI, signer);
      const tx = await staking.deposit(0, 0); // Deposit 0 to claim rewards
      setTxHash(tx.hash);
      await tx.wait();
      setTxStatus('success');
      loadUserData(selectedPool);
    } catch (e: unknown) {
      setTxStatus('error');
      setTxError(e instanceof Error ? e.message.slice(0, 100) : 'Transaction failed');
    }
  }

  async function handleEmergencyWithdraw() {
    if (!selectedPool || !address || !provider) return;
    if (!confirm('Emergency withdraw forfeits pending rewards. Continue?')) return;
    try {
      const ethersProvider = new ethers.BrowserProvider(provider as unknown as ethers.Eip1193Provider);
      const signer = await ethersProvider.getSigner();
      const staking = new ethers.Contract(STAKING_CONTRACT, STAKING_ABI, signer);
      const tx = await staking.emergencyWithdraw(0);
      await tx.wait();
      setTxStatus('success');
      loadUserData(selectedPool);
    } catch {}
  }

  const filtered = pools.filter(p => filter === 'all' || p.poolType === filter);

  function timeRemaining(pool: StakingPool): string {
    if (!pool.endDate) return 'No expiry';
    const end = new Date(pool.endDate).getTime();
    const now = Date.now();
    if (end < now) return 'Ended';
    const days = Math.floor((end - now) / 86400000);
    return `${days}d remaining`;
  }

  return (
    <div>
      {/* Filter tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem' }}>
        {(['all', 'flexible', 'locked'] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)}
            style={{ padding: '8px 20px', borderRadius: '8px', border: '1px solid', cursor: 'pointer', fontWeight: 600, fontSize: '0.85rem', textTransform: 'capitalize', background: filter === f ? '#00f2ff' : 'transparent', color: filter === f ? '#05050f' : '#00f2ff', borderColor: 'rgba(0,242,255,0.4)' }}>
            {f}
          </button>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: selectedPool ? '1fr 1fr' : '1fr 1fr 1fr', gap: '1.25rem' }} className="responsive-grid">
        {filtered.length === 0 ? (
          <div style={{ gridColumn: '1/-1', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(0,242,255,0.1)', borderRadius: '16px', padding: '3rem', textAlign: 'center', color: 'rgba(255,255,255,0.4)' }}>
            No staking pools available
          </div>
        ) : filtered.map(pool => (
          <div key={pool.id}
            style={{ background: pool.id === selectedPool?.id ? 'rgba(0,242,255,0.06)' : 'rgba(255,255,255,0.02)', border: `1px solid ${pool.id === selectedPool?.id ? 'rgba(0,242,255,0.4)' : 'rgba(0,242,255,0.1)'}`, borderRadius: '16px', padding: '1.25rem', cursor: 'pointer', transition: 'all 0.2s' }}
            onClick={() => { setSelectedPool(pool); setTxStatus('idle'); setTxError(''); }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '1rem' }}>
              {pool.stakeTokenLogo && <img src={pool.stakeTokenLogo} alt="" style={{ width: '36px', height: '36px', borderRadius: '50%' }} onError={e => { e.currentTarget.style.display = 'none'; }} />}
              <div>
                <div style={{ color: '#ffffff', fontWeight: 700, fontSize: '0.95rem' }}>{pool.name}</div>
                <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.75rem' }}>Earn {pool.rewardTokenSymbol}</div>
              </div>
              {pool.isFeatured && <span style={{ marginLeft: 'auto', background: 'rgba(0,242,255,0.15)', color: '#00f2ff', fontSize: '0.65rem', padding: '2px 8px', borderRadius: '4px' }}>Featured</span>}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
              <div>
                <div style={{ color: '#00ff88', fontSize: '1.4rem', fontWeight: 800 }}>{pool.apr}%</div>
                <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.72rem' }}>APR</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ color: '#ffffff', fontSize: '0.9rem', fontWeight: 600 }}>{pool.poolType === 'locked' ? `${pool.lockDuration}d lock` : 'Flexible'}</div>
                <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.72rem' }}>{timeRemaining(pool)}</div>
              </div>
            </div>

            <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.5)', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '0.75rem' }}>
              Stake {pool.stakeTokenSymbol} → Earn {pool.rewardTokenSymbol}
            </div>
          </div>
        ))}
      </div>

      {/* Stake/Withdraw panel */}
      {selectedPool && (
        <div style={{ marginTop: '2rem', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '16px', padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h3 style={{ color: '#ffffff', margin: 0, fontWeight: 700 }}>{selectedPool.name}</h3>
            <button onClick={() => setSelectedPool(null)} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', fontSize: '1.2rem' }}>×</button>
          </div>

          {!address ? (
            <p style={{ color: 'rgba(255,255,255,0.5)', textAlign: 'center' }}>Connect wallet to stake</p>
          ) : (
            <>
              {/* Stats */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
                {[
                  { label: 'Your Balance', value: `${stakeBalance} ${selectedPool.stakeTokenSymbol}` },
                  { label: 'Staked', value: `${stakedAmount} ${selectedPool.stakeTokenSymbol}` },
                  { label: 'Pending Rewards', value: `${pendingReward} ${selectedPool.rewardTokenSymbol}` },
                ].map(s => (
                  <div key={s.label} style={{ background: 'rgba(0,242,255,0.04)', borderRadius: '10px', padding: '0.75rem', textAlign: 'center' }}>
                    <div style={{ color: '#00f2ff', fontWeight: 700 }}>{s.value}</div>
                    <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.72rem' }}>{s.label}</div>
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem', display: 'block', marginBottom: '6px' }}>Stake Amount</label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input type="number" value={stakeAmount} onChange={e => setStakeAmount(e.target.value)} placeholder="0.0"
                      style={{ flex: 1, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '8px', padding: '8px 12px', color: '#ffffff', outline: 'none', fontSize: '0.9rem' }} />
                    <button onClick={() => setStakeAmount(stakeBalance)} style={{ background: 'rgba(0,242,255,0.1)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '8px', padding: '8px 12px', color: '#00f2ff', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 700 }}>MAX</button>
                  </div>
                  <button onClick={handleStake} disabled={!stakeAmount || txStatus !== 'idle'} className="btn-primary" style={{ width: '100%', marginTop: '8px', padding: '10px', border: 'none', cursor: !stakeAmount ? 'not-allowed' : 'pointer' }}>
                    {txStatus === 'approving' ? 'Approving...' : txStatus === 'staking' ? 'Staking...' : 'Stake'}
                  </button>
                </div>
                <div>
                  <label style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem', display: 'block', marginBottom: '6px' }}>Withdraw Amount</label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input type="number" value={withdrawAmount} onChange={e => setWithdrawAmount(e.target.value)} placeholder="0.0"
                      style={{ flex: 1, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '8px', padding: '8px 12px', color: '#ffffff', outline: 'none', fontSize: '0.9rem' }} />
                    <button onClick={() => setWithdrawAmount(stakedAmount)} style={{ background: 'rgba(0,242,255,0.1)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '8px', padding: '8px 12px', color: '#00f2ff', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 700 }}>MAX</button>
                  </div>
                  <button onClick={handleWithdraw} disabled={!withdrawAmount || txStatus !== 'idle'} className="btn-outline" style={{ width: '100%', marginTop: '8px', padding: '10px', cursor: !withdrawAmount ? 'not-allowed' : 'pointer' }}>
                    {txStatus === 'withdrawing' ? 'Withdrawing...' : 'Withdraw'}
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
                <button onClick={handleClaim} disabled={parseFloat(pendingReward) === 0 || txStatus !== 'idle'} style={{ flex: 1, padding: '10px', borderRadius: '8px', border: '1px solid rgba(0,255,136,0.3)', background: 'rgba(0,255,136,0.08)', color: '#00ff88', cursor: 'pointer', fontWeight: 600 }}>
                  {txStatus === 'claiming' ? 'Claiming...' : `Claim ${pendingReward} ${selectedPool.rewardTokenSymbol}`}
                </button>
                <button onClick={handleEmergencyWithdraw} style={{ padding: '10px 16px', borderRadius: '8px', border: '1px solid rgba(255,68,68,0.3)', background: 'rgba(255,68,68,0.08)', color: '#ff4444', cursor: 'pointer', fontSize: '0.8rem' }}>
                  Emergency Exit
                </button>
              </div>
            </>
          )}

          {txStatus === 'success' && (
            <div style={{ marginTop: '1rem', padding: '0.75rem', background: 'rgba(0,255,136,0.08)', border: '1px solid rgba(0,255,136,0.2)', borderRadius: '10px', textAlign: 'center' }}>
              <div style={{ color: '#00ff88', fontWeight: 700 }}>✓ Transaction successful!</div>
              {txHash && <a href={`https://bscscan.com/tx/${txHash}`} target="_blank" rel="noopener noreferrer" style={{ color: '#00f2ff', fontSize: '0.8rem' }}>View on BSCScan →</a>}
            </div>
          )}
          {txStatus === 'error' && txError && (
            <div style={{ marginTop: '1rem', padding: '0.75rem', background: 'rgba(255,68,68,0.08)', border: '1px solid rgba(255,68,68,0.2)', borderRadius: '10px', color: '#ff4444', fontSize: '0.85rem' }}>
              {txError}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
