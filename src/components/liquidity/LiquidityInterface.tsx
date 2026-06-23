'use client';
import { useEffect, useState, useRef } from 'react';
import { ethers } from 'ethers';
import { useWalletStore, useTokenStore, type Token } from '@/store';
import { discoverBestPool, getV2LPBalance, V2_ROUTER, V2_ROUTER_ABI, V2_PAIR_ABI, WBNB, type PoolInfo } from '@/lib/liquidityEngine';
import { ERC20_ABI } from '@/lib/swapEngine';
import TokenSelector from '../swap/TokenSelector';

export default function LiquidityInterface() {
  const { tokens, fetchTokens } = useTokenStore();
  const { address, provider } = useWalletStore();

  const liquidityTokens = tokens.filter(t => t.isLiquidityEnabled);

  const [tokenA, setTokenA] = useState<Token | null>(null);
  const [tokenB, setTokenB] = useState<Token | null>(null);
  const [amountA, setAmountA] = useState('');
  const [amountB, setAmountB] = useState('');
  const [pool, setPool] = useState<PoolInfo | null>(null);
  const [discovering, setDiscovering] = useState(false);
  const [balA, setBalA] = useState('0');
  const [balB, setBalB] = useState('0');
  const [lpInfo, setLpInfo] = useState<{ lpBalance: string; share: number; tokenAAmount: string; tokenBAmount: string } | null>(null);
  const [txStatus, setTxStatus] = useState<'idle' | 'approving' | 'adding' | 'removing' | 'success' | 'error'>('idle');
  const [txHash, setTxHash] = useState('');
  const [txError, setTxError] = useState('');
  const [activeTab, setActiveTab] = useState<'add' | 'remove'>('add');
  const [selectingToken, setSelectingToken] = useState<'A' | 'B' | null>(null);
  const [removeAmount, setRemoveAmount] = useState('');

  // Track which field the user is actively typing in so auto-calc
  // doesn't fight with the user's own input and cause an infinite loop.
  // 'A' = user is typing in Token A → calculate B from A
  // 'B' = user is typing in Token B → calculate A from B
  const lastEditedField = useRef<'A' | 'B'>('A');

  useEffect(() => { fetchTokens(); }, [fetchTokens]);

  useEffect(() => {
    if (liquidityTokens.length >= 2 && !tokenA) {
      setTokenA(liquidityTokens.find(t => t.symbol === 'WBNB') || liquidityTokens[0]);
      setTokenB(liquidityTokens.find(t => t.symbol === 'USDT') || liquidityTokens[1]);
    }
  }, [liquidityTokens]);

  // Discover pool when tokens change
  useEffect(() => {
    if (!tokenA || !tokenB) return;
    setPool(null);
    setDiscovering(true);
    discoverBestPool(tokenA.contractAddress, tokenB.contractAddress)
      .then(p => { setPool(p); setDiscovering(false); })
      .catch(() => setDiscovering(false));
    // Reset amounts when switching pairs
    setAmountA('');
    setAmountB('');
  }, [tokenA?.contractAddress, tokenB?.contractAddress]);

  // ─── Auto-calculation: proportional amount from pool reserves ─────────────
  // When the user types in Token A's field, we read pool.reserveA / pool.reserveB
  // and fill Token B proportionally (the same ratio PancakeSwap uses).
  // When the user edits Token B instead, we fill Token A.
  // The `lastEditedField` ref prevents circular updates.
  useEffect(() => {
    if (!pool || pool.type !== 'V2' || !pool.reserveA || !pool.reserveB) return;
    if (lastEditedField.current !== 'A') return;

    const val = parseFloat(amountA);
    if (!amountA || isNaN(val) || val <= 0) {
      setAmountB('');
      return;
    }

    // reserveA and reserveB are raw wei strings (bigint toString).
    // Both reserves are raw on-chain values — they use the token's native
    // decimals (e.g., USDT is 18 on BSC's Binance-Peg, but always confirm
    // this matches the actual token decimals stored in the registry).
    // We format using each token's declared decimals so the ratio is correct
    // even for pairs that mix 6-decimal and 18-decimal tokens.
    try {
      const rA = parseFloat(ethers.formatUnits(pool.reserveA, tokenA?.decimals ?? 18));
      const rB = parseFloat(ethers.formatUnits(pool.reserveB, tokenB?.decimals ?? 18));
      if (rA === 0) return;
      const calculated = (val * rB / rA).toFixed(tokenB?.decimals ?? 6);
      setAmountB(calculated);
    } catch { /* ignore formatUnits errors for very small/large values */ }
  }, [amountA, pool, tokenA, tokenB]);

  useEffect(() => {
    if (!pool || pool.type !== 'V2' || !pool.reserveA || !pool.reserveB) return;
    if (lastEditedField.current !== 'B') return;

    const val = parseFloat(amountB);
    if (!amountB || isNaN(val) || val <= 0) {
      setAmountA('');
      return;
    }

    try {
      const rA = parseFloat(ethers.formatUnits(pool.reserveA, tokenA?.decimals ?? 18));
      const rB = parseFloat(ethers.formatUnits(pool.reserveB, tokenB?.decimals ?? 18));
      if (rB === 0) return;
      const calculated = (val * rA / rB).toFixed(tokenA?.decimals ?? 6);
      setAmountA(calculated);
    } catch {}
  }, [amountB, pool, tokenA, tokenB]);

  // Fetch LP balance
  useEffect(() => {
    if (!address || !pool || pool.type !== 'V2') return;
    getV2LPBalance(pool.address, address).then(setLpInfo);
  }, [address, pool]);

  // Fetch token balances
  useEffect(() => {
    if (!address) return;
    if (tokenA) fetchBal(tokenA, setBalA);
    if (tokenB) fetchBal(tokenB, setBalB);
  }, [address, tokenA, tokenB]);

  // ─── Wallet event listeners ───────────────────────────────────────────────
  // MetaMask fires accountsChanged / chainChanged without re-connecting,
  // which leaves the stored provider stale. We listen and force a UI reset
  // so the user doesn't have to manually disconnect/reconnect.
  useEffect(() => {
    const win = window as unknown as { ethereum?: { on: (e: string, cb: (...args: unknown[]) => void) => void; removeListener: (e: string, cb: (...args: unknown[]) => void) => void } };
    if (!win.ethereum) return;

    function onAccountsChanged() {
      // Reset all transaction/UI state immediately — same effect as
      // the user reconnecting their wallet from scratch.
      setTxStatus('idle');
      setTxError('');
      setTxHash('');
      setAmountA('');
      setAmountB('');
      setRemoveAmount('');
      setLpInfo(null);
    }

    function onChainChanged() {
      // Chain switch invalidates the pool discovery and all balances.
      setPool(null);
      setTxStatus('idle');
      setTxError('');
      setTxHash('');
      setAmountA('');
      setAmountB('');
    }

    win.ethereum.on('accountsChanged', onAccountsChanged);
    win.ethereum.on('chainChanged', onChainChanged);

    return () => {
      win.ethereum?.removeListener('accountsChanged', onAccountsChanged);
      win.ethereum?.removeListener('chainChanged', onChainChanged);
    };
  }, []);

  async function fetchBal(t: Token, setter: (v: string) => void) {
    if (!address) return;
    try {
      const prov = new ethers.JsonRpcProvider(process.env.NEXT_PUBLIC_BSC_RPC || 'https://bsc-dataseed1.binance.org');
      if (t.contractAddress.toLowerCase() === WBNB.toLowerCase()) {
        const b = await prov.getBalance(address);
        setter(parseFloat(ethers.formatEther(b)).toFixed(6));
      } else {
        const c = new ethers.Contract(t.contractAddress, ERC20_ABI, prov);
        const b = await c.balanceOf(address) as bigint;
        setter(parseFloat(ethers.formatUnits(b, t.decimals)).toFixed(6));
      }
    } catch { setter('0'); }
  }

  // Helper: reset status back to idle after a delay so the success/error
  // banner is visible briefly, then the button re-enables automatically
  // without requiring any user action.
  function scheduleReset(delayMs = 4000) {
    setTimeout(() => {
      setTxStatus('idle');
      setTxError('');
      setTxHash('');
    }, delayMs);
  }

  async function addLiquidity() {
    if (!tokenA || !tokenB || !amountA || !amountB || !address || !provider) return;
    setTxError('');
    setTxHash('');
    try {
      const ep = new ethers.BrowserProvider(provider as unknown as ethers.Eip1193Provider);
      const signer = await ep.getSigner();
      const amountAWei = ethers.parseUnits(amountA, tokenA.decimals);
      const amountBWei = ethers.parseUnits(amountB, tokenB.decimals);
      const deadline = Math.floor(Date.now() / 1000) + 1200;
      const slippage = 50n; // 0.5%
      const minA = amountAWei * (10000n - slippage) / 10000n;
      const minB = amountBWei * (10000n - slippage) / 10000n;

      const isNativeA = tokenA.contractAddress.toLowerCase() === WBNB.toLowerCase();
      const isNativeB = tokenB.contractAddress.toLowerCase() === WBNB.toLowerCase();

      setTxStatus('approving');
      if (!isNativeA) {
        const tc = new ethers.Contract(tokenA.contractAddress, ERC20_ABI, signer);
        const al = await tc.allowance(address, V2_ROUTER) as bigint;
        if (al < amountAWei) await (await tc.approve(V2_ROUTER, ethers.MaxUint256)).wait();
      }
      if (!isNativeB) {
        const tc = new ethers.Contract(tokenB.contractAddress, ERC20_ABI, signer);
        const al = await tc.allowance(address, V2_ROUTER) as bigint;
        if (al < amountBWei) await (await tc.approve(V2_ROUTER, ethers.MaxUint256)).wait();
      }

      setTxStatus('adding');
      const router = new ethers.Contract(V2_ROUTER, V2_ROUTER_ABI, signer);
      let tx;

      if (isNativeA) {
        tx = await router.addLiquidityETH(tokenB.contractAddress, amountBWei, minB, minA, address, deadline, { value: amountAWei });
      } else if (isNativeB) {
        tx = await router.addLiquidityETH(tokenA.contractAddress, amountAWei, minA, minB, address, deadline, { value: amountBWei });
      } else {
        tx = await router.addLiquidity(tokenA.contractAddress, tokenB.contractAddress, amountAWei, amountBWei, minA, minB, address, deadline);
      }

      setTxHash(tx.hash);
      await tx.wait();
      setTxStatus('success');
      setAmountA('');
      setAmountB('');
      fetchBal(tokenA, setBalA);
      fetchBal(tokenB, setBalB);
      if (pool) getV2LPBalance(pool.address, address).then(setLpInfo);
      scheduleReset(5000); // Reset to idle after 5s so user can add more without clicking anything
    } catch (e: unknown) {
      setTxStatus('error');
      const msg = e instanceof Error ? e.message : 'Transaction failed';
      setTxError(msg.includes('rejected') ? 'Rejected by user' : msg.slice(0, 120));
      scheduleReset(6000); // Reset to idle after 6s so the button re-enables
    }
  }

  async function removeLiquidity() {
    if (!tokenA || !tokenB || !pool || !removeAmount || !address || !provider) return;
    setTxError('');
    setTxHash('');
    try {
      const ep = new ethers.BrowserProvider(provider as unknown as ethers.Eip1193Provider);
      const signer = await ep.getSigner();
      const lpWei = ethers.parseUnits(removeAmount, 18);
      const deadline = Math.floor(Date.now() / 1000) + 1200;

      setTxStatus('approving');
      const lpToken = new ethers.Contract(pool.address, ERC20_ABI, signer);
      const al = await lpToken.allowance(address, V2_ROUTER) as bigint;
      if (al < lpWei) await (await lpToken.approve(V2_ROUTER, ethers.MaxUint256)).wait();

      setTxStatus('removing');
      const router = new ethers.Contract(V2_ROUTER, V2_ROUTER_ABI, signer);
      const isNativeA = tokenA.contractAddress.toLowerCase() === WBNB.toLowerCase();
      const isNativeB = tokenB.contractAddress.toLowerCase() === WBNB.toLowerCase();
      let tx;

      if (isNativeA) {
        tx = await router.removeLiquidityETH(tokenB.contractAddress, lpWei, 0, 0, address, deadline);
      } else if (isNativeB) {
        tx = await router.removeLiquidityETH(tokenA.contractAddress, lpWei, 0, 0, address, deadline);
      } else {
        tx = await router.removeLiquidity(tokenA.contractAddress, tokenB.contractAddress, lpWei, 0, 0, address, deadline);
      }

      setTxHash(tx.hash);
      await tx.wait();
      setTxStatus('success');
      setRemoveAmount('');
      fetchBal(tokenA, setBalA);
      fetchBal(tokenB, setBalB);
      getV2LPBalance(pool.address, address).then(setLpInfo);
      scheduleReset(5000);
    } catch (e: unknown) {
      setTxStatus('error');
      const msg = e instanceof Error ? e.message : 'Transaction failed';
      setTxError(msg.includes('rejected') ? 'Rejected by user' : msg.slice(0, 120));
      scheduleReset(6000);
    }
  }

  const busy = txStatus === 'approving' || txStatus === 'adding' || txStatus === 'removing';

  return (
    <div className="liquidity-grid">
      {/* Left panel */}
      <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(0,242,255,0.15)', borderRadius: '20px', padding: '1.5rem', minWidth: 0 }}>
        {/* Tabs */}
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem' }}>
          {(['add', 'remove'] as const).map(tab => (
            <button key={tab} onClick={() => { setActiveTab(tab); setTxStatus('idle'); setTxError(''); setTxHash(''); }}
              style={{ flex: 1, padding: '10px', borderRadius: '10px', border: '1px solid', cursor: 'pointer', fontWeight: 700, fontSize: '0.9rem', textTransform: 'capitalize', background: activeTab === tab ? '#00f2ff' : 'transparent', color: activeTab === tab ? '#05050f' : '#00f2ff', borderColor: 'rgba(0,242,255,0.4)' }}>
              {tab} Liquidity
            </button>
          ))}
        </div>

        {activeTab === 'add' ? (
          <>
            {/* Token A */}
            <div style={{ background: 'rgba(255,255,255,0.04)', borderRadius: '12px', padding: '1rem', marginBottom: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.8rem' }}>Token A</span>
                <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.78rem' }}>Bal: {balA}
                  <button onClick={() => { lastEditedField.current = 'A'; setAmountA(balA); }}
                    style={{ marginLeft: '6px', color: '#00f2ff', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.72rem', fontWeight: 700 }}>MAX</button>
                </span>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                <button onClick={() => setSelectingToken('A')} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(0,242,255,0.1)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '10px', padding: '8px 12px', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                  {tokenA?.logoUrl && <img src={tokenA.logoUrl} alt="" style={{ width: '20px', height: '20px', borderRadius: '50%' }} onError={e => { e.currentTarget.style.display = 'none'; }} />}
                  <span style={{ color: '#ffffff', fontWeight: 700 }}>{tokenA?.symbol || 'Select'}</span>
                  <span style={{ color: '#00f2ff', fontSize: '0.7rem' }}>▾</span>
                </button>
                <input type="number" value={amountA}
                  onChange={e => { lastEditedField.current = 'A'; setAmountA(e.target.value); }}
                  placeholder="0.0"
                  style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: '#ffffff', fontSize: '1.3rem', fontWeight: 700, textAlign: 'right' }} />
              </div>
            </div>

            <div style={{ textAlign: 'center', color: 'rgba(255,255,255,0.3)', margin: '4px 0', fontSize: '1.2rem' }}>+</div>

            {/* Token B */}
            <div style={{ background: 'rgba(255,255,255,0.04)', borderRadius: '12px', padding: '1rem', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.8rem' }}>Token B</span>
                <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.78rem' }}>Bal: {balB}
                  <button onClick={() => { lastEditedField.current = 'B'; setAmountB(balB); }}
                    style={{ marginLeft: '6px', color: '#00f2ff', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.72rem', fontWeight: 700 }}>MAX</button>
                </span>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                <button onClick={() => setSelectingToken('B')} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(0,242,255,0.1)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '10px', padding: '8px 12px', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                  {tokenB?.logoUrl && <img src={tokenB.logoUrl} alt="" style={{ width: '20px', height: '20px', borderRadius: '50%' }} onError={e => { e.currentTarget.style.display = 'none'; }} />}
                  <span style={{ color: '#ffffff', fontWeight: 700 }}>{tokenB?.symbol || 'Select'}</span>
                  <span style={{ color: '#00f2ff', fontSize: '0.7rem' }}>▾</span>
                </button>
                <input type="number" value={amountB}
                  onChange={e => { lastEditedField.current = 'B'; setAmountB(e.target.value); }}
                  placeholder="0.0"
                  style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: '#ffffff', fontSize: '1.3rem', fontWeight: 700, textAlign: 'right' }} />
              </div>
            </div>

            {/* Price ratio hint from pool reserves */}
            {pool?.reserveA && pool?.reserveB && tokenA && tokenB && (
              <div style={{ marginBottom: '1rem', padding: '0.6rem 0.875rem', background: 'rgba(0,242,255,0.04)', borderRadius: '8px', fontSize: '0.78rem', color: 'rgba(255,255,255,0.5)', display: 'flex', justifyContent: 'space-between' }}>
                <span>Pool price:</span>
                <span style={{ color: 'rgba(255,255,255,0.8)' }}>
                  1 {tokenA.symbol} ={' '}
                  {(parseFloat(ethers.formatUnits(pool.reserveB, tokenB.decimals)) / parseFloat(ethers.formatUnits(pool.reserveA, tokenA.decimals))).toFixed(6)} {tokenB.symbol}
                </span>
              </div>
            )}

            {!address ? (
              <button disabled style={{ width: '100%', padding: '14px', borderRadius: '12px', background: 'rgba(0,242,255,0.2)', border: '1px solid rgba(0,242,255,0.3)', color: '#00f2ff', cursor: 'not-allowed', fontWeight: 700 }}>Connect Wallet</button>
            ) : (
              <button onClick={addLiquidity}
                disabled={!amountA || !amountB || busy || !pool}
                className="btn-primary"
                style={{ width: '100%', padding: '14px', border: 'none', borderRadius: '12px', cursor: (!amountA || !amountB || busy || !pool) ? 'not-allowed' : 'pointer', fontWeight: 700, fontSize: '1rem' }}>
                {txStatus === 'approving' ? '⏳ Approving...' : txStatus === 'adding' ? '⏳ Adding...' : 'Add Liquidity'}
              </button>
            )}
          </>
        ) : (
          <>
            {lpInfo && parseFloat(lpInfo.lpBalance) > 0 ? (
              <>
                <div style={{ background: 'rgba(0,242,255,0.05)', border: '1px solid rgba(0,242,255,0.1)', borderRadius: '12px', padding: '1rem', marginBottom: '1rem', fontSize: '0.85rem' }}>
                  {[
                    ['LP Balance', parseFloat(lpInfo.lpBalance).toFixed(8)],
                    ['Pool Share', (lpInfo.share * 100).toFixed(4) + '%'],
                    [tokenA?.symbol ?? 'A', lpInfo.tokenAAmount],
                    [tokenB?.symbol ?? 'B', lpInfo.tokenBAmount],
                  ].map(([k, v]) => (
                    <div key={k} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span style={{ color: 'rgba(255,255,255,0.5)' }}>{k}</span>
                      <span style={{ color: '#ffffff', fontWeight: 600 }}>{v}</span>
                    </div>
                  ))}
                </div>

                <label style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem', display: 'block', marginBottom: '6px' }}>LP tokens to remove</label>
                <input type="number" value={removeAmount} onChange={e => setRemoveAmount(e.target.value)} placeholder="0.0" max={lpInfo.lpBalance}
                  style={{ width: '100%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '10px', padding: '10px 14px', color: '#ffffff', outline: 'none', marginBottom: '8px', boxSizing: 'border-box', fontSize: '1rem' }} />
                <button onClick={() => setRemoveAmount(lpInfo.lpBalance)}
                  style={{ background: 'none', border: 'none', color: '#00f2ff', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 700, marginBottom: '12px' }}>
                  Use MAX ({parseFloat(lpInfo.lpBalance).toFixed(6)})
                </button>

                <button onClick={removeLiquidity}
                  disabled={!removeAmount || busy}
                  className="btn-outline"
                  style={{ width: '100%', padding: '14px', borderRadius: '12px', cursor: (!removeAmount || busy) ? 'not-allowed' : 'pointer', fontWeight: 700, fontSize: '1rem' }}>
                  {txStatus === 'removing' ? '⏳ Removing...' : 'Remove Liquidity'}
                </button>
              </>
            ) : (
              <div style={{ textAlign: 'center', color: 'rgba(255,255,255,0.4)', padding: '2rem' }}>
                {address ? 'No liquidity positions found for this pair' : 'Connect wallet to view positions'}
              </div>
            )}
          </>
        )}

        {/* Transaction status */}
        {txStatus === 'success' && (
          <div style={{ marginTop: '1rem', padding: '0.75rem', background: 'rgba(0,255,136,0.08)', border: '1px solid rgba(0,255,136,0.2)', borderRadius: '10px', textAlign: 'center' }}>
            <div style={{ color: '#00ff88', fontWeight: 700 }}>✓ Transaction successful!</div>
            {txHash && <a href={`https://bscscan.com/tx/${txHash}`} target="_blank" rel="noopener noreferrer" style={{ color: '#00f2ff', fontSize: '0.8rem' }}>View on BSCScan →</a>}
          </div>
        )}
        {txStatus === 'error' && (
          <div style={{ marginTop: '1rem', padding: '0.75rem', background: 'rgba(255,68,68,0.08)', border: '1px solid rgba(255,68,68,0.2)', borderRadius: '10px', color: '#ff4444', fontSize: '0.85rem' }}>
            {txError}
          </div>
        )}
      </div>

      {/* Right panel */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', minWidth: 0 }}>
        <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(0,242,255,0.15)', borderRadius: '20px', padding: '1.5rem' }}>
          <h3 style={{ color: '#ffffff', fontWeight: 700, marginBottom: '1rem', margin: '0 0 1rem' }}>Pool Discovery</h3>
          {!tokenA || !tokenB ? (
            <p style={{ color: 'rgba(255,255,255,0.4)' }}>Select two tokens to discover pools</p>
          ) : discovering ? (
            <div style={{ color: '#00f2ff', fontSize: '0.9rem' }}>🔍 Discovering pools...</div>
          ) : pool ? (
            <div style={{ fontSize: '0.85rem' }}>
              <div style={{ background: 'rgba(0,242,255,0.08)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '12px', padding: '1rem', marginBottom: '0.75rem' }}>
                <div style={{ color: '#00f2ff', fontWeight: 700, marginBottom: '4px' }}>✓ Pool Found ({pool.type})</div>
                <div style={{ color: 'rgba(255,255,255,0.7)', fontFamily: 'monospace', fontSize: '0.75rem', wordBreak: 'break-all' }}>{pool.address}</div>
              </div>
              {[
                ['Type', pool.type + (pool.feeTier ? ` (${pool.feeTier / 100}% fee)` : '')],
                ...(pool.reserveA ? [['Reserve ' + (tokenA?.symbol ?? 'A'), parseFloat(ethers.formatUnits(pool.reserveA, tokenA?.decimals ?? 18)).toFixed(4)]] : []),
                ...(pool.reserveB ? [['Reserve ' + (tokenB?.symbol ?? 'B'), parseFloat(ethers.formatUnits(pool.reserveB, tokenB?.decimals ?? 18)).toFixed(4)]] : []),
                ...(pool.liquidity ? [['V3 Liquidity', pool.liquidity]] : []),
              ].map(([k, v]) => (
                <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                  <span style={{ color: 'rgba(255,255,255,0.5)' }}>{k}</span>
                  <span style={{ color: '#ffffff' }}>{v}</span>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ color: '#ff8800', fontSize: '0.85rem' }}>No pool found for this pair on PancakeSwap V2/V3</div>
          )}
        </div>

        <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(0,242,255,0.15)', borderRadius: '20px', padding: '1.5rem', fontSize: '0.82rem', color: 'rgba(255,255,255,0.6)' }}>
          <h4 style={{ color: '#ffffff', margin: '0 0 0.75rem', fontWeight: 700 }}>How It Works</h4>
          <ol style={{ paddingLeft: '1.25rem', lineHeight: 2, margin: 0 }}>
            <li>Select your two tokens</li>
            <li>System auto-discovers V2 and V3 pools</li>
            <li>Enter any amount — the other field fills automatically</li>
            <li>Both tokens are approved and liquidity added in one click</li>
            <li>You receive LP tokens representing your pool share</li>
            <li>Remove anytime to reclaim your assets + fees earned</li>
          </ol>
        </div>
      </div>

      {selectingToken && (
        <TokenSelector tokens={liquidityTokens} onClose={() => setSelectingToken(null)}
          onSelect={t => {
            if (selectingToken === 'A') { if (t.id === tokenB?.id) setTokenB(tokenA); setTokenA(t); }
            else { if (t.id === tokenA?.id) setTokenA(tokenB); setTokenB(t); }
            setSelectingToken(null);
          }} />
      )}
    </div>
  );
}
