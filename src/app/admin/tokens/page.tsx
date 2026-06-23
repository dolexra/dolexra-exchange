'use client';
import { useEffect, useState } from 'react';

interface Token {
  id: string; name: string; symbol: string; network: string;
  contractAddress: string; logoUrl?: string; decimals: number;
  isActive: number; isVerified: number; isLiquidityEnabled: number; createdAt: string;
  websiteUrl?: string; whitepaperUrl?: string; twitterUrl?: string;
  telegramUrl?: string; geckoTerminalUrl?: string;
}

const EMPTY_FORM = { name: '', symbol: '', network: 'BSC', contractAddress: '', logoUrl: '', websiteUrl: '', whitepaperUrl: '', twitterUrl: '', telegramUrl: '', geckoTerminalUrl: '', decimals: 18, isActive: true, isVerified: false };

export default function AdminTokensPage() {
  const [tokens, setTokens] = useState<Token[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editToken, setEditToken] = useState<Token | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [uploading, setUploading] = useState(false);

  useEffect(() => { load(); }, [page, search, statusFilter]);

  async function load() {
    const params = new URLSearchParams({ page: String(page), limit: '15', search, status: statusFilter });
    const res = await fetch('/api/admin/tokens?' + params);
    const data = await res.json();
    setTokens(data.tokens || []);
    setTotal(data.total || 0);
  }

  function openAdd() { setEditToken(null); setForm(EMPTY_FORM); setShowForm(true); setMsg(''); }
  function openEdit(t: Token) {
    setEditToken(t);
    setForm({ name: t.name, symbol: t.symbol, network: t.network, contractAddress: t.contractAddress, logoUrl: t.logoUrl || '', websiteUrl: t.websiteUrl || '', whitepaperUrl: t.whitepaperUrl || '', twitterUrl: t.twitterUrl || '', telegramUrl: t.telegramUrl || '', geckoTerminalUrl: t.geckoTerminalUrl || '', decimals: t.decimals, isActive: !!t.isActive, isVerified: !!t.isVerified });
    setShowForm(true); setMsg('');
  }

  async function save() {
    setSaving(true); setMsg('');
    try {
      const url = editToken ? `/api/admin/tokens/${editToken.id}` : '/api/admin/tokens';
      const method = editToken ? 'PUT' : 'POST';
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      if (res.ok) { setMsg('✓ Saved'); setShowForm(false); load(); }
      else { const d = await res.json(); setMsg('Error: ' + d.error); }
    } catch { setMsg('Network error'); }
    setSaving(false);
  }

  async function toggleActive(t: Token) {
    await fetch(`/api/admin/tokens/${t.id}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...t, isActive: !t.isActive, isVerified: !!t.isVerified }),
    });
    load();
  }

  async function toggleLiquidity(t: Token) {
    await fetch(`/api/admin/tokens/${t.id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isLiquidityEnabled: !t.isLiquidityEnabled }),
    });
    load();
  }

  async function deleteToken(t: Token) {
    if (!confirm(`Delete ${t.symbol}?`)) return;
    await fetch(`/api/admin/tokens/${t.id}`, { method: 'DELETE' });
    load();
  }

  async function uploadLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const fd = new FormData(); fd.append('file', file);
    const res = await fetch('/api/upload', { method: 'POST', body: fd });
    const data = await res.json();
    if (data.url) setForm(f => ({ ...f, logoUrl: data.url }));
    setUploading(false);
  }

  const totalPages = Math.ceil(total / 15);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ color: '#ffffff', fontSize: '1.6rem', fontWeight: 800, margin: 0 }}>Token Registry</h1>
          <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.85rem', margin: '4px 0 0' }}>{total} tokens total</p>
        </div>
        <button onClick={openAdd} className="btn-primary" style={{ padding: '10px 20px', border: 'none', cursor: 'pointer', fontWeight: 700 }}>+ Add Token</button>
      </div>

      {msg && <div style={{ marginBottom: '1rem', padding: '0.75rem', background: msg.startsWith('✓') ? 'rgba(0,255,136,0.08)' : 'rgba(255,68,68,0.08)', border: `1px solid ${msg.startsWith('✓') ? 'rgba(0,255,136,0.2)' : 'rgba(255,68,68,0.2)'}`, borderRadius: '10px', color: msg.startsWith('✓') ? '#00ff88' : '#ff4444' }}>{msg}</div>}

      {/* Filters */}
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Search tokens..."
          style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '8px', padding: '8px 14px', color: '#ffffff', outline: 'none', flex: 1, minWidth: '200px' }} />
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
          style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '8px', padding: '8px 14px', color: '#ffffff', outline: 'none' }}>
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {/* Token table */}
      <div className="table-responsive" style={{ border: '1px solid rgba(0,242,255,0.1)', borderRadius: '12px', marginBottom: '1.5rem' }}>
        <table style={{ width: '100%', minWidth: '780px', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.02)' }}>
              {['Logo', 'Token', 'Network', 'Contract', 'Decimals', 'Status', 'Liquidity', 'Actions'].map(h => (
                <th key={h} style={{ padding: '12px 14px', textAlign: 'left', color: 'rgba(255,255,255,0.5)', fontSize: '0.78rem', fontWeight: 500 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tokens.map(t => (
              <tr key={t.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                <td style={{ padding: '12px 14px' }}>
                  {t.logoUrl ? <img src={t.logoUrl} alt="" style={{ width: '28px', height: '28px', borderRadius: '50%' }} onError={e => { e.currentTarget.style.display = 'none'; }} />
                    : <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'rgba(0,242,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#00f2ff', fontSize: '0.8rem', fontWeight: 700 }}>{t.symbol[0]}</div>}
                </td>
                <td style={{ padding: '12px 14px' }}>
                  <div style={{ color: '#ffffff', fontWeight: 600 }}>{t.symbol}</div>
                  <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.75rem' }}>{t.name}</div>
                </td>
                <td style={{ padding: '12px 14px', color: 'rgba(255,255,255,0.6)', fontSize: '0.85rem' }}>{t.network}</td>
                <td style={{ padding: '12px 14px' }}>
                  <span style={{ color: 'rgba(255,255,255,0.5)', fontFamily: 'monospace', fontSize: '0.75rem' }}>
                    {t.contractAddress.slice(0, 10)}...{t.contractAddress.slice(-8)}
                  </span>
                </td>
                <td style={{ padding: '12px 14px', color: 'rgba(255,255,255,0.6)', fontSize: '0.85rem' }}>{t.decimals}</td>
                <td style={{ padding: '12px 14px' }}>
                  <span style={{ background: t.isActive ? 'rgba(0,255,136,0.15)' : 'rgba(255,68,68,0.15)', color: t.isActive ? '#00ff88' : '#ff4444', padding: '3px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 700 }}>
                    {t.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td style={{ padding: '12px 14px' }}>
                  <span style={{ background: t.isLiquidityEnabled ? 'rgba(0,242,255,0.15)' : 'rgba(255,255,255,0.06)', color: t.isLiquidityEnabled ? '#00f2ff' : 'rgba(255,255,255,0.4)', padding: '3px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 700 }}>
                    {t.isLiquidityEnabled ? '💧 Enabled' : 'Disabled'}
                  </span>
                </td>
                <td style={{ padding: '12px 14px' }}>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <button onClick={() => openEdit(t)} style={{ background: 'rgba(0,242,255,0.1)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '6px', color: '#00f2ff', padding: '4px 10px', cursor: 'pointer', fontSize: '0.75rem' }}>Edit</button>
                    <button onClick={() => toggleActive(t)} style={{ background: t.isActive ? 'rgba(255,136,0,0.1)' : 'rgba(0,255,136,0.1)', border: `1px solid ${t.isActive ? 'rgba(255,136,0,0.2)' : 'rgba(0,255,136,0.2)'}`, borderRadius: '6px', color: t.isActive ? '#ff8800' : '#00ff88', padding: '4px 10px', cursor: 'pointer', fontSize: '0.75rem' }}>
                      {t.isActive ? 'Disable' : 'Enable'}
                    </button>
                    <button onClick={() => toggleLiquidity(t)}
                      title={t.isLiquidityEnabled ? 'Remove from Liquidity provision UI' : 'Allow this token to be used in the Liquidity provision UI'}
                      style={{ background: t.isLiquidityEnabled ? 'rgba(0,242,255,0.15)' : 'rgba(255,255,255,0.06)', border: `1px solid ${t.isLiquidityEnabled ? 'rgba(0,242,255,0.4)' : 'rgba(255,255,255,0.15)'}`, borderRadius: '6px', color: t.isLiquidityEnabled ? '#00f2ff' : 'rgba(255,255,255,0.5)', padding: '4px 10px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: t.isLiquidityEnabled ? 700 : 400 }}>
                      💧 {t.isLiquidityEnabled ? 'Liquidity: On' : 'Enable for Liquidity'}
                    </button>
                    <button onClick={() => deleteToken(t)} style={{ background: 'rgba(255,68,68,0.1)', border: '1px solid rgba(255,68,68,0.2)', borderRadius: '6px', color: '#ff4444', padding: '4px 10px', cursor: 'pointer', fontSize: '0.75rem' }}>Delete</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem' }}>
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="btn-outline" style={{ padding: '6px 14px' }}>←</button>
          <span style={{ color: 'rgba(255,255,255,0.5)', padding: '6px 14px' }}>Page {page} of {totalPages}</span>
          <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="btn-outline" style={{ padding: '6px 14px' }}>→</button>
        </div>
      )}

      {/* Add/Edit form modal */}
      {showForm && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: '1rem' }}>
          <div className="admin-modal" style={{ background: '#0d0d1a', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '16px', width: '100%', maxWidth: '560px', maxHeight: '90vh', overflow: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
              <h2 style={{ color: '#ffffff', margin: 0, fontWeight: 700 }}>{editToken ? 'Edit Token' : 'Add Token'}</h2>
              <button onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', fontSize: '1.4rem', cursor: 'pointer' }}>×</button>
            </div>

            <div className="responsive-grid-2-tight">
              {[
                { key: 'name', label: 'Token Name*', placeholder: 'e.g. PancakeSwap Token' },
                { key: 'symbol', label: 'Symbol*', placeholder: 'e.g. CAKE' },
                { key: 'network', label: 'Network', placeholder: 'BSC' },
                { key: 'decimals', label: 'Decimals', placeholder: '18', type: 'number' },
              ].map(f => (
                <div key={f.key}>
                  <label style={{ display: 'block', color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem', marginBottom: '4px' }}>{f.label}</label>
                  <input type={f.type || 'text'} value={(form as Record<string, unknown>)[f.key] as string} onChange={e => setForm(p => ({ ...p, [f.key]: f.type === 'number' ? parseInt(e.target.value) : e.target.value }))} placeholder={f.placeholder}
                    style={{ width: '100%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '8px', padding: '8px 12px', color: '#ffffff', outline: 'none', boxSizing: 'border-box' }} />
                </div>
              ))}
            </div>

            <div style={{ marginTop: '1rem' }}>
              <label style={{ display: 'block', color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem', marginBottom: '4px' }}>Contract Address*</label>
              <input value={form.contractAddress} onChange={e => setForm(p => ({ ...p, contractAddress: e.target.value }))} placeholder="0x..."
                style={{ width: '100%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '8px', padding: '8px 12px', color: '#ffffff', outline: 'none', fontFamily: 'monospace', boxSizing: 'border-box' }} />
            </div>

            {/* Logo */}
            <div style={{ marginTop: '1rem' }}>
              <label style={{ display: 'block', color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem', marginBottom: '4px' }}>Logo</label>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input value={form.logoUrl} onChange={e => setForm(p => ({ ...p, logoUrl: e.target.value }))} placeholder="https://... or upload below"
                  style={{ flex: 1, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '8px', padding: '8px 12px', color: '#ffffff', outline: 'none' }} />
                {form.logoUrl && <img src={form.logoUrl} alt="" style={{ width: '32px', height: '32px', borderRadius: '50%' }} onError={e => { e.currentTarget.style.display = 'none'; }} />}
              </div>
              <div style={{ marginTop: '6px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <label style={{ background: 'rgba(0,242,255,0.1)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '8px', padding: '6px 14px', color: '#00f2ff', cursor: 'pointer', fontSize: '0.82rem' }}>
                  {uploading ? 'Uploading...' : '📁 Upload Logo'}
                  <input type="file" accept="image/*" onChange={uploadLogo} style={{ display: 'none' }} />
                </label>
                <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.75rem' }}>PNG, JPG, SVG, WebP (max 2MB)</span>
              </div>
            </div>

            {/* URLs */}
            <div className="responsive-grid-2-tight" style={{ marginTop: '1rem' }}>
              {[
                { key: 'websiteUrl', label: 'Website URL' },
                { key: 'whitepaperUrl', label: 'Whitepaper URL' },
                { key: 'twitterUrl', label: 'Twitter/X URL' },
                { key: 'telegramUrl', label: 'Telegram URL' },
              ].map(f => (
                <div key={f.key}>
                  <label style={{ display: 'block', color: 'rgba(255,255,255,0.6)', fontSize: '0.78rem', marginBottom: '4px' }}>{f.label}</label>
                  <input value={(form as Record<string, unknown>)[f.key] as string} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))} placeholder="https://..."
                    style={{ width: '100%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '8px', padding: '7px 10px', color: '#ffffff', outline: 'none', fontSize: '0.85rem', boxSizing: 'border-box' }} />
                </div>
              ))}
            </div>

            <div style={{ marginTop: '1rem' }}>
              <label style={{ display: 'block', color: 'rgba(255,255,255,0.6)', fontSize: '0.78rem', marginBottom: '4px' }}>GeckoTerminal API URL (Optional)</label>
              <input value={form.geckoTerminalUrl} onChange={e => setForm(p => ({ ...p, geckoTerminalUrl: e.target.value }))} placeholder="https://api.geckoterminal.com/..."
                style={{ width: '100%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '8px', padding: '8px 12px', color: '#ffffff', outline: 'none', boxSizing: 'border-box' }} />
            </div>

            {/* Checkboxes */}
            <div style={{ display: 'flex', gap: '1.5rem', marginTop: '1.25rem', flexWrap: 'wrap' }}>
              {[
                { key: 'isActive', label: 'Active (visible in Swap)' },
                { key: 'isVerified', label: 'Verified' },
              ].map(cb => (
                <label key={cb.key} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={(form as Record<string, unknown>)[cb.key] as boolean} onChange={e => setForm(p => ({ ...p, [cb.key]: e.target.checked }))}
                    style={{ width: '16px', height: '16px', accentColor: '#00f2ff' }} />
                  <span style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.85rem' }}>{cb.label}</span>
                </label>
              ))}
            </div>

            {msg && <div style={{ marginTop: '1rem', color: msg.startsWith('✓') ? '#00ff88' : '#ff4444', fontSize: '0.85rem' }}>{msg}</div>}

            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem' }}>
              <button onClick={save} disabled={saving} className="btn-primary" style={{ flex: 1, padding: '12px', border: 'none', cursor: 'pointer', fontWeight: 700 }}>
                {saving ? 'Saving...' : editToken ? 'Update Token' : 'Add Token'}
              </button>
              <button onClick={() => setShowForm(false)} className="btn-outline" style={{ padding: '12px 20px', cursor: 'pointer' }}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
