'use client';
import { useEffect, useState, useCallback, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { ethers } from 'ethers';
import { useWalletStore, useTokenStore, type Token } from '@/store';
import { getSwapQuote, V2_ROUTER, ERC20_ABI, V2_ROUTER_ABI, type SwapQuote } from '@/lib/swapEngine';
import { fetchTokenUsdPrices, formatUsdValue } from '@/lib/priceFetcher';
import TokenSelector from './TokenSelector';

const WBNB = '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c';

export default function SwapInterface() {
  const sp = useSearchParams();
  const { tokens, fetchTokens } = useTokenStore();
  const { address, provider } = useWalletStore();

  const [tokenIn, setTokenIn] = useState<Token | null>(null);
  const [tokenOut, setTokenOut] = useState<Token | null>(null);
  const [amountIn, setAmountIn] = useState('');
  const [quote, setQuote] = useState<SwapQuote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [slippage, setSlippage] = useState(50);
  const [txStatus, setTxStatus] = useState<'idle' | 'approving' | 'swapping' | 'success' | 'error'>('idle');
  const [txHash, setTxHash] = useState('');
  const [txError, setTxError] = useState('');
  const [balanceIn, setBalanceIn] = useState('0');
  const [balanceOut, setBalanceOut] = useState('0');
  const [selectingToken, setSelectingToken] = useState<'in' | 'out' | null>(null);
  const [quoteError, setQuoteError] = useState('');
  const [priceIn, setPriceIn] = useState<number | null>(null);
  const [priceOut, setPriceOut] = useState<number | null>(null);

  // Tracks pending reset timeouts so we can cancel them if the user
  // starts a new action before the auto-reset fires.
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function scheduleReset(delayMs = 4000) {
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    resetTimerRef.current = setTimeout(() => {
      setTxStatus('idle');
      setTxError('');
      setTxHash('');
    }, delayMs);
  }

  // Wallet event listeners — MetaMask fires these without a page reload,
  // so without them the UI shows the old account or chain after the user
  // switches, and the next transaction attempt either fails silently or
  // goes to the wrong chain.
  useEffect(() => {
    const win = window as unknown as { ethereum?: { on: (e: string, cb: (...args: unknown[]) => void) => void; removeListener: (e: string, cb: (...args: unknown[]) => void) => void } };
    if (!win.ethereum) return;

    function onAccountsChanged() {
      setTxStatus('idle');
      setTxError('');
      setTxHash('');
      setAmountIn('');
      setQuote(null);
      setBalanceIn('0');
      setBalanceOut('0');
    }

    function onChainChanged() {
      setTxStatus('idle');
      setTxError('');
      setTxHash('');
      setAmountIn('');
      setQuote(null);
      setQuoteError('');
    }

    win.ethereum.on('accountsChanged', onAccountsChanged);
    win.ethereum.on('chainChanged', onChainChanged);

    return () => {
      win.ethereum?.removeListener('accountsChanged', onAccountsChanged);
      win.ethereum?.removeListener('chainChanged', onChainChanged);
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  useEffect(() => { fetchTokens(); }, [fetchTokens]);

  // Set default tokens after load
  useEffect(() => {
    if (tokens.length < 2) return;
    const fromAddr = sp.get('from');
    const wbnb = tokens.find(t => t.symbol === 'WBNB');
    const usdt = tokens.find(t => t.symbol === 'USDT');
    const fromToken = fromAddr ? tokens.find(t => t.contractAddress.toLowerCase() === fromAddr.toLowerCase()) : null;
    if (!tokenIn) setTokenIn(fromToken || wbnb || tokens[0]);
    if (!tokenOut) setTokenOut(fromToken ? (wbnb || tokens[1]) : (usdt || tokens[1]));
  }, [tokens, sp]);

  // Fetch balances
  useEffect(() => {
    if (!address) return;
    if (tokenIn) fetchBalance(tokenIn, setBalanceIn);
    if (tokenOut) fetchBalance(tokenOut, setBalanceOut);
  }, [address, tokenIn, tokenOut]);

  // Fetch USD prices whenever the selected tokens change
  useEffect(() => {
    if (!tokenIn && !tokenOut) return;
    let cancelled = false;

    const addresses = [tokenIn?.contractAddress, tokenOut?.contractAddress].filter(Boolean) as string[];
    if (addresses.length === 0) return;

    fetchTokenUsdPrices(addresses).then(prices => {
      if (cancelled) return;
      if (tokenIn) setPriceIn(prices[tokenIn.contractAddress.toLowerCase()] ?? null);
      if (tokenOut) setPriceOut(prices[tokenOut.contractAddress.toLowerCase()] ?? null);
    });

    return () => { cancelled = true; };
  }, [tokenIn, tokenOut]);

  async function fetchBalance(token: Token, setter: (v: string) => void) {
    if (!address) return;
    try {
      const prov = new ethers.JsonRpcProvider(process.env.NEXT_PUBLIC_BSC_RPC || 'https://bsc-dataseed1.binance.org');
      if (token.contractAddress.toLowerCase() === WBNB.toLowerCase()) {
        const bal = await prov.getBalance(address);
        setter(parseFloat(ethers.formatEther(bal)).toFixed(6));
      } else {
        const contract = new ethers.Contract(token.contractAddress, ERC20_ABI, prov);
        const bal = await contract.balanceOf(address) as bigint;
        setter(parseFloat(ethers.formatUnits(bal, token.decimals)).toFixed(6));
      }
    } catch { setter('0'); }
  }

  // Debounced quote fetching
  useEffect(() => {
    if (!tokenIn || !tokenOut || !amountIn || parseFloat(amountIn) <= 0) {
      setQuote(null);
      setQuoteError('');
      return;
    }
    setQuoting(true);
    setQuoteError('');
    const timer = setTimeout(async () => {
      try {
        const q = await getSwapQuote(
          tokenIn.contractAddress, tokenOut.contractAddress,
          amountIn, tokenIn.decimals, tokenOut.decimals, slippage
        );
        if (q) { setQuote(q); setQuoteError(''); }
        else setQuoteError('No liquidity available for this pair');
      } catch (e: unknown) {
        setQuoteError(e instanceof Error ? e.message : 'Quote failed');
        setQuote(null);
      } finally { setQuoting(false); }
    }, 600);
    return () => clearTimeout(timer);
  }, [tokenIn, tokenOut, amountIn, slippage]);

  function swapTokens() {
    const t = tokenIn; setTokenIn(tokenOut); setTokenOut(t);
    setAmountIn(''); setQuote(null);
  }

  async function executeSwap() {
    if (!address || !provider || !quote || !tokenIn || !tokenOut) return;
    setTxStatus('idle');
    setTxError('');

    try {
      const ethersProvider = new ethers.BrowserProvider(provider as unknown as ethers.Eip1193Provider);
      const signer = await ethersProvider.getSigner();
      const amountInWei = ethers.parseUnits(amountIn, tokenIn.decimals);
      const amountOutMinWei = ethers.parseUnits(quote.amountOutMin, tokenOut.decimals);
      const deadline = Math.floor(Date.now() / 1000) + 1200; // 20 min

      const isNativeIn = tokenIn.contractAddress.toLowerCase() === WBNB.toLowerCase();
      const isNativeOut = tokenOut.contractAddress.toLowerCase() === WBNB.toLowerCase();

      // Approval (skip for native BNB)
      if (!isNativeIn) {
        setTxStatus('approving');
        const tokenContract = new ethers.Contract(tokenIn.contractAddress, ERC20_ABI, signer);
        const allowance = await tokenContract.allowance(address, V2_ROUTER) as bigint;
        if (allowance < amountInWei) {
          const approveTx = await tokenContract.approve(V2_ROUTER, ethers.MaxUint256);
          await approveTx.wait();
        }
      }

      setTxStatus('swapping');
      const router = new ethers.Contract(V2_ROUTER, V2_ROUTER_ABI, signer);
      let tx;

      if (isNativeIn) {
        tx = await router.swapExactETHForTokens(amountOutMinWei, quote.path, address, deadline, { value: amountInWei });
      } else if (isNativeOut) {
        tx = await router.swapExactTokensForETH(amountInWei, amountOutMinWei, quote.path, address, deadline);
      } else {
        tx = await router.swapExactTokensForTokens(amountInWei, amountOutMinWei, quote.path, address, deadline);
      }

      setTxHash(tx.hash);
      await tx.wait();
      setTxStatus('success');

      // Record the completed swap so it shows up in the Live Trades feed.
      // Best-effort: if this fails, the swap itself already succeeded
      // on-chain, so we don't surface an error to the user over it.
      try {
        await fetch('/api/trades/record', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            walletAddress: address,
            tokenInSymbol: tokenIn.symbol,
            tokenOutSymbol: tokenOut.symbol,
            tokenInAddr: tokenIn.contractAddress,
            tokenOutAddr: tokenOut.contractAddress,
            amountIn,
            amountOut: quote.amountOut,
            valueUsd: priceIn ? (parseFloat(amountIn) * priceIn).toFixed(2) : '0',
            txHash: tx.hash,
            routeVersion: quote.routeVersion,
          }),
        });
      } catch (recordErr) {
        console.warn('[Swap] Failed to record trade for Live Trades feed:', recordErr);
      }

      setAmountIn('');
      setQuote(null);
      // Refresh balances
      fetchBalance(tokenIn, setBalanceIn);
      fetchBalance(tokenOut, setBalanceOut);
      scheduleReset(5000); // Re-enable button automatically after 5s
    } catch (e: unknown) {
      setTxStatus('error');
      const msg = e instanceof Error ? e.message : 'Transaction failed';
      setTxError(msg.includes('user rejected') ? 'Transaction rejected by user' : msg.slice(0, 100));
      scheduleReset(6000); // Re-enable button automatically after 6s
    }
  }

  // MAX should use the full balance for any ERC20 token — gas is paid in
  // native BNB, not the token being swapped, so there's no reason to hold
  // any of an ERC20 balance back. Native BNB is the one case that needs a
  // buffer: if the input token IS BNB, sending the literal full balance
  // leaves nothing to pay gas with, and the transaction reverts outright.
  // Reserve a small, realistic buffer (covers approve + swap gas at a
  // generous price) rather than an arbitrary round number.
  function handleMaxClick() {
    if (!tokenIn) return;
    const isNativeBnb = tokenIn.contractAddress.toLowerCase() === WBNB.toLowerCase();

    if (!isNativeBnb) {
      // ERC20 token: true 100%, no buffer needed.
      setAmountIn(balanceIn);
      return;
    }

    // Native BNB: reserve enough for gas.
    // ~150,000 gas units (a same-token V2 swap) * 5 gwei buffer price
    // = 0.00075 BNB. Doubled for safety margin against gas price spikes
    // and the extra ERC20 approval some routes still need = ~0.0015 BNB.
    const GAS_BUFFER_BNB = 0.0015;
    const fullBalance = parseFloat(balanceIn);
    const maxSwappable = Math.max(0, fullBalance - GAS_BUFFER_BNB);
    setAmountIn(maxSwappable.toFixed(6));
  }

  const SLIPPAGE_OPTIONS = [25, 50, 100, 200];

  return (
    <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(0,242,255,0.15)', borderRadius: '20px', padding: '1.5rem' }}>
      {/* Settings row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
        <span style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.9rem', fontWeight: 600 }}>Swap Tokens</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.75rem' }}>Slippage:</span>
          {SLIPPAGE_OPTIONS.map(s => (
            <button key={s} onClick={() => setSlippage(s)}
              style={{ padding: '3px 8px', fontSize: '0.72rem', borderRadius: '6px', border: '1px solid', cursor: 'pointer', background: slippage === s ? '#00f2ff' : 'transparent', color: slippage === s ? '#05050f' : '#00f2ff', borderColor: 'rgba(0,242,255,0.4)', fontWeight: 600 }}>
              {s / 100}%
            </button>
          ))}
        </div>
      </div>

      {/* Token In */}
      <div style={{ background: 'rgba(255,255,255,0.04)', borderRadius: '14px', padding: '1rem', marginBottom: '4px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
          <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.8rem' }}>You Pay</span>
          <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.78rem' }}>
            Balance: {balanceIn} {tokenIn?.symbol}
            {address && parseFloat(balanceIn) > 0 && (
              <button onClick={handleMaxClick} style={{ marginLeft: '6px', color: '#00f2ff', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.72rem', fontWeight: 700 }}>MAX</button>
            )}
          </span>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <button onClick={() => setSelectingToken('in')} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(0,242,255,0.1)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '10px', padding: '8px 12px', cursor: 'pointer', whiteSpace: 'nowrap' }}>
            {tokenIn?.logoUrl && <img src={tokenIn.logoUrl} alt="" style={{ width: '22px', height: '22px', borderRadius: '50%' }} onError={e => { e.currentTarget.style.display = 'none'; }} />}
            <span style={{ color: '#ffffff', fontWeight: 700, fontSize: '0.95rem' }}>{tokenIn?.symbol || 'Select'}</span>
            <span style={{ color: '#00f2ff', fontSize: '0.75rem' }}>▾</span>
          </button>
          <input
            type="number" value={amountIn} onChange={e => setAmountIn(e.target.value)} placeholder="0.0"
            style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: '#ffffff', fontSize: '1.5rem', fontWeight: 700, textAlign: 'right', minWidth: 0 }}
          />
        </div>
        <div style={{ textAlign: 'right', marginTop: '4px' }}>
          <span style={{ color: 'rgba(255,255,255,0.35)', fontSize: '0.75rem' }}>
            {formatUsdValue(parseFloat(amountIn) || 0, priceIn)}
          </span>
        </div>
      </div>

      {/* Swap direction button */}
      <div style={{ display: 'flex', justifyContent: 'center', margin: '6px 0', position: 'relative', zIndex: 1 }}>
        <button onClick={swapTokens} style={{ background: 'rgba(0,242,255,0.1)', border: '2px solid rgba(0,242,255,0.3)', borderRadius: '50%', width: '36px', height: '36px', cursor: 'pointer', color: '#00f2ff', fontSize: '1.1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' }}
          onMouseEnter={e => { e.currentTarget.style.background = 'rgba(0,242,255,0.2)'; e.currentTarget.style.transform = 'rotate(180deg)'; }}
          onMouseLeave={e => { e.currentTarget.style.background = 'rgba(0,242,255,0.1)'; e.currentTarget.style.transform = 'rotate(0deg)'; }}>
          ↕
        </button>
      </div>

      {/* Token Out */}
      <div style={{ background: 'rgba(255,255,255,0.04)', borderRadius: '14px', padding: '1rem', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
          <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.8rem' }}>You Receive</span>
          <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.78rem' }}>Balance: {balanceOut} {tokenOut?.symbol}</span>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <button onClick={() => setSelectingToken('out')} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(0,242,255,0.1)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '10px', padding: '8px 12px', cursor: 'pointer', whiteSpace: 'nowrap' }}>
            {tokenOut?.logoUrl && <img src={tokenOut.logoUrl} alt="" style={{ width: '22px', height: '22px', borderRadius: '50%' }} onError={e => { e.currentTarget.style.display = 'none'; }} />}
            <span style={{ color: '#ffffff', fontWeight: 700, fontSize: '0.95rem' }}>{tokenOut?.symbol || 'Select'}</span>
            <span style={{ color: '#00f2ff', fontSize: '0.75rem' }}>▾</span>
          </button>
          <div style={{ flex: 1, textAlign: 'right' }}>
            {quoting ? (
              <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '1.2rem' }}>...</span>
            ) : (
              <span style={{ color: '#ffffff', fontSize: '1.5rem', fontWeight: 700 }}>{quote ? parseFloat(quote.amountOut).toFixed(6) : '0.0'}</span>
            )}
          </div>
        </div>
        <div style={{ textAlign: 'right', marginTop: '4px' }}>
          <span style={{ color: 'rgba(255,255,255,0.35)', fontSize: '0.75rem' }}>
            {formatUsdValue(quote ? parseFloat(quote.amountOut) : 0, priceOut)}
          </span>
        </div>
      </div>

      {/* Quote details */}
      {quote && !quoting && (
        <div style={{ background: 'rgba(0,242,255,0.04)', border: '1px solid rgba(0,242,255,0.1)', borderRadius: '10px', padding: '0.75rem', marginBottom: '1rem', fontSize: '0.8rem' }}>
          {[
            ['Route', quote.routeVersion + (quote.path.length > 2 ? ` (${quote.path.length - 1} hops)` : '')],
            ['Price Impact', quote.priceImpact.toFixed(2) + '%'],
            ['Min Received', parseFloat(quote.amountOutMin).toFixed(6) + ' ' + (tokenOut?.symbol || '')],
            ['Est. Gas', parseInt(quote.gasEstimate).toLocaleString() + ' units'],
          ].map(([k, v]) => (
            <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
              <span style={{ color: 'rgba(255,255,255,0.5)' }}>{k}</span>
              <span style={{ color: quote.priceImpact > 5 && k === 'Price Impact' ? '#ff8800' : '#ffffff', fontWeight: 500 }}>{v}</span>
            </div>
          ))}
        </div>
      )}

      {quoteError && (
        <div style={{ color: '#ff8800', fontSize: '0.82rem', marginBottom: '1rem', padding: '0.5rem', background: 'rgba(255,136,0,0.08)', borderRadius: '8px', border: '1px solid rgba(255,136,0,0.2)' }}>
          {quoteError}
        </div>
      )}

      {/* Action button */}
      {!address ? (
        <button disabled style={{ width: '100%', padding: '14px', fontSize: '1rem', fontWeight: 700, borderRadius: '12px', background: 'rgba(0,242,255,0.2)', border: '1px solid rgba(0,242,255,0.3)', color: '#00f2ff', cursor: 'not-allowed' }}>
          Connect Wallet to Swap
        </button>
      ) : (
        <button onClick={executeSwap}
          disabled={!quote || !amountIn || txStatus === 'approving' || txStatus === 'swapping' || quoting}
          className="btn-primary"
          style={{ width: '100%', padding: '14px', fontSize: '1rem', fontWeight: 700, borderRadius: '12px', border: 'none', cursor: !quote || !amountIn || txStatus === 'approving' || txStatus === 'swapping' ? 'not-allowed' : 'pointer' }}>
          {txStatus === 'approving' ? '⏳ Approving...' : txStatus === 'swapping' ? '⏳ Swapping...' : 'Swap'}
        </button>
      )}

      {/* Transaction status */}
      {txStatus === 'success' && (
        <div style={{ marginTop: '1rem', padding: '0.75rem', background: 'rgba(0,255,136,0.08)', border: '1px solid rgba(0,255,136,0.2)', borderRadius: '10px', textAlign: 'center' }}>
          <div style={{ color: '#00ff88', fontWeight: 700 }}>✓ Swap successful!</div>
          {txHash && <a href={`https://bscscan.com/tx/${txHash}`} target="_blank" rel="noopener noreferrer" style={{ color: '#00f2ff', fontSize: '0.8rem' }}>View on BSCScan →</a>}
        </div>
      )}
      {txStatus === 'error' && (
        <div style={{ marginTop: '1rem', padding: '0.75rem', background: 'rgba(255,68,68,0.08)', border: '1px solid rgba(255,68,68,0.2)', borderRadius: '10px' }}>
          <div style={{ color: '#ff4444', fontSize: '0.85rem' }}>{txError}</div>
        </div>
      )}

      {/* Token selector modal */}
      {selectingToken && (
        <TokenSelector
          tokens={tokens}
          onSelect={t => {
            if (selectingToken === 'in') {
              if (t.id === tokenOut?.id) setTokenOut(tokenIn);
              setTokenIn(t);
            } else {
              if (t.id === tokenIn?.id) setTokenIn(tokenOut);
              setTokenOut(t);
            }
            setSelectingToken(null);
            setAmountIn('');
            setQuote(null);
          }}
          onClose={() => setSelectingToken(null)}
        />
      )}
    </div>
  );
}
