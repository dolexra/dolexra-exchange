import { NextRequest, NextResponse } from 'next/server';
import { run, get } from '@/lib/db';
import crypto from 'crypto';

// Records a completed on-chain swap so it shows up in the Live Trades feed.
// Called by SwapInterface immediately after tx.wait() resolves successfully.
// This route was referenced by the frontend but never actually existed —
// that gap was the entire root cause of "Live Trades" / "Recent Trades"
// showing empty: the Trade table was never being written to.
//
// txHash is unique — if the same hash is submitted twice (e.g. a retry
// after a slow network response) this is a no-op rather than a duplicate row.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      walletAddress, tokenInSymbol, tokenOutSymbol, tokenInAddr, tokenOutAddr,
      amountIn, amountOut, valueUsd, txHash, routeVersion,
    } = body;

    if (!walletAddress || !tokenInSymbol || !tokenOutSymbol || !amountIn || !amountOut || !txHash) {
      return NextResponse.json({ error: 'Missing required trade fields' }, { status: 400 });
    }

    const existing = await get('SELECT id FROM Trade WHERE txHash = ?', [txHash]);
    if (existing) {
      return NextResponse.json({ success: true, duplicate: true });
    }

    const id = crypto.randomUUID();
    await run(
      `INSERT INTO Trade (id, walletAddress, tokenInSymbol, tokenOutSymbol, tokenInAddr, tokenOutAddr, amountIn, amountOut, valueUsd, txHash, routeVersion)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [
        id, walletAddress, tokenInSymbol, tokenOutSymbol, tokenInAddr || null, tokenOutAddr || null,
        amountIn, amountOut, valueUsd || '0', txHash, routeVersion || 'V2',
      ]
    );

    return NextResponse.json({ success: true, id });
  } catch (err) {
    console.error('[POST /api/trades/record] Failed to save trade:', err);
    // Never let a logging failure block the swap UX — the swap itself
    // already succeeded on-chain by the time this is called.
    return NextResponse.json({ success: false, error: 'Failed to record trade' }, { status: 500 });
  }
}
