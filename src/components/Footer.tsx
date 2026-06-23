'use client';
import Link from 'next/link';

export default function Footer() {
  return (
    <footer style={{ background: 'rgba(0,0,0,0.4)', borderTop: '1px solid rgba(0,242,255,0.08)', padding: '1.75rem 1rem' }}>
      <div style={{ maxWidth: '1280px', margin: '0 auto', display: 'flex', flexWrap: 'wrap', gap: '1.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <span style={{ color: '#00f2ff', fontWeight: 800, fontSize: '1.1rem', letterSpacing: '-0.02em' }}>DOLEXRA</span>
          <span style={{ color: 'rgba(255,255,255,0.35)', fontSize: '0.78rem', marginLeft: '8px' }}>BSC DeFi Exchange</span>
        </div>
        <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
          {[
            { href: '/listings', label: 'List Token' },
            { href: '/support',  label: 'Support'    },
            { href: '/faq',      label: 'FAQ'        },
            { href: '/contact',  label: 'Contact'    },
          ].map(({ href, label }) => (
            <Link key={href} href={href}
              style={{ color: 'rgba(255,255,255,0.5)', textDecoration: 'none', fontSize: '0.85rem' }}>
              {label}
            </Link>
          ))}
        </div>
        <div style={{ color: 'rgba(255,255,255,0.2)', fontSize: '0.75rem' }}>
          © {new Date().getFullYear()} Dolexra Exchange. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
