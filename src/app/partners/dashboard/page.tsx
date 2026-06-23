'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

interface PartnerProfile {
  partnerCode: string; name: string; email: string;
  telegramId: string; walletAddress: string; country: string;
  projectDescription: string | null; websiteUrls: string[];
  status: string; createdAt: string;
}
interface Stats {
  totalListings: number; totalEarned: number;
  pendingBalance: number; currentTierRate: number;
}
interface Listing {
  id: string; tokenName: string; contractAddress: string;
  package: string; listingFee: number; commissionAmount: number;
  commissionRate: number;
  listingDate: string | null; paymentStatus: string;
  txHash: string;
}

function bscScanTx(h: string) { return h ? `https://bscscan.com/tx/${h}` : ''; }

const TIER_COLORS: Record<number, string> = { 10: '#ffc800', 15: '#00f2ff', 20: '#00ff88' };

export default function PartnerDashboard() {
  const router = useRouter();
  const [loading,  setLoading]  = useState(true);
  const [partner,  setPartner]  = useState<PartnerProfile | null>(null);
  const [stats,    setStats]    = useState<Stats | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [error,    setError]    = useState('');

  useEffect(() => {
    fetch('/api/partners/dashboard', { credentials: 'include' })
      .then(r => {
        // 401 → not logged in → redirect to login tab on /partners
        if (r.status === 401) {
          router.replace('/partners?tab=login');
          return null;
        }
        return r.json();
      })
      .then(data => {
        if (!data) return;
        if (data.error) {
          // 403 inactive account — show message but don't redirect in a loop
          setError(data.error);
        } else {
          setPartner(data.partner);
          setStats(data.stats);
          setListings(data.listings ?? []);
        }
        setLoading(false);
      })
      .catch(() => { setError('Failed to load dashboard. Please try again.'); setLoading(false); });
  }, [router]);

  async function logout() {
    await fetch('/api/partners/dashboard', { method: 'DELETE' });
    router.replace('/partners?tab=login');
  }

  // ── Loading ──────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: '#05050f', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: '40px', height: '40px', border: '3px solid rgba(0,242,255,0.3)', borderTopColor: '#00f2ff', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 1rem' }} />
          <p style={{ color: 'rgba(255,255,255,0.45)', fontSize: '0.9rem' }}>Loading your dashboard…</p>
          <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        </div>
      </div>
    );
  }

  // ── Error (not 401 — those redirect) ────────────────────────────────────
  if (error) {
    return (
      <div style={{ minHeight: '100vh', background: '#05050f', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ maxWidth: '440px', textAlign: 'center', padding: '2rem' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>⚠️</div>
          <h2 style={{ color: '#fff', marginBottom: '0.75rem' }}>Access Restricted</h2>
          <p style={{ color: 'rgba(255,255,255,0.55)', lineHeight: 1.6, marginBottom: '1.5rem' }}>{error}</p>
          <a href="/partners" style={{ color: '#00f2ff', textDecoration: 'none', fontWeight: 700 }}>← Back to Partner Portal</a>
        </div>
      </div>
    );
  }

  if (!partner || !stats) return null;

  const tierColor = TIER_COLORS[stats.currentTierRate] ?? '#00f2ff';
  const tierLabel =
    stats.currentTierRate <= 10 ? 'Tier 1' :
    stats.currentTierRate <= 15 ? 'Tier 2' : 'Tier 3';

  const card: React.CSSProperties = {
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid rgba(0,242,255,0.12)',
    borderRadius: '16px', padding: '1.5rem',
  };

  return (
    <div style={{ minHeight: '100vh', background: '#05050f', padding: '2rem 1rem 4rem' }}>
      <div style={{ maxWidth: '1000px', margin: '0 auto' }}>

        {/* ── Header ── */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.25rem' }}>
              <h1 style={{ color: '#fff', fontWeight: 800, fontSize: '1.6rem', margin: 0 }}>Partner Dashboard</h1>
              <span style={{ background: 'rgba(0,242,255,0.1)', border: '1px solid rgba(0,242,255,0.25)', borderRadius: '6px', color: '#00f2ff', fontSize: '0.75rem', fontWeight: 700, padding: '3px 10px', fontFamily: 'monospace' }}>
                {partner.partnerCode}
              </span>
            </div>
            <p style={{ color: 'rgba(255,255,255,0.4)', margin: 0, fontSize: '0.88rem' }}>Welcome back, {partner.name}</p>
          </div>
          <button onClick={logout} style={{ background: 'rgba(255,68,68,0.08)', border: '1px solid rgba(255,68,68,0.2)', borderRadius: '8px', color: '#ff4444', padding: '8px 18px', cursor: 'pointer', fontWeight: 600, fontSize: '0.85rem' }}>
            Log Out
          </button>
        </div>

        {/* ── Stats grid ── */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
          {[
            { label: 'Total Listings',  value: String(stats.totalListings), color: '#ffffff' },
            { label: 'Commission Tier',  value: `${tierLabel} — ${stats.currentTierRate}%`, color: tierColor, extra: 'Next listing tier rate' },
            { label: 'Total Earned',    value: `${stats.totalEarned.toFixed(2)} USDT`, color: '#00ff88' },
            { label: 'Pending Balance', value: `${stats.pendingBalance.toFixed(2)} USDT`, color: '#ffc800' },
          ].map(({ label, value, color, extra }) => (
            <div key={label} style={{ ...card, textAlign: 'center', padding: '1.25rem' }}>
              <div style={{ color, fontSize: '1.35rem', fontWeight: 800, marginBottom: '4px' }}>{value}</div>
              <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.75rem' }}>{label}</div>
              {extra && <div style={{ color: 'rgba(255,255,255,0.25)', fontSize: '0.68rem', marginTop: '2px' }}>{extra}</div>}
            </div>
          ))}
        </div>

        {/* ── Tier info bar ── */}
        <div style={{ background: 'rgba(0,242,255,0.04)', border: '1px solid rgba(0,242,255,0.1)', borderRadius: '10px', padding: '0.875rem 1.25rem', marginBottom: '1.5rem', display: 'flex', flexWrap: 'wrap', gap: '1.5rem', fontSize: '0.8rem' }}>
          <span style={{ color: 'rgba(255,255,255,0.4)' }}>Commission tiers:</span>
          {[[1,5,'10%','Tier 1'],[6,10,'15%','Tier 2'],[11,null,'20%','Tier 3']].map(([from,to,rate,label]) => (
            <span key={label as string} style={{ color: stats.totalListings + 1 >= (from as number) && (to === null || stats.totalListings + 1 <= (to as number)) ? tierColor : 'rgba(255,255,255,0.5)' }}>
              {label as string}: {from}{to ? `–${to}` : '+'} listings @ {rate as string}
            </span>
          ))}
        </div>

        {/* ── Profile card ── */}
        <div style={{ ...card, marginBottom: '1.5rem' }}>
          <h2 style={{ color: '#00f2ff', fontWeight: 700, fontSize: '0.95rem', margin: '0 0 1rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Profile</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '0.875rem' }}>
            {[
              ['Partner ID',    partner.partnerCode,    true ],
              ['Name',          partner.name,           false],
              ['Email',         partner.email,          false],
              ['Telegram',      partner.telegramId || '—', false],
              ['Wallet',        partner.walletAddress ? partner.walletAddress.slice(0,14)+'…' : '—', true],
              ['Country',       partner.country || '—', false],
              ['Status',        partner.status,         false],
            ].map(([label, val, mono]) => (
              <div key={label as string} style={{ background: 'rgba(0,242,255,0.03)', borderRadius: '8px', padding: '0.75rem' }}>
                <div style={{ color: 'rgba(255,255,255,0.35)', fontSize: '0.7rem', marginBottom: '3px' }}>{label as string}</div>
                <div style={{ color: label === 'Status' ? (val === 'active' ? '#00ff88' : '#ffc800') : '#fff', fontWeight: 600, fontSize: '0.85rem', fontFamily: mono ? 'monospace' : undefined }}>
                  {val as string}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Activity Ledger ── */}
        <div style={card}>
          <h2 style={{ color: '#00f2ff', fontWeight: 700, fontSize: '0.95rem', margin: '0 0 1.25rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Activity Ledger
            {listings.length > 0 && <span style={{ color: 'rgba(255,255,255,0.3)', fontWeight: 400, marginLeft: '8px', fontSize: '0.82rem' }}>({listings.length} listing{listings.length !== 1 ? 's' : ''})</span>}
          </h2>

          {listings.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2.5rem 0', color: 'rgba(255,255,255,0.3)' }}>
              <div style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>📋</div>
              <p style={{ margin: 0 }}>No listings recorded yet. Contact your account manager to add your first token listing.</p>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '700px', fontSize: '0.84rem' }}>
                <thead>
                  <tr style={{ background: 'rgba(0,242,255,0.04)' }}>
                    {['Token','Contract','Package','Fee (USDT)','Commission','Rate','Date','Status','TxHash'].map(h => (
                      <th key={h} style={{ padding: '9px 12px', textAlign: 'left', color: 'rgba(255,255,255,0.4)', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: '1px solid rgba(0,242,255,0.08)', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {listings.map(l => {
                    const isPaid = l.paymentStatus === 'Paid';
                    return (
                      <tr key={l.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        <td style={{ padding: '10px 12px', color: '#fff', fontWeight: 600 }}>{l.tokenName}</td>
                        <td style={{ padding: '10px 12px', color: 'rgba(255,255,255,0.45)', fontFamily: 'monospace', fontSize: '0.77rem' }}>
                          {l.contractAddress ? l.contractAddress.slice(0,8)+'…'+l.contractAddress.slice(-6) : '—'}
                        </td>
                        <td style={{ padding: '10px 12px', color: 'rgba(255,255,255,0.65)' }}>{l.package}</td>
                        <td style={{ padding: '10px 12px', color: '#fff' }}>{l.listingFee > 0 ? l.listingFee.toFixed(2) : '—'}</td>
                        <td style={{ padding: '10px 12px', color: '#00ff88', fontWeight: 600 }}>{l.commissionAmount > 0 ? l.commissionAmount.toFixed(2) : '—'}</td>
                        <td style={{ padding: '10px 12px', color: tierColor }}>{l.commissionRate > 0 ? `${l.commissionRate}%` : '—'}</td>
                        <td style={{ padding: '10px 12px', color: 'rgba(255,255,255,0.45)', whiteSpace: 'nowrap' }}>
                          {l.listingDate ? new Date(l.listingDate).toLocaleDateString() : '—'}
                        </td>
                        <td style={{ padding: '10px 12px' }}>
                          <span style={{ background: isPaid ? 'rgba(0,255,136,0.12)' : 'rgba(255,200,0,0.1)', color: isPaid ? '#00ff88' : '#ffc800', padding: '3px 9px', borderRadius: '5px', fontSize: '0.72rem', fontWeight: 700 }}>
                            {l.paymentStatus}
                          </span>
                        </td>
                        <td style={{ padding: '10px 12px' }}>
                          {l.txHash ? (
                            <a href={bscScanTx(l.txHash)} target="_blank" rel="noopener noreferrer"
                              style={{ color: '#00f2ff', fontFamily: 'monospace', fontSize: '0.75rem', textDecoration: 'none' }}>
                              {l.txHash.slice(0,8)}…
                            </a>
                          ) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
