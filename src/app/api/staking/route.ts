import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET() {
  try {
    const pools = await query(`
      SELECT sp.*, 
        st.name as stakeTokenName, st.symbol as stakeTokenSymbol, 
        st.logoUrl as stakeTokenLogo, st.decimals as stakeTokenDecimals,
        rt.name as rewardTokenName, rt.symbol as rewardTokenSymbol, 
        rt.logoUrl as rewardTokenLogo, rt.decimals as rewardTokenDecimals
      FROM StakingPool sp
      LEFT JOIN Token st ON sp.stakeTokenId = st.id
      LEFT JOIN Token rt ON sp.rewardTokenId = rt.id
      WHERE sp.isActive = 1 AND sp.isPaused = 0
      ORDER BY sp.isFeatured DESC, sp.apr DESC
    `);

    return NextResponse.json({ pools });
  } catch (err) {
    console.error('[GET /api/staking] Database query failed:', err);
    return NextResponse.json({ pools: [], error: 'Failed to load staking pools' }, { status: 500 });
  }
}
