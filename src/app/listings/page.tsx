'use client';
import { useState } from 'react';

const NETWORKS = ['BSC', 'Ethereum', 'Polygon', 'Avalanche', 'Arbitrum', 'Solana', 'Other'];
const PACKAGES = [
  { id: 'Standard', label: 'Standard', price: 'Contact for pricing', desc: 'Basic token listing with logo and links' },
  { id: 'Promo', label: 'Promo', price: 'Contact for pricing', desc: 'Featured placement + enhanced visibility' },
];

const EMPTY = {
  applicantName: '', applicantEmail: '', tokenName: '', tokenSymbol: '',
  network: 'BSC', contractAddress: '', decimals: '18',
  logoUrl: '', websiteUrl: '', whitepaperUrl: '', twitterUrl: '',
  telegramUrl: '', geckoTerminalUrl: '',
  package: 'Standard', listingFee: '', notes: '',
};

type Status = 'idle' | 'loading' | 'success' | 'error';

const inp: React.CSSProperties = {
  width: '100%', background: 'rgba(255,255,255,0.06)',
  border: '1px solid rgba(0,242,255,0.2)', borderRadius: '8px',
  padding: '11px 14px', color: '#fff', outline: 'none', fontSize: '0.9rem', boxSizing: 'border-box',
};
const lbl: React.CSSProperties = { display: 'block', color: 'rgba(255,255,255,0.55)', fontSize: '0.78rem', marginBottom: '5px', fontWeight: 500 };
const sect: React.CSSProperties = { background: 'rgba(0,242,255,0.03)', border: '1px solid rgba(0,242,255,0.12)', borderRadius: '14px', padding: '1.5rem', marginBottom: '1.25rem' };
const sectTitle: React.CSSProperties = { color: '#00f2ff', fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '1rem' };

