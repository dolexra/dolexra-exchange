'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

const NAV_ITEMS = [
  { href: '/admin/tokens',          label: 'Token Registry',   icon: '🪙' },
  { href: '/admin/partners',        label: 'Listing Apps',     icon: '🚀' },
  { href: '/admin/staking',         label: 'Staking Pools',    icon: '🏦' },
  { href: '/admin/liquidity',       label: 'Liquidity',        icon: '💧' },
  { href: '/admin/analytics',       label: 'Analytics',        icon: '📊' },
  { href: '/admin/email-templates', label: 'Email Templates',  icon: '📧' },
  { href: '/admin/content',         label: 'Content Pages',    icon: '📝' },
  { href: '/admin/settings',        label: 'Settings',         icon: '⚙️' },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [admin, setAdmin] = useState<{ username: string } | null>(null);

  useEffect(() => {
    if (pathname === '/admin/login') return;
    fetch('/api/admin/auth/me').then(r => {
      if (!r.ok) router.push('/admin/login');
      else return r.json();
    }).then(d => { if (d?.admin) setAdmin(d.admin); });
  }, [pathname]);

  if (pathname === '/admin/login') return <>{children}</>;

  async function logout() {
    await fetch('/api/admin/auth/logout', { method: 'POST' });
    router.push('/admin/login');
  }

  return (
    <div className="admin-shell">
      {/* Sidebar */}
      <aside className="admin-sidebar" style={{ background: 'rgba(255,255,255,0.02)', borderRight: '1px solid rgba(0,242,255,0.1)', borderBottom: '1px solid rgba(0,242,255,0.1)', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '1.5rem', borderBottom: '1px solid rgba(0,242,255,0.1)' }}>
          <div style={{ color: '#00f2ff', fontWeight: 800, fontSize: '1.2rem' }}>DOLEXRA</div>
          <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.75rem' }}>Admin Panel</div>
        </div>

        <nav style={{ flex: 1, padding: '1rem 0', display: 'flex', flexWrap: 'wrap' }} className="admin-nav">
          {NAV_ITEMS.map(item => (
            <Link key={item.href} href={item.href}
              style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem 1.25rem', color: pathname === item.href ? '#00f2ff' : 'rgba(255,255,255,0.6)', textDecoration: 'none', fontSize: '0.9rem', background: pathname === item.href ? 'rgba(0,242,255,0.08)' : 'transparent', borderRight: pathname === item.href ? '3px solid #00f2ff' : '3px solid transparent', transition: 'all 0.15s' }}>
              <span>{item.icon}</span>
              {item.label}
            </Link>
          ))}
          <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem 1.25rem', color: 'rgba(255,255,255,0.4)', textDecoration: 'none', fontSize: '0.9rem' }}>
            <span>↗</span> View Exchange
          </Link>
        </nav>

        <div style={{ padding: '1rem', borderTop: '1px solid rgba(0,242,255,0.1)' }}>
          {admin && <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem', marginBottom: '0.5rem' }}>👤 {admin.username}</div>}
          <button onClick={logout} style={{ width: '100%', background: 'rgba(255,68,68,0.1)', border: '1px solid rgba(255,68,68,0.2)', borderRadius: '8px', color: '#ff4444', padding: '8px', cursor: 'pointer', fontSize: '0.85rem' }}>
            Logout
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="admin-main">
        {children}
      </main>
    </div>
  );
}
