'use client';
import { useEffect, useState } from 'react';

interface ContentPageViewProps {
  slug: string;
}

const TITLE_MAP: Record<string, string> = {
  support: '🛟 Support',
  faq:     '❓ FAQ',
  contact: '📬 Contact',
};

export default function ContentPageView({ slug }: ContentPageViewProps) {
  const [title,   setTitle]   = useState(TITLE_MAP[slug] ?? slug);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState('');

  useEffect(() => {
    fetch('/api/admin/settings/content')
      .then(r => r.json())
      .then(data => {
        const page = (data.pages ?? []).find((p: { slug: string; title: string; content: string; updatedAt: string }) => p.slug === slug);
        if (page) {
          setTitle(page.title ?? TITLE_MAP[slug]);
          setContent(page.content ?? '');
          setUpdatedAt(page.updatedAt ?? '');
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: '#05050f', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ color: '#00f2ff', fontSize: '0.9rem' }}>Loading…</div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: '#05050f', padding: '3rem 1rem 5rem' }}>
      <div style={{ maxWidth: '760px', margin: '0 auto' }}>
        <h1 style={{ color: '#ffffff', fontSize: '2rem', fontWeight: 800, marginBottom: '0.375rem' }}>{title}</h1>
        {updatedAt && (
          <p style={{ color: 'rgba(255,255,255,0.25)', fontSize: '0.75rem', marginBottom: '2rem' }}>
            Last updated: {new Date(updatedAt).toLocaleDateString()}
          </p>
        )}
        <div
          style={{ color: 'rgba(255,255,255,0.8)', lineHeight: 1.75, fontSize: '0.95rem' }}
          // Simple markdown-to-HTML: convert ## headings, **bold**, bullet lists
          dangerouslySetInnerHTML={{ __html: markdownToHtml(content) }}
        />
      </div>
    </div>
  );
}

// Minimal markdown renderer — avoids an external dependency for simple pages.
// Handles: ## headings, **bold**, `code`, bullet lists, blank lines → paragraphs.
function markdownToHtml(md: string): string {
  if (!md) return '<p style="color:rgba(255,255,255,0.4)">No content yet.</p>';

  const lines = md.split('\n');
  const out: string[] = [];
  let inList = false;

  for (const raw of lines) {
    let line = raw
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`(.+?)`/g, '<code style="background:rgba(0,242,255,0.1);padding:2px 6px;border-radius:4px;font-size:0.88em">$1</code>');

    if (/^## (.+)/.test(line)) {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push(`<h2 style="color:#00f2ff;font-size:1.25rem;font-weight:700;margin:2rem 0 0.75rem">${line.replace(/^## /, '')}</h2>`);
    } else if (/^### (.+)/.test(line)) {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push(`<h3 style="color:#ffffff;font-size:1.05rem;font-weight:600;margin:1.5rem 0 0.5rem">${line.replace(/^### /, '')}</h3>`);
    } else if (/^\* (.+)|^- (.+)/.test(raw)) {
      if (!inList) { out.push('<ul style="padding-left:1.25rem;margin:0.5rem 0">'); inList = true; }
      out.push(`<li style="margin-bottom:0.4rem">${line.replace(/^\* |^- /, '')}</li>`);
    } else if (line.trim() === '') {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push('<br />');
    } else {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push(`<p style="margin:0 0 0.875rem">${line}</p>`);
    }
  }
  if (inList) out.push('</ul>');

  return out.join('\n');
}
