'use client';
import { useEffect, useState } from 'react';

interface Page { slug: string; title: string; content: string; updatedAt: string }

const PAGE_META = [
  { slug: 'support', label: '🛟 Support Page', desc: 'Help & support information' },
  { slug: 'faq',     label: '❓ FAQ Page',     desc: 'Frequently asked questions' },
  { slug: 'contact', label: '📬 Contact Page', desc: 'Contact details and form info' },
];

export default function AdminContentPage() {
  const [pages, setPages]       = useState<Page[]>([]);
  const [active, setActive]     = useState('support');
  const [title, setTitle]       = useState('');
  const [content, setContent]   = useState('');
  const [saving, setSaving]     = useState(false);
  const [msg, setMsg]           = useState('');
  const [preview, setPreview]   = useState(false);

  useEffect(() => {
    fetch('/api/admin/settings/content')
      .then(r => r.json())
      .then(data => setPages(data.pages ?? []));
  }, []);

  useEffect(() => {
    const p = pages.find(p => p.slug === active);
    setTitle(p?.title ?? PAGE_META.find(m => m.slug === active)?.label ?? active);
    setContent(p?.content ?? '');
    setMsg('');
  }, [active, pages]);

  async function save() {
    setSaving(true); setMsg('');
    const res = await fetch('/api/admin/settings/content', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug: active, title, content }),
    });
    const data = await res.json();
    setSaving(false);
    if (data.success) {
      setMsg('✓ Saved successfully.');
      setPages(prev => {
        const idx = prev.findIndex(p => p.slug === active);
        const updated = { slug: active, title, content, updatedAt: new Date().toISOString() };
        if (idx >= 0) { const next = [...prev]; next[idx] = updated; return next; }
        return [...prev, updated];
      });
    } else { setMsg('Error: ' + (data.error ?? 'Unknown')); }
  }

  const inp: React.CSSProperties = { background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '8px', padding: '10px 14px', color: '#fff', outline: 'none', width: '100%', fontSize: '0.88rem', boxSizing: 'border-box' };

  return (
    <div style={{ maxWidth: '900px' }}>
      <div style={{ marginBottom: '1.5rem' }}>
        <h1 style={{ color: '#fff', fontWeight: 800, fontSize: '1.4rem', margin: '0 0 4px' }}>Content Manager</h1>
        <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.82rem', margin: 0 }}>Edit the Support, FAQ, and Contact pages. Supports Markdown formatting.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: '1.25rem' }}>
        {/* Page selector */}
        <div>
          {PAGE_META.map(m => (
            <button key={m.slug} onClick={() => setActive(m.slug)}
              style={{ width: '100%', textAlign: 'left', padding: '0.875rem 1rem', background: active === m.slug ? 'rgba(0,242,255,0.08)' : 'transparent', border: active === m.slug ? '1px solid rgba(0,242,255,0.3)' : '1px solid transparent', borderRadius: '10px', cursor: 'pointer', marginBottom: '6px', transition: 'all 0.15s' }}>
              <div style={{ color: active === m.slug ? '#00f2ff' : '#fff', fontWeight: 600, fontSize: '0.88rem' }}>{m.label}</div>
              <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.73rem', marginTop: '2px' }}>{m.desc}</div>
            </button>
          ))}
          <div style={{ marginTop: '1rem', padding: '0.75rem', background: 'rgba(0,0,0,0.2)', borderRadius: '8px', fontSize: '0.73rem', color: 'rgba(255,255,255,0.35)', lineHeight: 1.6 }}>
            <strong style={{ color: 'rgba(255,255,255,0.5)' }}>Markdown tips:</strong><br />
            ## Heading<br />
            ### Sub-heading<br />
            **bold**<br />
            `code`<br />
            * list item
          </div>
        </div>

        {/* Editor */}
        <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(0,242,255,0.1)', borderRadius: '12px', padding: '1.5rem' }}>
          <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <label style={{ color: 'rgba(255,255,255,0.45)', fontSize: '0.75rem', display: 'block', marginBottom: '3px' }}>Page Title</label>
              <input style={{ ...inp, width: '280px' }} value={title} onChange={e => setTitle(e.target.value)} />
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button onClick={() => setPreview(!preview)}
                style={{ background: preview ? 'rgba(0,242,255,0.1)' : 'rgba(255,255,255,0.05)', border: '1px solid rgba(0,242,255,0.25)', borderRadius: '7px', color: '#00f2ff', padding: '7px 14px', cursor: 'pointer', fontSize: '0.82rem' }}>
                {preview ? 'Edit' : 'Preview'}
              </button>
              <button onClick={save} disabled={saving}
                style={{ background: '#00f2ff', color: '#05050f', border: 'none', borderRadius: '7px', padding: '7px 18px', fontWeight: 700, cursor: saving ? 'wait' : 'pointer', fontSize: '0.82rem' }}>
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>

          {msg && (
            <div style={{ marginBottom: '0.875rem', padding: '0.6rem 0.875rem', background: msg.startsWith('✓') ? 'rgba(0,255,136,0.08)' : 'rgba(255,68,68,0.08)', borderRadius: '7px', color: msg.startsWith('✓') ? '#00ff88' : '#ff4444', fontSize: '0.82rem' }}>
              {msg}
            </div>
          )}

          {preview ? (
            <div style={{ minHeight: '400px', color: 'rgba(255,255,255,0.8)', lineHeight: 1.75, fontSize: '0.92rem', padding: '0.5rem 0' }}
              dangerouslySetInnerHTML={{ __html: simpleMarkdown(content) }} />
          ) : (
            <textarea
              value={content}
              onChange={e => setContent(e.target.value)}
              style={{ ...inp, minHeight: '400px', resize: 'vertical', lineHeight: 1.6, fontFamily: 'monospace', fontSize: '0.85rem' }}
              placeholder={`## ${title}\n\nStart writing your page content here...\n\nSupports Markdown formatting.`}
            />
          )}

          <div style={{ color: 'rgba(255,255,255,0.25)', fontSize: '0.72rem', marginTop: '0.5rem', textAlign: 'right' }}>
            {pages.find(p => p.slug === active)?.updatedAt
              ? `Last saved: ${new Date(pages.find(p => p.slug === active)!.updatedAt).toLocaleString()}`
              : 'Not yet saved'}
          </div>
        </div>
      </div>
    </div>
  );
}

function simpleMarkdown(md: string): string {
  if (!md) return '<p style="color:rgba(255,255,255,0.3)">Nothing to preview yet.</p>';
  return md.split('\n').map(l => {
    const s = l.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
               .replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>')
               .replace(/`(.+?)`/g,'<code style="background:rgba(0,242,255,0.1);padding:2px 6px;border-radius:4px;font-size:0.88em">$1</code>');
    if (/^## /.test(l)) return `<h2 style="color:#00f2ff;font-size:1.2rem;font-weight:700;margin:1.5rem 0 0.5rem">${s.replace(/^## /,'')}</h2>`;
    if (/^### /.test(l)) return `<h3 style="color:#fff;font-size:1rem;font-weight:600;margin:1rem 0 0.4rem">${s.replace(/^### /,'')}</h3>`;
    if (/^\* |^- /.test(l)) return `<li style="margin-bottom:0.35rem">${s.replace(/^\* |^- /,'')}</li>`;
    if (!s.trim()) return '<br>';
    return `<p style="margin:0 0 0.75rem">${s}</p>`;
  }).join('\n');
}
