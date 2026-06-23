import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { query, run, get } from '@/lib/db';
import crypto from 'crypto';

export async function GET(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const pools = await query(`
      SELECT sp.*, 
        st.name as stakeTokenName, st.symbol as stakeTokenSymbol, st.logoUrl as stakeTokenLogo,
        rt.name as rewardTokenName, rt.symbol as rewardTokenSymbol, rt.logoUrl as rewardTokenLogo
      FROM StakingPool sp
      LEFT JOIN Token st ON sp.stakeTokenId = st.id
      LEFT JOIN Token rt ON sp.rewardTokenId = rt.id
      ORDER BY sp.createdAt DESC
    `);

    return NextResponse.json({ pools });
  } catch (err) {
    console.error('[GET /api/admin/staking] Database query failed:', err);
    return NextResponse.json({ pools: [], error: 'Failed to load staking pools' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await req.json();
    const {
      name, description, stakeTokenId, rewardTokenId,
      apr, lockDuration = 0, minStake = '0', maxStake = '0',
      poolCap = '0', rewardBudget = '0', startDate, endDate,
      isActive = true, poolType = 'flexible', isFeatured = false
    } = body;

    if (!name || !stakeTokenId || !rewardTokenId || !apr) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const stakeToken = await get<{ contractAddress: string }>('SELECT contractAddress FROM Token WHERE id = ?', [stakeTokenId]);
    const rewardToken = await get<{ contractAddress: string }>('SELECT contractAddress FROM Token WHERE id = ?', [rewardTokenId]);

    if (!stakeToken || !rewardToken) {
      return NextResponse.json({ error: 'Invalid token IDs' }, { status: 400 });
    }

    const id = crypto.randomUUID();
    await run(
      `INSERT INTO StakingPool (id,name,description,stakeTokenId,rewardTokenId,stakeTokenAddr,rewardTokenAddr,
       contractAddress,apr,lockDuration,minStake,maxStake,poolCap,rewardBudget,startDate,endDate,
       isActive,isFeatured,poolType)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, name, description || null, stakeTokenId, rewardTokenId,
       stakeToken.contractAddress, rewardToken.contractAddress,
       process.env.NEXT_PUBLIC_STAKING_CONTRACT || null,
       apr, lockDuration, minStake, maxStake, poolCap, rewardBudget,
       startDate || null, endDate || null, isActive ? 1 : 0, isFeatured ? 1 : 0, poolType]
    );

    await run('INSERT INTO AuditLog (id, adminId, action, details) VALUES (?, ?, ?, ?)',
      [crypto.randomUUID(), session.id, 'STAKING_POOL_CREATE', `Created pool: ${name}`]);

    const pool = await get('SELECT * FROM StakingPool WHERE id = ?', [id]);
    return NextResponse.json({ pool }, { status: 201 });
  } catch (err) {
    console.error('[POST /api/admin/staking] Failed to create pool:', err);
    return NextResponse.json({ error: 'Failed to create staking pool' }, { status: 500 });
  }
}
