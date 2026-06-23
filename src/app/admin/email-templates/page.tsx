'use client';
import { useEffect, useState } from 'react';

interface Templates { [key: string]: string }

const TEMPLATE_META = [
  { key: 'listing_autoreply_subject', label: 'Auto-Reply Subject', type: 'input', hint: 'Sent to applicant. Supports: {{tokenName}}, {{tokenSymbol}}, {{applicantName}}' },
  { key: 'listing_autoreply_body',    label: 'Auto-Reply Body',    type: 'textarea', hint: 'Supports: {{applicantName}}, {{tokenName}}, {{tokenSymbol}}, {{network}}, {{contractAddress}}, {{package}}, {{listingFee}}' },
  { key: 'listing_admin_subject',     label: 'Admin Notification Subject', type: 'input', hint: 'Sent to Listing@dolexra.com. Supports same variables.' },
  { key: 'listing_admin_body',        label: 'Admin Notification Body', type: 'textarea', hint: 'Full details email sent to admin on each new listing submission.' },
];

export default function EmailTemplatesPage() {
  const [templates, setTemplates] = useState<Templates>({});
  const [loading, setLoading]     = useState(true);
  const [saving, setSaving]       = useState(false);
  const [msg, setMsg]             = useState('');

  useEffect(() => {
    fetch('/api/admin/settings/email-templates')
      .then(r => r.json())
      .then(data => { setTemplates(data.templates ?? {}); setLoading(false); });
  }, []);

  async function save() {
    setSaving(true); setMsg('');
    const res = await fetch('/api/admin/settings/email-templates', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(templates),
    });
    const data = await res.json();
    setSaving(false);
    setMsg(data.success ? '✓ Templates saved successfully.' : 'Error: ' + (data.error ?? 'Unknown'));
  }

  const inp: React.CSSProperties = { background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '8px', padding: '10px 14px', color: '#fff', outline: 'none', width: '100%', fontSize: '0.88rem', boxSizing: 'border-box' };
  const card: React.CSSProperties = { background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(0,242,255,0.1)', borderRadius: '12px', padding: '1.5rem', marginBottom: '1.25rem' };

  if (loading) return <div style={{ color: '#00f2ff', padding: '2rem' }}>Loading…</div>;

  return (
    <div style={{ maxWidth: '800px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ color: '#fff', fontWeight: 800, fontSize: '1.4rem', margin: 0 }}>Email Template Manager</h1>
          <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.82rem', margin: '3px 0 0' }}>Edit the subject and body of all automated emails</p>
        </div>
        <button onClick={save} disabled={saving}
          style={{ background: '#00f2ff', color: '#05050f', border: 'none', borderRadius: '8px', padding: '10px 22px', fontWeight: 700, cursor: saving ? 'wait' : 'pointer' }}>
          {saving ? 'Saving…' : 'Save All Templates'}
        </button>
      </div>

      {msg && (
        <div style={{ marginBottom: '1.25rem', padding: '0.75rem 1rem', background: msg.startsWith('✓') ? 'rgba(0,255,136,0.08)' : 'rgba(255,68,68,0.08)', border: `1px solid ${msg.startsWith('✓') ? 'rgba(0,255,136,0.25)' : 'rgba(255,68,68,0.25)'}`, borderRadius: '8px', color: msg.startsWith('✓') ? '#00ff88' : '#ff4444', fontSize: '0.88rem' }}>
          {msg}
        </div>
      )}

      {/* Variable reference */}
      <div style={{ background: 'rgba(0,242,255,0.04)', border: '1px solid rgba(0,242,255,0.15)', borderRadius: '10px', padding: '0.875rem 1rem', marginBottom: '1.5rem' }}>
        <div style={{ color: '#00f2ff', fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.5rem' }}>Available Template Variables</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          {['{{applicantName}}','{{applicantEmail}}','{{tokenName}}','{{tokenSymbol}}','{{network}}','{{contractAddress}}','{{package}}','{{listingFee}}'].map(v => (
            <code key={v} style={{ background: 'rgba(0,242,255,0.08)', border: '1px solid rgba(0,242,255,0.15)', borderRadius: '4px', padding: '2px 8px', color: '#00f2ff', fontSize: '0.78rem' }}>{v}</code>
          ))}
        </div>
      </div>

      {TEMPLATE_META.map(({ key, label, type, hint }) => (
        <div key={key} style={card}>
          <div style={{ color: '#fff', fontWeight: 600, marginBottom: '4px', fontSize: '0.92rem' }}>{label}</div>
          <div style={{ color: 'rgba(255,255,255,0.35)', fontSize: '0.75rem', marginBottom: '0.75rem' }}>{hint}</div>
          {type === 'input' ? (
            <input style={inp} value={templates[key] ?? ''} onChange={e => setTemplates(t => ({ ...t, [key]: e.target.value }))} />
          ) : (
            <textarea style={{ ...inp, minHeight: '160px', resize: 'vertical', lineHeight: 1.6, fontFamily: 'monospace' }} value={templates[key] ?? ''} onChange={e => setTemplates(t => ({ ...t, [key]: e.target.value }))} />
          )}
        </div>
      ))}
    </div>
  );
}
