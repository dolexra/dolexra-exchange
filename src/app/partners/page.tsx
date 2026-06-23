'use client';
import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';

/**
 * /partners  — Public-facing partner page.
 *
 * Replaces WordPress pages:
 *   /listing-partners/  →  [dolexra_partner_login] shortcode
 *
 * Contains:
 *   1. Partner registration form (maps exactly to Fluent Forms Form ID 6 fields)
 *   2. Partner login form (email + password)
 *   3. Verified Partners directory (Name + Telegram only, paid listings only)
 */

interface VerifiedPartner {
  partnerCode: string;
  name: string;
  telegramId: string;
}

type Tab = 'register' | 'login' | 'directory';

function PartnersPageInner() {
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<Tab>('register');
  const [verifiedPartners, setVerifiedPartners] = useState<VerifiedPartner[]>([]);
  const [loadingDir, setLoadingDir]       = useState(false);

  // Respect ?tab=login query param (set by dashboard when partner is not logged in)
  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'login') setActiveTab('login');
    else if (t === 'register') setActiveTab('register');
    else if (t === 'directory') setActiveTab('directory');
  }, [searchParams]);

  // Registration form state
  const [regForm, setRegForm] = useState({
    firstName: '', lastName: '',
    email: '', telegramId: '', walletAddress: '',
    country: '', projectDescription: '',
    url: '', url_1: '', url_2: '', url_3: '',
  });
  const [regStatus, setRegStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [regMsg, setRegMsg]       = useState('');

  // Login form state
  const [loginEmail, setLoginEmail]    = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginStatus, setLoginStatus]  = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [loginMsg, setLoginMsg]        = useState('');

  // Load verified partners directory
  async function loadDirectory() {
    setLoadingDir(true);
    try {
      const res = await fetch('/api/admin/partners?status=active&limit=50');
      const data = await res.json();
      // Show only those with at least one paid listing — the verify endpoint
      // confirms this, but for the directory we filter client-side from the
      // admin list as a lightweight approach.
      setVerifiedPartners(
        (data.partners ?? [])
          .filter((p: { totalEarned: number; name: string; telegramId: string; partnerCode: string }) => p.totalEarned > 0)
          .map((p: { partnerCode: string; name: string; telegramId: string }) => ({
            partnerCode: p.partnerCode,
            name:        p.name,
            telegramId:  p.telegramId,
          }))
      );
    } catch {
      setVerifiedPartners([]);
    }
    setLoadingDir(false);
  }

  useEffect(() => {
    if (activeTab === 'directory') loadDirectory();
  }, [activeTab]);

  // ── Registration submission ─────────────────────────────────────────────────
  async function submitRegistration(e: React.FormEvent) {
    e.preventDefault();
    setRegStatus('loading');
    setRegMsg('');
    try {
      const res = await fetch('/api/partners/register', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          // Field names match class-dlx-fluentform.php mapping
          names:         { first_name: regForm.firstName, last_name: regForm.lastName },
          email:         regForm.email,
          input_text:    regForm.telegramId,
          input_text_2:  regForm.walletAddress,
          'country-list': regForm.country,
          description:   regForm.projectDescription,
          url:           regForm.url,
          url_1:         regForm.url_1,
          url_2:         regForm.url_2,
          url_3:         regForm.url_3,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setRegStatus('success');
        setRegMsg(data.message ?? 'Registration successful! Check your email for login details.');
      } else {
        setRegStatus('error');
        setRegMsg(data.error ?? 'Registration failed. Please try again.');
      }
    } catch {
      setRegStatus('error');
      setRegMsg('Network error. Please try again.');
    }
  }

  // ── Login submission ────────────────────────────────────────────────────────
  async function submitLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginStatus('loading');
    setLoginMsg('');
    try {
      const res = await fetch('/api/partners/dashboard', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (data.success) {
        setLoginStatus('success');
        setLoginMsg(`Welcome back! Redirecting to your dashboard…`);
        setTimeout(() => { window.location.href = '/partners/dashboard'; }, 1200);
      } else {
        setLoginStatus('error');
        setLoginMsg(data.error ?? 'Login failed.');
      }
    } catch {
      setLoginStatus('error');
      setLoginMsg('Network error. Please try again.');
    }
  }

  // ── Styles ──────────────────────────────────────────────────────────────────
  const panel = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(0,242,255,0.15)', borderRadius: '16px', padding: '2rem' };
  const fieldGroup = { marginBottom: '1rem' };
  const label = { display: 'block', color: 'rgba(255,255,255,0.6)', fontSize: '0.82rem', marginBottom: '4px' };
  const input = { width: '100%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '8px', padding: '10px 14px', color: '#ffffff', outline: 'none', boxSizing: 'border-box' as const, fontSize: '0.9rem' };

  return (
    <div style={{ minHeight: '100vh', background: '#05050f', padding: '2rem 1rem' }}>
      <div style={{ maxWidth: '900px', margin: '0 auto' }}>
        <h1 style={{ color: '#ffffff', fontSize: '2rem', fontWeight: 800, marginBottom: '0.5rem' }}>
          Dolexra <span style={{ color: '#00f2ff' }}>Partner Programme</span>
        </h1>
        <p style={{ color: 'rgba(255,255,255,0.5)', marginBottom: '2rem' }}>
          Earn commission by referring token listings to Dolexra Exchange.
        </p>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
          {([['register', 'Apply Now'], ['login', 'Partner Login'], ['directory', 'Verified Partners']] as [Tab, string][]).map(([tab, label]) => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              style={{ padding: '10px 20px', borderRadius: '10px', border: '1px solid rgba(0,242,255,0.3)', cursor: 'pointer', fontWeight: 700, fontSize: '0.9rem', background: activeTab === tab ? '#00f2ff' : 'transparent', color: activeTab === tab ? '#05050f' : '#00f2ff' }}>
              {label}
            </button>
          ))}
        </div>

        {/* ── Registration Form ─────────────────────────────────────────────── */}
        {activeTab === 'register' && (
          <div style={panel}>
            <h2 style={{ color: '#ffffff', fontWeight: 700, marginBottom: '1.5rem', marginTop: 0 }}>
              Partner Application Form
            </h2>

            {regStatus === 'success' ? (
              <div style={{ background: 'rgba(0,255,136,0.08)', border: '1px solid rgba(0,255,136,0.2)', borderRadius: '12px', padding: '1.5rem', textAlign: 'center' }}>
                <div style={{ color: '#00ff88', fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.5rem' }}>✓ Application Received!</div>
                <p style={{ color: 'rgba(255,255,255,0.7)', margin: 0 }}>{regMsg}</p>
              </div>
            ) : (
              <form onSubmit={submitRegistration}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                  <div style={fieldGroup}>
                    <label style={label}>First Name *</label>
                    <input style={input} required value={regForm.firstName} onChange={e => setRegForm(f => ({ ...f, firstName: e.target.value }))} placeholder="Alice" />
                  </div>
                  <div style={fieldGroup}>
                    <label style={label}>Last Name</label>
                    <input style={input} value={regForm.lastName} onChange={e => setRegForm(f => ({ ...f, lastName: e.target.value }))} placeholder="Smith" />
                  </div>
                </div>

                <div style={fieldGroup}>
                  <label style={label}>Email Address *</label>
                  <input style={input} type="email" required value={regForm.email} onChange={e => setRegForm(f => ({ ...f, email: e.target.value }))} placeholder="you@example.com" />
                </div>

                <div style={fieldGroup}>
                  <label style={label}>Telegram ID *</label>
                  <input style={input} required value={regForm.telegramId} onChange={e => setRegForm(f => ({ ...f, telegramId: e.target.value }))} placeholder="@yourhandle" />
                </div>

                <div style={fieldGroup}>
                  <label style={label}>Crypto Wallet Address (BSC / EVM)</label>
                  <input style={input} value={regForm.walletAddress} onChange={e => setRegForm(f => ({ ...f, walletAddress: e.target.value }))} placeholder="0x..." />
                </div>

                <div style={fieldGroup}>
                  <label style={label}>Country</label>
                  <input style={input} value={regForm.country} onChange={e => setRegForm(f => ({ ...f, country: e.target.value }))} placeholder="United States" />
                </div>

                <div style={fieldGroup}>
                  <label style={label}>Project / Background Description</label>
                  <textarea style={{ ...input, minHeight: '90px', resize: 'vertical' }} value={regForm.projectDescription} onChange={e => setRegForm(f => ({ ...f, projectDescription: e.target.value }))} placeholder="Tell us about yourself and your project…" />
                </div>

                <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.8rem', marginBottom: '0.75rem' }}>
                  Website / Social URLs (up to 4)
                </div>
                {(['url', 'url_1', 'url_2', 'url_3'] as const).map((k, i) => (
                  <div key={k} style={{ marginBottom: '0.75rem' }}>
                    <input style={input} type="url" value={regForm[k]} onChange={e => setRegForm(f => ({ ...f, [k]: e.target.value }))} placeholder={`https://example.com ${i > 0 ? `(optional ${i + 1})` : ''}`} />
                  </div>
                ))}

                {regStatus === 'error' && (
                  <div style={{ color: '#ff4444', fontSize: '0.85rem', marginBottom: '1rem', padding: '0.75rem', background: 'rgba(255,68,68,0.08)', borderRadius: '8px', border: '1px solid rgba(255,68,68,0.2)' }}>
                    {regMsg}
                  </div>
                )}

                <button type="submit" disabled={regStatus === 'loading'}
                  style={{ width: '100%', padding: '14px', background: '#00f2ff', color: '#05050f', border: 'none', borderRadius: '10px', fontWeight: 700, fontSize: '1rem', cursor: regStatus === 'loading' ? 'wait' : 'pointer', marginTop: '0.5rem' }}>
                  {regStatus === 'loading' ? 'Submitting…' : 'Submit Application'}
                </button>
              </form>
            )}
          </div>
        )}

        {/* ── Login Form ────────────────────────────────────────────────────── */}
        {activeTab === 'login' && (
          <div style={{ ...panel, maxWidth: '420px' }}>
            <h2 style={{ color: '#ffffff', fontWeight: 700, marginBottom: '1.5rem', marginTop: 0 }}>Partner Login</h2>

            {loginStatus === 'success' ? (
              <p style={{ color: '#00ff88', fontWeight: 600 }}>✓ {loginMsg}</p>
            ) : (
              <form onSubmit={submitLogin}>
                <div style={fieldGroup}>
                  <label style={label}>Email Address</label>
                  <input style={input} type="email" required value={loginEmail} onChange={e => setLoginEmail(e.target.value)} placeholder="you@example.com" />
                </div>
                <div style={fieldGroup}>
                  <label style={label}>Password</label>
                  <input style={input} type="password" required value={loginPassword} onChange={e => setLoginPassword(e.target.value)} placeholder="••••••••••" />
                </div>

                {loginStatus === 'error' && (
                  <div style={{ color: '#ff4444', fontSize: '0.85rem', marginBottom: '1rem', padding: '0.75rem', background: 'rgba(255,68,68,0.08)', borderRadius: '8px', border: '1px solid rgba(255,68,68,0.2)' }}>
                    {loginMsg}
                  </div>
                )}

                <button type="submit" disabled={loginStatus === 'loading'}
                  style={{ width: '100%', padding: '14px', background: '#00f2ff', color: '#05050f', border: 'none', borderRadius: '10px', fontWeight: 700, fontSize: '1rem', cursor: loginStatus === 'loading' ? 'wait' : 'pointer' }}>
                  {loginStatus === 'loading' ? 'Signing In…' : 'Log In'}
                </button>
              </form>
            )}
          </div>
        )}

        {/* ── Verified Partners Directory ────────────────────────────────────── */}
        {activeTab === 'directory' && (
          <div style={panel}>
            <h2 style={{ color: '#ffffff', fontWeight: 700, marginBottom: '1.5rem', marginTop: 0 }}>Verified Partners</h2>
            <p style={{ color: 'rgba(255,255,255,0.45)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
              Partners listed below have at least one confirmed token listing on Dolexra Exchange.
            </p>

            {loadingDir ? (
              <p style={{ color: '#00f2ff' }}>Loading…</p>
            ) : verifiedPartners.length === 0 ? (
              <p style={{ color: 'rgba(255,255,255,0.4)' }}>No verified partners yet.</p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '400px' }}>
                  <thead>
                    <tr>
                      {['Partner Name', 'Telegram ID', 'Partner Code'].map(h => (
                        <th key={h} style={{ padding: '10px 14px', textAlign: 'left', color: 'rgba(255,255,255,0.5)', fontSize: '0.78rem', borderBottom: '1px solid rgba(255,255,255,0.08)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {verifiedPartners.map(p => (
                      <tr key={p.partnerCode} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        <td style={{ padding: '12px 14px', color: '#ffffff' }}>{p.name}</td>
                        <td style={{ padding: '12px 14px', color: '#00f2ff' }}>{p.telegramId || '—'}</td>
                        <td style={{ padding: '12px 14px', color: 'rgba(255,255,255,0.5)', fontFamily: 'monospace', fontSize: '0.85rem' }}>{p.partnerCode}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function PartnersPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: '100vh', background: '#05050f' }} />}>
      <PartnersPageInner />
    </Suspense>
  );
}
