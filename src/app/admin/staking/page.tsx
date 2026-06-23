'use client';
import { useEffect, useState } from 'react';

interface Pool {
  id: string; name: string; description?: string; stakeTokenId: string; rewardTokenId: string;
  stakeTokenSymbol?: string; rewardTokenSymbol?: string; stakeTokenLogo?: string;
  apr: number; lockDuration: number; isActive: number; isPaused: number; isFeatured: number;
  poolType: string; rewardBudget: string; startDate?: string; endDate?: string;
}

interface Token { id: string; symbol: string; name: string; logoUrl?: string; }

const EMPTY = { name: '', description: '', stakeTokenId: '', rewardTokenId: '', apr: 10, lockDuration: 0, minStake: '0', maxStake: '0', poolCap: '0', rewardBudget: '0', startDate: '', endDate: '', isActive: true, poolType: 'flexible', isFeatured: false };

export default function AdminStakingPage() {
  const [pools, setPools] = useState<Pool[]>([]);
  const [tokens, setTokens] = useState<Token[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editPool, setEditPool] = useState<Pool | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => { loadPools(); loadTokens(); }, []);

  async function loadPools() {
    const res = await fetch('/api/admin/staking');
    const data = await res.json();
    setPools(data.pools || []);
  }

  async function loadTokens() {
    const res = await fetch('/api/tokens');
    const data = await res.json();
    setTokens(data.tokens || []);
  }

  function openAdd() { setEditPool(null); setForm(EMPTY); setShowForm(true); setMsg(''); }

  function openEdit(p: Pool) {
    setEditPool(p);
    setForm({ name: p.name, description: p.description || '', stakeTokenId: p.stakeTokenId, rewardTokenId: p.rewardTokenId, apr: p.apr, lockDuration: p.lockDuration, minStake: '0', maxStake: '0', poolCap: '0', rewardBudget: p.rewardBudget, startDate: p.startDate || '', endDate: p.endDate || '', isActive: !!p.isActive, poolType: p.poolType, isFeatured: !!p.isFeatured });
    setShowForm(true); setMsg('');
  }

  async function save() {
    setSaving(true); setMsg('');
    try {
      const url = editPool ? `/api/admin/staking/${editPool.id}` : '/api/admin/staking';
      const method = editPool ? 'PUT' : 'POST';
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, isPaused: false }) });
      if (res.ok) { setMsg('✓ Saved'); setShowForm(false); loadPools(); }
      else { const d = await res.json(); setMsg('Error: ' + d.error); }
    } catch { setMsg('Network error'); }
    setSaving(false);
  }

  async function togglePause(p: Pool) {
    await fetch(`/api/admin/staking/${p.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...p, isPaused: !p.isPaused, isActive: !!p.isActive, isFeatured: !!p.isFeatured }) });
    loadPools();
  }

  async function deletePool(p: Pool) {
    if (!confirm(`Delete pool "${p.name}"?`)) return;
    await fetch(`/api/admin/staking/${p.id}`, { method: 'DELETE' });
    loadPools();
  }

  const F = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div>
      <label style={{ display: 'block', color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem', marginBottom: '4px' }}>{label}</label>
      {children}
    </div>
  );
  const inputStyle = { width: '100%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '8px', padding: '8px 12px', color: '#ffffff', outline: 'none', boxSizing: 'border-box' as const };
  const selectStyle = { ...inputStyle };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <div>
          <h1 style={{ color: '#ffffff', fontSize: '1.6rem', fontWeight: 800, margin: 0 }}>Staking Pools</h1>
          <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.85rem', margin: '4px 0 0' }}>{pools.length} pools</p>
        </div>
        <button onClick={openAdd} className="btn-primary" style={{ padding: '10px 20px', border: 'none', cursor: 'pointer', fontWeight: 700 }}>+ Create Pool</button>
      </div>

      {msg && !showForm && <div style={{ marginBottom: '1rem', padding: '0.75rem', background: 'rgba(0,255,136,0.08)', border: '1px solid rgba(0,255,136,0.2)', borderRadius: '10px', color: '#00ff88' }}>{msg}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1rem' }}>
        {pools.length === 0 && (
          <div style={{ gridColumn: '1/-1', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(0,242,255,0.1)', borderRadius: '16px', padding: '3rem', textAlign: 'center', color: 'rgba(255,255,255,0.4)' }}>
            No staking pools yet. Create one above.
          </div>
        )}
        {pools.map(p => (
          <div key={p.id} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(0,242,255,0.1)', borderRadius: '16px', padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {p.stakeTokenLogo && <img src={p.stakeTokenLogo} alt="" style={{ width: '28px', height: '28px', borderRadius: '50%' }} onError={e => { e.currentTarget.style.display = 'none'; }} />}
                <div>
                  <div style={{ color: '#ffffff', fontWeight: 700 }}>{p.name}</div>
                  <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.75rem' }}>Stake {p.stakeTokenSymbol} → Earn {p.rewardTokenSymbol}</div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {p.isFeatured ? <span style={{ background: 'rgba(0,242,255,0.15)', color: '#00f2ff', fontSize: '0.65rem', padding: '2px 8px', borderRadius: '4px' }}>Featured</span> : null}
                <span style={{ background: p.isActive && !p.isPaused ? 'rgba(0,255,136,0.15)' : 'rgba(255,136,0,0.15)', color: p.isActive && !p.isPaused ? '#00ff88' : '#ff8800', fontSize: '0.65rem', padding: '2px 8px', borderRadius: '4px' }}>
                  {p.isPaused ? 'Paused' : p.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '1rem', fontSize: '0.82rem' }}>
              {[
                ['APR', p.apr + '%'],
                ['Type', p.poolType],
                ['Lock', p.lockDuration ? p.lockDuration + ' days' : 'Flexible'],
                ['Reward Budget', p.rewardBudget],
              ].map(([k, v]) => (
                <div key={k} style={{ background: 'rgba(0,242,255,0.04)', borderRadius: '8px', padding: '6px 10px' }}>
                  <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.7rem' }}>{k}</div>
                  <div style={{ color: '#ffffff', fontWeight: 600 }}>{v}</div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '6px' }}>
              <button onClick={() => openEdit(p)} style={{ flex: 1, background: 'rgba(0,242,255,0.1)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '8px', color: '#00f2ff', padding: '8px', cursor: 'pointer', fontSize: '0.82rem', fontWeight: 600 }}>Edit</button>
              <button onClick={() => togglePause(p)} style={{ flex: 1, background: p.isPaused ? 'rgba(0,255,136,0.1)' : 'rgba(255,136,0,0.1)', border: `1px solid ${p.isPaused ? 'rgba(0,255,136,0.2)' : 'rgba(255,136,0,0.2)'}`, borderRadius: '8px', color: p.isPaused ? '#00ff88' : '#ff8800', padding: '8px', cursor: 'pointer', fontSize: '0.82rem', fontWeight: 600 }}>
                {p.isPaused ? 'Resume' : 'Pause'}
              </button>
              <button onClick={() => deletePool(p)} style={{ background: 'rgba(255,68,68,0.1)', border: '1px solid rgba(255,68,68,0.2)', borderRadius: '8px', color: '#ff4444', padding: '8px 12px', cursor: 'pointer', fontSize: '0.82rem' }}>Delete</button>
            </div>
          </div>
        ))}
      </div>

      {showForm && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: '1rem' }}>
          <div style={{ background: '#0d0d1a', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '16px', width: '100%', maxWidth: '540px', maxHeight: '90vh', overflow: 'auto', padding: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
              <h2 style={{ color: '#ffffff', margin: 0, fontWeight: 700 }}>{editPool ? 'Edit Pool' : 'Create Staking Pool'}</h2>
              <button onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', fontSize: '1.4rem', cursor: 'pointer' }}>×</button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <F label="Pool Name*">
                <input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="e.g. DOLX 30-Day Staking" style={inputStyle} />
              </F>
              <F label="Description">
                <input value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} placeholder="Optional description" style={inputStyle} />
              </F>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <F label="Stake Token*">
                  <select value={form.stakeTokenId} onChange={e => setForm(p => ({ ...p, stakeTokenId: e.target.value }))} style={selectStyle}>
                    <option value="">Select token</option>
                    {tokens.map(t => <option key={t.id} value={t.id}>{t.symbol} - {t.name}</option>)}
                  </select>
                </F>
                <F label="Reward Token*">
                  <select value={form.rewardTokenId} onChange={e => setForm(p => ({ ...p, rewardTokenId: e.target.value }))} style={selectStyle}>
                    <option value="">Select token</option>
                    {tokens.map(t => <option key={t.id} value={t.id}>{t.symbol} - {t.name}</option>)}
                  </select>
                </F>
                <F label="APR % *">
                  <input type="number" value={form.apr} onChange={e => setForm(p => ({ ...p, apr: parseFloat(e.target.value) || 0 }))} placeholder="10" style={inputStyle} />
                </F>
                <F label="Pool Type">
                  <select value={form.poolType} onChange={e => setForm(p => ({ ...p, poolType: e.target.value }))} style={selectStyle}>
                    <option value="flexible">Flexible</option>
                    <option value="locked">Locked</option>
                  </select>
                </F>
                <F label="Lock Duration (days)">
                  <input type="number" value={form.lockDuration} onChange={e => setForm(p => ({ ...p, lockDuration: parseInt(e.target.value) || 0 }))} placeholder="0" style={inputStyle} />
                </F>
                <F label="Reward Budget">
                  <input value={form.rewardBudget} onChange={e => setForm(p => ({ ...p, rewardBudget: e.target.value }))} placeholder="e.g. 100000" style={inputStyle} />
                </F>
                <F label="Start Date">
                  <input type="datetime-local" value={form.startDate} onChange={e => setForm(p => ({ ...p, startDate: e.target.value }))} style={inputStyle} />
                </F>
                <F label="End Date">
                  <input type="datetime-local" value={form.endDate} onChange={e => setForm(p => ({ ...p, endDate: e.target.value }))} style={inputStyle} />
                </F>
              </div>

              <div style={{ display: 'flex', gap: '2rem' }}>
                {[{ key: 'isActive', label: 'Active' }, { key: 'isFeatured', label: 'Featured' }].map(cb => (
                  <label key={cb.key} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                    <input type="checkbox" checked={(form as Record<string, unknown>)[cb.key] as boolean} onChange={e => setForm(p => ({ ...p, [cb.key]: e.target.checked }))} style={{ accentColor: '#00f2ff' }} />
                    <span style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.85rem' }}>{cb.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {msg && <div style={{ marginTop: '1rem', color: msg.startsWith('✓') ? '#00ff88' : '#ff4444', fontSize: '0.85rem' }}>{msg}</div>}

            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem' }}>
              <button onClick={save} disabled={saving} className="btn-primary" style={{ flex: 1, padding: '12px', border: 'none', cursor: 'pointer', fontWeight: 700 }}>
                {saving ? 'Saving...' : editPool ? 'Update Pool' : 'Create Pool'}
              </button>
              <button onClick={() => setShowForm(false)} className="btn-outline" style={{ padding: '12px 20px', cursor: 'pointer' }}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
