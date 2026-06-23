import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

interface TradeRow {
  walletAddress: string;
  tokenInSymbol: string;
  tokenOutSymbol: string;
  amountIn: string;
  amountOut: string;
  valueUsd: string;
  txHash: string;
  createdAt: string;
}

export async function GET(_req: NextRequest) {
  try {
    // Primary source: actual swaps executed through this platform, recorded
    // by /api/trades/record immediately after each successful transaction.
    const ownTrades = await query<TradeRow>(
      'SELECT * FROM Trade ORDER BY createdAt DESC LIMIT 100'
    );

    const tradeList = ownTrades.map(t => ({
      time: t.createdAt,
      pair: `${t.tokenInSymbol}/${t.tokenOutSymbol}`,
      type: 'swap',
      price: t.amountOut && t.amountIn ? (parseFloat(t.amountOut) / parseFloat(t.amountIn)).toFixed(6) : '0',
      amount: parseFloat(t.amountIn).toFixed(4),
      wallet: t.walletAddress ? `${t.walletAddress.slice(0, 6)}...${t.walletAddress.slice(-4)}` : '0x...',
      txHash: t.txHash,
      valueUsd: t.valueUsd || '0',
    }));

    // If real platform volume is thin, supplement with live BSC market
    // activity so the feed isn't empty for new deployments. This never
    // overwrites or hides real trades — it only fills remaining slots.
    if (tradeList.length < 20) {
      try {
        const tokens = await query<{ contractAddress: string; symbol: string }>(
          'SELECT contractAddress, symbol FROM Token WHERE isActive = 1 LIMIT 5'
        );
        if (tokens.length > 0) {
          const tokenAddr = tokens[0].contractAddress;
          const geckoRes = await fetch(
            `https://api.geckoterminal.com/api/v2/networks/bsc/tokens/${tokenAddr}/trades?trade_volume_in_usd_greater_than=10`,
            { next: { revalidate: 15 } }
          );
          if (geckoRes.ok) {
            const geckoData = await geckoRes.json();
            const trades = geckoData.data || [];
            for (const trade of trades.slice(0, 100 - tradeList.length)) {
              const attrs = trade.attributes || {};
              tradeList.push({
                time: attrs.block_timestamp || new Date().toISOString(),
                pair: `${tokens[0].symbol}/BNB`,
                type: attrs.kind === 'buy' ? 'buy' : 'sell',
                price: attrs.price_from_in_usd || '0',
                amount: attrs.from_token_amount || '0',
                wallet: attrs.tx_from_address ? `${attrs.tx_from_address.slice(0, 6)}...${attrs.tx_from_address.slice(-4)}` : '0x...',
                txHash: attrs.tx_hash || '',
                valueUsd: attrs.volume_in_usd || '0',
              });
            }
          }
        }
      } catch { /* external feed is best-effort, never blocks the response */ }
    }

    // Sort combined list by time, most recent first
    tradeList.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());

    return NextResponse.json({ trades: tradeList.slice(0, 100) });
  } catch (err) {
    console.error('Trades API error:', err);
    return NextResponse.json({ trades: [] });
  }
}
