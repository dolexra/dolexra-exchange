'use client';
import { useEffect, useState } from 'react';

interface Listing {
  id: string; tokenName: string; tokenSymbol: string; network: string;
  contractAddress: string; applicantName: string; applicantEmail: string;
  package: string; listingFee: number; commissionRate: number;
  commissionAmount: number; paymentStatus: string; txHash: string;
  status: string; createdAt: string; notes: string;
  logoUrl: string; websiteUrl: string; twitterUrl: string; telegramUrl: string;
  whitepaperUrl: string; geckoTerminalUrl: string; decimals: number;
}

const STATUS_COLORS: Record<string, { bg: string; color: string }> = {
  pending:  { bg: 'rgba(255,200,0,0.12)',  color: '#ffc800' },
  approved: { bg: 'rgba(0,255,136,0.12)',  color: '#00ff88' },
  rejected: { bg: 'rgba(255,68,68,0.12)',  color: '#ff4444' },
};
const PAY_COLORS: Record<string, { bg: string; color: string }> = {
  Pending: { bg: 'rgba(255,200,0,0.12)', color: '#ffc800' },
  Paid:    { bg: 'rgba(0,255,136,0.12)', color: '#00ff88' },
};

export default function AdminPartnersPage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [total, setTotal]       = useState(0);
  const [page, setPage]         = useState(1);
  const [search, setSearch]     = useState('');
  const [statusFilter, setStatusFilter]   = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [selected, setSelected] = useState<Listing | null>(null);
  const [saving, setSaving]     = useState(false);
  const [saveMsg, setSaveMsg]   = useState('');

  // Edit form state
  const [editStatus, setEditStatus]         = useState('');
  const [editPayment, setEditPayment]       = useState('');
  const [editTxHash, setEditTxHash]         = useState('');
  const [editFee, setEditFee]               = useState('');
  const [editCommRate, setEditCommRate]     = useState('');
  const [editNotes, setEditNotes]           = useState('');

  const limit = 20;

  async function load(p = 1) {
    const sp = new URLSearchParams({ page: String(p), limit: String(limit), search, status: statusFilter, payment: paymentFilter });
    const res = await fetch(`/api/admin/listings?${sp}`);
    const data = await res.json();
    setListings(data.listings ?? []);
    setTotal(data.total ?? 0);
    setPage(p);
  }

  useEffect(() => { load(1); }, [search, statusFilter, paymentFilter]);

  function openEdit(l: Listing) {
    setSelected(l);
    setEditStatus(l.status);
    setEditPayment(l.paymentStatus);
    setEditTxHash(l.txHash ?? '');
    setEditFee(String(l.listingFee ?? 0));
    setEditCommRate(String(l.commissionRate ?? 0));
    setEditNotes(l.notes ?? '');
    setSaveMsg('');
  }

  async function save() {
    if (!selected) return;
    setSaving(true); setSaveMsg('');
    const res = await fetch(`/api/admin/listings/${selected.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: editStatus, paymentStatus: editPayment,
        txHash: editTxHash, listingFee: parseFloat(editFee) || 0,
        commissionRate: parseFloat(editCommRate) || 0, notes: editNotes,
      }),
    });
    const data = await res.json();
    setSaving(false);
    if (data.listing) {
      setSaveMsg('✓ Saved');
      setSelected(data.listing as Listing);
      load(page);
    } else { setSaveMsg('Error: ' + (data.error ?? 'Unknown')); }
  }

  async function del() {
    if (!selected || !confirm(`Delete listing for ${selected.tokenName}?`)) return;
    await fetch(`/api/admin/listings/${selected.id}`, { method: 'DELETE' });
    setSelected(null);
    load(page);
  }

  const totalPages = Math.ceil(total / limit);
  const card: React.CSSProperties = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(0,242,255,0.12)', borderRadius: '12px', padding: '1rem' };
  const inp: React.CSSProperties = { background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '8px', padding: '8px 12px', color: '#fff', outline: 'none', width: '100%', fontSize: '0.88rem', boxSizing: 'border-box' };
  const lbl: React.CSSProperties = { color: 'rgba(255,255,255,0.45)', fontSize: '0.75rem', display: 'block', marginBottom: '3px' };

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ color: '#fff', fontWeight: 800, fontSize: '1.4rem', margin: 0 }}>Partner & Listing Applications</h1>
          <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.82rem', margin: '3px 0 0' }}>{total} application{total !== 1 ? 's' : ''} total</p>
        </div>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search token, email, contract…"
          style={{ ...inp, flex: 1, minWidth: '220px' }} />
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={{ ...inp, width: 'auto', cursor: 'pointer' }}>
          <option value="">All Status</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
        <select value={paymentFilter} onChange={e => setPaymentFilter(e.target.value)} style={{ ...inp, width: 'auto', cursor: 'pointer' }}>
          <option value="">All Payments</option>
          <option value="Pending">Payment Pending</option>
          <option value="Paid">Paid</option>
        </select>
      </div>

      {/* Layout: table + edit panel */}
      <div style={{ display: 'grid', gridTemplateColumns: selected ? '1fr 380px' : '1fr', gap: '1.25rem', alignItems: 'start' }}>
        {/* Table */}
        <div className="table-responsive" style={{ border: '1px solid rgba(0,242,255,0.1)', borderRadius: '12px' }}>
          <table style={{ width: '100%', minWidth: '700px', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ background: 'rgba(0,242,255,0.05)' }}>
                {['Token', 'Applicant', 'Package', 'Fee', 'Review Status', 'Payment', 'Date', ''].map(h => (
                  <th key={h} style={{ padding: '10px 14px', textAlign: 'left', color: 'rgba(255,255,255,0.45)', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: '1px solid rgba(0,242,255,0.1)', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {listings.length === 0 && (
                <tr><td colSpan={8} style={{ padding: '2rem', textAlign: 'center', color: 'rgba(255,255,255,0.3)' }}>No listings found</td></tr>
              )}
              {listings.map(l => {
                const sc = STATUS_COLORS[l.status] ?? STATUS_COLORS.pending;
                const pc = PAY_COLORS[l.paymentStatus]   ?? PAY_COLORS.Pending;
                return (
                  <tr key={l.id} onClick={() => openEdit(l)} style={{ cursor: 'pointer', borderBottom: '1px solid rgba(255,255,255,0.04)', background: selected?.id === l.id ? 'rgba(0,242,255,0.04)' : 'transparent', transition: 'background 0.1s' }}
                    onMouseEnter={e => { if (selected?.id !== l.id) e.currentTarget.style.background = 'rgba(255,255,255,0.02)'; }}
                    onMouseLeave={e => { if (selected?.id !== l.id) e.currentTarget.style.background = 'transparent'; }}>
                    <td style={{ padding: '10px 14px' }}>
                      <div style={{ fontWeight: 600, color: '#fff' }}>{l.tokenName}</div>
                      <div style={{ color: '#00f2ff', fontSize: '0.75rem', fontFamily: 'monospace' }}>{l.tokenSymbol}</div>
                    </td>
                    <td style={{ padding: '10px 14px' }}>
                      <div style={{ color: '#fff', fontSize: '0.83rem' }}>{l.applicantName}</div>
                      <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.75rem' }}>{l.applicantEmail}</div>
                    </td>
                    <td style={{ padding: '10px 14px', color: 'rgba(255,255,255,0.7)' }}>{l.package}</td>
                    <td style={{ padding: '10px 14px', color: '#fff' }}>{l.listingFee > 0 ? `${l.listingFee} USDT` : '—'}</td>
                    <td style={{ padding: '10px 14px' }}>
                      <span style={{ ...sc, padding: '3px 10px', borderRadius: '6px', fontSize: '0.73rem', fontWeight: 700 }}>{l.status}</span>
                    </td>
                    <td style={{ padding: '10px 14px' }}>
                      <span style={{ ...pc, padding: '3px 10px', borderRadius: '6px', fontSize: '0.73rem', fontWeight: 700 }}>{l.paymentStatus}</span>
                    </td>
                    <td style={{ padding: '10px 14px', color: 'rgba(255,255,255,0.4)', fontSize: '0.78rem', whiteSpace: 'nowrap' }}>
                      {new Date(l.createdAt).toLocaleDateString()}
                    </td>
                    <td style={{ padding: '10px 14px' }}>
                      <button onClick={e => { e.stopPropagation(); openEdit(l); }}
                        style={{ background: 'rgba(0,242,255,0.08)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '6px', color: '#00f2ff', padding: '4px 10px', cursor: 'pointer', fontSize: '0.75rem' }}>
                        Edit
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Edit panel */}
        {selected && (
          <div style={{ ...card, position: 'sticky', top: '80px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ color: '#fff', fontWeight: 700 }}>{selected.tokenName} <span style={{ color: '#00f2ff', fontSize: '0.8rem' }}>({selected.tokenSymbol})</span></div>
              <button onClick={() => setSelected(null)} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.4)', cursor: 'pointer', fontSize: '1.2rem' }}>×</button>
            </div>

            {/* Token info */}
            <div style={{ background: 'rgba(0,0,0,0.2)', borderRadius: '8px', padding: '0.75rem', marginBottom: '1rem', fontSize: '0.78rem', color: 'rgba(255,255,255,0.6)' }}>
              <div style={{ display: 'flex', gap: '6px', marginBottom: '4px' }}><span style={{ color: 'rgba(255,255,255,0.35)' }}>Network:</span><span>{selected.network}</span></div>
              <div style={{ display: 'flex', gap: '6px', marginBottom: '4px', wordBreak: 'break-all' }}><span style={{ color: 'rgba(255,255,255,0.35)', flexShrink: 0 }}>Contract:</span><span style={{ fontFamily: 'monospace' }}>{selected.contractAddress}</span></div>
              <div style={{ display: 'flex', gap: '6px' }}><span style={{ color: 'rgba(255,255,255,0.35)' }}>Applicant:</span><span>{selected.applicantName} ({selected.applicantEmail})</span></div>
            </div>

            {/* Links */}
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '1rem' }}>
              {[['🌐', selected.websiteUrl], ['🐦', selected.twitterUrl], ['✈️', selected.telegramUrl], ['📄', selected.whitepaperUrl], ['🦎', selected.geckoTerminalUrl]].map(([icon, url]) =>
                url ? <a key={url as string} href={url as string} target="_blank" rel="noopener noreferrer" style={{ color: '#00f2ff', fontSize: '1.1rem', opacity: 0.8 }}>{icon as string}</a> : null
              )}
            </div>

            {/* Edit fields */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div>
                <label style={lbl}>Review Status</label>
                <select value={editStatus} onChange={e => setEditStatus(e.target.value)} style={{ ...inp, cursor: 'pointer' }}>
                  <option value="pending">Pending Review</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
              <div>
                <label style={lbl}>Payment Status</label>
                <select value={editPayment} onChange={e => setEditPayment(e.target.value)} style={{ ...inp, cursor: 'pointer' }}>
                  <option value="Pending">Pending</option>
                  <option value="Paid">Paid</option>
                </select>
              </div>
              <div>
                <label style={lbl}>Listing Fee (USDT)</label>
                <input style={inp} type="number" value={editFee} onChange={e => setEditFee(e.target.value)} placeholder="0" min={0} />
              </div>
              <div>
                <label style={lbl}>Commission Rate (%)</label>
                <input style={inp} type="number" value={editCommRate} onChange={e => setEditCommRate(e.target.value)} placeholder="0" min={0} max={100} />
              </div>
              <div>
                <label style={lbl}>Transaction Hash</label>
                <input style={{ ...inp, fontFamily: 'monospace', fontSize: '0.78rem' }} value={editTxHash} onChange={e => setEditTxHash(e.target.value)} placeholder="0x..." />
                {editTxHash && (
                  <a href={`https://bscscan.com/tx/${editTxHash}`} target="_blank" rel="noopener noreferrer"
                    style={{ color: '#00f2ff', fontSize: '0.72rem', marginTop: '3px', display: 'block' }}>
                    View on BscScan ↗
                  </a>
                )}
              </div>
              <div>
                <label style={lbl}>Admin Notes</label>
                <textarea style={{ ...inp, minHeight: '70px', resize: 'vertical' }} value={editNotes} onChange={e => setEditNotes(e.target.value)} placeholder="Internal notes…" />
              </div>
            </div>

            {saveMsg && (
              <div style={{ marginTop: '0.75rem', color: saveMsg.startsWith('✓') ? '#00ff88' : '#ff4444', fontSize: '0.82rem' }}>{saveMsg}</div>
            )}

            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem' }}>
              <button onClick={save} disabled={saving}
                style={{ flex: 1, background: '#00f2ff', color: '#05050f', border: 'none', borderRadius: '8px', padding: '9px', fontWeight: 700, cursor: saving ? 'wait' : 'pointer', fontSize: '0.88rem' }}>
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
              <button onClick={del} style={{ background: 'rgba(255,68,68,0.1)', border: '1px solid rgba(255,68,68,0.2)', color: '#ff4444', borderRadius: '8px', padding: '9px 14px', cursor: 'pointer', fontSize: '0.88rem' }}>
                Delete
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginTop: '1.5rem' }}>
          <button onClick={() => load(page - 1)} disabled={page === 1} className="btn-outline" style={{ padding: '6px 14px' }}>←</button>
          <span style={{ color: 'rgba(255,255,255,0.5)', padding: '6px 14px' }}>Page {page} of {totalPages}</span>
          <button onClick={() => load(page + 1)} disabled={page === totalPages} className="btn-outline" style={{ padding: '6px 14px' }}>→</button>
        </div>
      )}
    </div>
  );
}
