import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { get, run } from '@/lib/db';
import crypto from 'crypto';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { id } = await params;

    const body = await req.json();
    const { name, description, apr, lockDuration, minStake, maxStake, poolCap,
      rewardBudget, startDate, endDate, isActive, isPaused, isFeatured, poolType } = body;

    await run(
      `UPDATE StakingPool SET name=?,description=?,apr=?,lockDuration=?,minStake=?,maxStake=?,
       poolCap=?,rewardBudget=?,startDate=?,endDate=?,isActive=?,isPaused=?,isFeatured=?,
       poolType=?,updatedAt=datetime('now') WHERE id=?`,
      [name, description || null, apr, lockDuration, minStake, maxStake, poolCap,
       rewardBudget, startDate || null, endDate || null, isActive ? 1 : 0,
       isPaused ? 1 : 0, isFeatured ? 1 : 0, poolType, id]
    );

    await run('INSERT INTO AuditLog (id, adminId, action, details) VALUES (?, ?, ?, ?)',
      [crypto.randomUUID(), session.id, 'STAKING_POOL_EDIT', `Edited pool ID: ${id}`]);

    const pool = await get('SELECT * FROM StakingPool WHERE id = ?', [id]);
    return NextResponse.json({ pool });
  } catch (err) {
    console.error('[PUT /api/admin/staking/[id]] failed:', err);
    return NextResponse.json({ error: 'Failed to update staking pool' }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { id } = await params;

    await run('DELETE FROM StakingPool WHERE id = ?', [id]);
    await run('INSERT INTO AuditLog (id, adminId, action, details) VALUES (?, ?, ?, ?)',
      [crypto.randomUUID(), session.id, 'STAKING_POOL_DELETE', `Deleted pool ID: ${id}`]);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[DELETE /api/admin/staking/[id]] failed:', err);
    return NextResponse.json({ error: 'Failed to delete staking pool' }, { status: 500 });
  }
}