export default function ListingsPage() {
  const [form, setForm] = useState({ ...EMPTY });
  const [status, setStatus] = useState<Status>('idle');
  const [msg, setMsg] = useState('');

  function set(k: string, v: string) { setForm(f => ({ ...f, [k]: v })); }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (status === 'loading') return;
    setStatus('loading'); setMsg('');
    try {
      const res = await fetch('/api/listings', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, decimals: parseInt(form.decimals) || 18, listingFee: parseFloat(form.listingFee) || 0 }),
      });
      const data = await res.json();
      if (data.success) { setStatus('success'); setMsg(data.message ?? 'Application submitted!'); setForm({ ...EMPTY }); }
      else { setStatus('error'); setMsg(data.error ?? 'Submission failed.'); }
    } catch { setStatus('error'); setMsg('Network error. Please try again.'); }
  }

  return (
    <div style={{ minHeight: '100vh', background: '#05050f' }}>
      {/* Hero */}
      <div style={{ background: 'linear-gradient(135deg, rgba(0,242,255,0.06) 0%, transparent 60%)', borderBottom: '1px solid rgba(0,242,255,0.1)', padding: '3rem 1rem 2.5rem' }}>
        <div style={{ maxWidth: '780px', margin: '0 auto', textAlign: 'center' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: 'rgba(0,242,255,0.08)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '20px', padding: '5px 16px', marginBottom: '1.25rem' }}>
            <span style={{ width: '7px', height: '7px', background: '#00f2ff', borderRadius: '50%', boxShadow: '0 0 8px #00f2ff' }} />
            <span style={{ color: '#00f2ff', fontSize: '0.78rem', fontWeight: 600 }}>BSC DeFi Exchange</span>
          </div>
          <h1 style={{ fontSize: 'clamp(1.8rem, 4vw, 2.8rem)', fontWeight: 900, color: '#fff', margin: '0 0 1rem', lineHeight: 1.1 }}>
            List Your Token on<br /><span style={{ color: '#00f2ff' }}>Dolexra Exchange</span>
          </h1>
          <p style={{ color: 'rgba(255,255,255,0.55)', fontSize: '1rem', maxWidth: '540px', margin: '0 auto 1.5rem', lineHeight: 1.65 }}>
            Reach thousands of active BSC traders. Complete the form below and our team will review your application within 2–3 business days.
          </p>
          <div style={{ display: 'flex', gap: '1.5rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            {[['🔒', 'Verified Listings'], ['⚡', 'Fast Review'], ['💧', 'Liquidity Support'], ['📊', 'Analytics Dashboard']].map(([icon, label]) => (
              <div key={label as string} style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'rgba(255,255,255,0.6)', fontSize: '0.83rem' }}>
                <span>{icon as string}</span><span>{label as string}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Form */}
      <div style={{ maxWidth: '780px', margin: '0 auto', padding: '2.5rem 1rem 4rem' }}>
        {status === 'success' ? (
          <div style={{ background: 'rgba(0,255,136,0.06)', border: '1px solid rgba(0,255,136,0.25)', borderRadius: '16px', padding: '2.5rem', textAlign: 'center' }}>
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>✅</div>
            <h2 style={{ color: '#00ff88', fontWeight: 700, marginBottom: '0.75rem' }}>Application Received!</h2>
            <p style={{ color: 'rgba(255,255,255,0.65)', lineHeight: 1.65, marginBottom: '1.5rem' }}>{msg}</p>
            <button onClick={() => setStatus('idle')} style={{ background: '#00f2ff', color: '#05050f', border: 'none', borderRadius: '8px', padding: '10px 24px', fontWeight: 700, cursor: 'pointer' }}>Submit Another</button>
          </div>
        ) : (
          <form onSubmit={submit}>
            {/* Applicant */}
            <div style={sect}>
              <div style={sectTitle}>👤 Applicant Details</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={lbl}>Full Name *</label>
                  <input style={inp} required value={form.applicantName} onChange={e => set('applicantName', e.target.value)} placeholder="Alice Smith" />
                </div>
                <div>
                  <label style={lbl}>Email Address *</label>
                  <input style={inp} type="email" required value={form.applicantEmail} onChange={e => set('applicantEmail', e.target.value)} placeholder="you@example.com" />
                </div>
              </div>
            </div>

            {/* Token basics */}
            <div style={sect}>
              <div style={sectTitle}>🪙 Token Information</div>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <div>
                  <label style={lbl}>Token Name *</label>
                  <input style={inp} required value={form.tokenName} onChange={e => set('tokenName', e.target.value)} placeholder="My Token" />
                </div>
                <div>
                  <label style={lbl}>Symbol *</label>
                  <input style={inp} required value={form.tokenSymbol} onChange={e => set('tokenSymbol', e.target.value.toUpperCase())} placeholder="MTK" maxLength={12} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <div>
                  <label style={lbl}>Network *</label>
                  <select style={{ ...inp, cursor: 'pointer' }} value={form.network} onChange={e => set('network', e.target.value)}>
                    {NETWORKS.map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
                <div>
                  <label style={lbl}>Decimals</label>
                  <input style={inp} type="number" value={form.decimals} onChange={e => set('decimals', e.target.value)} placeholder="18" min={0} max={18} />
                </div>
              </div>
              <div>
                <label style={lbl}>Contract Address *</label>
                <input style={{ ...inp, fontFamily: 'monospace', fontSize: '0.83rem' }} required value={form.contractAddress} onChange={e => set('contractAddress', e.target.value)} placeholder="0x..." />
              </div>
            </div>

            {/* Media & links */}
            <div style={sect}>
              <div style={sectTitle}>🔗 Logo & Links</div>
              <div style={{ marginBottom: '1rem' }}>
                <label style={lbl}>Logo URL</label>
                <input style={inp} type="url" value={form.logoUrl} onChange={e => set('logoUrl', e.target.value)} placeholder="https://..." />
                <div style={{ color: 'rgba(255,255,255,0.35)', fontSize: '0.75rem', marginTop: '4px' }}>PNG or SVG recommended. Alternatively upload in Admin after approval.</div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                {[
                  ['websiteUrl', 'Website URL', 'https://mytoken.io'],
                  ['whitepaperUrl', 'Whitepaper URL', 'https://mytoken.io/whitepaper.pdf'],
                  ['twitterUrl', 'Twitter / X URL', 'https://x.com/mytoken'],
                  ['telegramUrl', 'Telegram URL', 'https://t.me/mytoken'],
                  ['geckoTerminalUrl', 'GeckoTerminal URL (Optional)', 'https://www.geckoterminal.com/bsc/pools/0x...'],
                ].map(([key, label, ph]) => (
                  <div key={key as string}>
                    <label style={lbl}>{label as string}</label>
                    <input style={inp} type="url" value={(form as Record<string, string>)[key as string]} onChange={e => set(key as string, e.target.value)} placeholder={ph as string} />
                  </div>
                ))}
              </div>
            </div>

            {/* Package */}
            <div style={sect}>
              <div style={sectTitle}>📦 Listing Package</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                {PACKAGES.map(p => (
                  <button key={p.id} type="button" onClick={() => set('package', p.id)}
                    style={{ background: form.package === p.id ? 'rgba(0,242,255,0.1)' : 'rgba(255,255,255,0.03)', border: form.package === p.id ? '2px solid #00f2ff' : '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', padding: '1.25rem', cursor: 'pointer', textAlign: 'left', transition: 'all 0.15s' }}>
                    <div style={{ color: form.package === p.id ? '#00f2ff' : '#fff', fontWeight: 700, marginBottom: '4px' }}>{p.label}</div>
                    <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.8rem', marginBottom: '6px' }}>{p.desc}</div>
                    <div style={{ color: '#00f2ff', fontSize: '0.78rem', fontWeight: 600 }}>{p.price}</div>
                  </button>
                ))}
              </div>
              <div>
                <label style={lbl}>Additional Notes</label>
                <textarea style={{ ...inp, minHeight: '80px', resize: 'vertical' }} value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Any additional information about your project…" />
              </div>
            </div>

            {/* Error */}
            {status === 'error' && (
              <div style={{ background: 'rgba(255,68,68,0.08)', border: '1px solid rgba(255,68,68,0.25)', borderRadius: '10px', padding: '0.875rem 1rem', marginBottom: '1.25rem', color: '#ff4444', fontSize: '0.88rem' }}>
                {msg}
              </div>
            )}

            {/* Submit */}
            <button type="submit" disabled={status === 'loading'}
              style={{ width: '100%', padding: '15px', background: status === 'loading' ? 'rgba(0,242,255,0.4)' : '#00f2ff', color: '#05050f', border: 'none', borderRadius: '12px', fontWeight: 800, fontSize: '1rem', cursor: status === 'loading' ? 'wait' : 'pointer', letterSpacing: '0.02em', transition: 'all 0.2s' }}>
              {status === 'loading' ? '⏳ Submitting Application…' : '🚀 Submit Listing Application'}
            </button>
            <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.75rem', textAlign: 'center', marginTop: '0.875rem' }}>
              By submitting you agree to our listing terms. A confirmation email will be sent to your address.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
