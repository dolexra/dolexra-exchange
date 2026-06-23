'use client';
import Link from 'next/link';
import { useState, useRef, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import WalletModal from './wallet/WalletModal';
import { useWalletStore } from '@/store';

const NAV_LINKS = [
  { href: '/',          label: 'Home'       },
  { href: '/swap',      label: 'Swap'       },
  { href: '/liquidity', label: 'Liquidity'  },
  { href: '/staking',   label: 'Staking'    },
  { href: '/listings',  label: 'List Token' },
  { href: '/partners',  label: 'Partners'   },
  { href: '/portfolio', label: 'Portfolio'  },
];

const MOBILE_EXTRA = [
  { href: '/support', label: 'Support' },
  { href: '/faq',     label: 'FAQ'     },
  { href: '/contact', label: 'Contact' },
];

export default function Navigation() {
  const pathname = usePathname();
  const [walletOpen, setWalletOpen] = useState(false);
  const [menuOpen,   setMenuOpen]   = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const { address, disconnect } = useWalletStore();

  const shortAddress = address
    ? `${address.slice(0, 6)}...${address.slice(-4)}`
    : null;

  // Close menu when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuOpen && menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  // Close menu on route change
  useEffect(() => { setMenuOpen(false); }, [pathname]);

  return (
    <>
      <nav style={{
        background: 'rgba(5,5,15,0.95)',
        borderBottom: '1px solid rgba(0,242,255,0.15)',
        backdropFilter: 'blur(10px)',
        position: 'sticky', top: 0, zIndex: 50,
      }}>
        <div style={{
          maxWidth: '1280px', margin: '0 auto',
          padding: '0 1rem', height: '64px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          {/* Logo */}
          <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', textDecoration: 'none' }}>
            <span style={{ fontSize: '1.5rem', fontWeight: 800, color: '#00f2ff', letterSpacing: '-0.02em' }}>DOLEXRA</span>
            <span style={{ fontSize: '0.65rem', color: 'rgba(0,242,255,0.6)', border: '1px solid rgba(0,242,255,0.3)', borderRadius: '4px', padding: '1px 6px' }}>BSC</span>
          </Link>

          {/* Desktop nav links */}
          <div style={{ gap: '1.75rem', alignItems: 'center' }} className="hidden md:flex">
            {NAV_LINKS.map(({ href, label }) => {
              const active = pathname === href;
              return (
                <Link key={href} href={href} style={{
                  color: active ? '#00f2ff' : '#ffffff',
                  textDecoration: 'none', fontSize: '0.88rem',
                  opacity: active ? 1 : 0.75,
                  transition: 'opacity 0.2s, color 0.2s',
                  borderBottom: active ? '2px solid #00f2ff' : '2px solid transparent',
                  paddingBottom: '2px',
                }}
                  onMouseEnter={e => { e.currentTarget.style.opacity = '1'; }}
                  onMouseLeave={e => { if (!active) e.currentTarget.style.opacity = '0.75'; }}>
                  {label}
                </Link>
              );
            })}
          </div>

          {/* Right side: wallet + hamburger */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }} ref={menuRef}>
            {/* Wallet */}
            {address ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ color: '#00f2ff', fontSize: '0.83rem', border: '1px solid rgba(0,242,255,0.3)', borderRadius: '8px', padding: '6px 12px' }}>
                  {shortAddress}
                </span>
                <button onClick={disconnect} style={{ color: 'rgba(255,255,255,0.55)', fontSize: '0.75rem', background: 'none', border: 'none', cursor: 'pointer' }}>
                  Disconnect
                </button>
              </div>
            ) : (
              <button onClick={() => setWalletOpen(true)} className="btn-primary" style={{ padding: '8px 20px', fontSize: '0.88rem' }}>
                Connect Wallet
              </button>
            )}

            {/* Hamburger — visible only on mobile (md:hidden) */}
            <button
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(prev => !prev)}
              className="md:hidden"
              style={{
                background: menuOpen ? 'rgba(0,242,255,0.1)' : 'none',
                border: menuOpen ? '1px solid rgba(0,242,255,0.3)' : '1px solid transparent',
                borderRadius: '8px',
                color: '#ffffff', cursor: 'pointer',
                display: 'flex', flexDirection: 'column',
                gap: '4px', padding: '8px',
                transition: 'all 0.15s',
              }}>
              {/* Three bars — animate to X when open */}
              <span style={{
                width: '20px', height: '2px', background: '#00f2ff', display: 'block', borderRadius: '2px',
                transform: menuOpen ? 'translateY(6px) rotate(45deg)' : 'none',
                transition: 'transform 0.2s',
              }} />
              <span style={{
                width: '20px', height: '2px', background: '#00f2ff', display: 'block', borderRadius: '2px',
                opacity: menuOpen ? 0 : 1, transition: 'opacity 0.2s',
              }} />
              <span style={{
                width: '20px', height: '2px', background: '#00f2ff', display: 'block', borderRadius: '2px',
                transform: menuOpen ? 'translateY(-6px) rotate(-45deg)' : 'none',
                transition: 'transform 0.2s',
              }} />
            </button>
          </div>
        </div>

        {/* Mobile dropdown — only rendered when open */}
        {menuOpen && (
          <div className="md:hidden" style={{
            background: 'rgba(5,5,15,0.99)',
            borderTop: '1px solid rgba(0,242,255,0.1)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
          }}>
            <div style={{ padding: '0.5rem 1rem 1rem' }}>
              {/* Main pages */}
              <div style={{ color: 'rgba(255,255,255,0.25)', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.1em', padding: '0.75rem 0 0.25rem' }}>
                Exchange
              </div>
              {NAV_LINKS.map(({ href, label }) => {
                const active = pathname === href;
                return (
                  <Link key={href} href={href} onClick={() => setMenuOpen(false)} style={{
                    display: 'flex', alignItems: 'center', gap: '0.75rem',
                    color: active ? '#00f2ff' : '#ffffff',
                    textDecoration: 'none', padding: '0.625rem 0',
                    borderBottom: '1px solid rgba(255,255,255,0.04)',
                    fontSize: '0.92rem', fontWeight: active ? 700 : 400,
                  }}>
                    {active && <span style={{ width: '3px', height: '18px', background: '#00f2ff', borderRadius: '2px', flexShrink: 0 }} />}
                    {label}
                  </Link>
                );
              })}

              {/* Info pages */}
              <div style={{ color: 'rgba(255,255,255,0.25)', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.1em', padding: '1rem 0 0.25rem' }}>
                Info
              </div>
              {MOBILE_EXTRA.map(({ href, label }) => (
                <Link key={href} href={href} onClick={() => setMenuOpen(false)} style={{
                  display: 'block', color: 'rgba(255,255,255,0.65)',
                  textDecoration: 'none', padding: '0.5rem 0',
                  borderBottom: '1px solid rgba(255,255,255,0.04)',
                  fontSize: '0.88rem',
                }}>
                  {label}
                </Link>
              ))}
            </div>
          </div>
        )}
      </nav>

      <WalletModal isOpen={walletOpen} onClose={() => setWalletOpen(false)} />
    </>
  );
}
