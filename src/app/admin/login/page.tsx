'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function AdminLoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [require2FA, setRequire2FA] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, otpCode: require2FA ? otpCode : undefined }),
      });
      const data = await res.json();
      if (data.require2FA) { setRequire2FA(true); setLoading(false); return; }
      if (!res.ok) { setError(data.error || 'Login failed'); setLoading(false); return; }
      if (data.isFirstLogin) {
        router.push('/admin/settings?firstLogin=true');
      } else {
        router.push('/admin/tokens');
      }
    } catch {
      setError('Network error');
      setLoading(false);
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: '#05050f', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
      <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(0,242,255,0.15)', borderRadius: '20px', padding: '2.5rem', width: '100%', maxWidth: '400px' }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <h1 style={{ color: '#00f2ff', fontSize: '1.8rem', fontWeight: 800, margin: '0 0 0.5rem' }}>DOLEXRA</h1>
          <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.9rem' }}>Admin Panel</p>
        </div>

        <form onSubmit={handleLogin}>
          {!require2FA ? (
            <>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', color: 'rgba(255,255,255,0.6)', fontSize: '0.85rem', marginBottom: '6px' }}>Username</label>
                <input value={username} onChange={e => setUsername(e.target.value)} required autoComplete="username"
                  style={{ width: '100%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '10px', padding: '12px 14px', color: '#ffffff', outline: 'none', fontSize: '1rem', boxSizing: 'border-box' }} />
              </div>
              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', color: 'rgba(255,255,255,0.6)', fontSize: '0.85rem', marginBottom: '6px' }}>Password</label>
                <input type="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password"
                  style={{ width: '100%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '10px', padding: '12px 14px', color: '#ffffff', outline: 'none', fontSize: '1rem', boxSizing: 'border-box' }} />
              </div>
            </>
          ) : (
            <div style={{ marginBottom: '1.5rem' }}>
              <p style={{ color: 'rgba(255,255,255,0.7)', marginBottom: '1rem', fontSize: '0.9rem' }}>Enter the 6-digit code from your authenticator app or a recovery code.</p>
              <label style={{ display: 'block', color: 'rgba(255,255,255,0.6)', fontSize: '0.85rem', marginBottom: '6px' }}>OTP / Recovery Code</label>
              <input value={otpCode} onChange={e => setOtpCode(e.target.value)} required autoFocus placeholder="000000"
                style={{ width: '100%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '10px', padding: '12px 14px', color: '#ffffff', outline: 'none', fontSize: '1.5rem', letterSpacing: '0.3rem', textAlign: 'center', boxSizing: 'border-box' }} />
            </div>
          )}

          {error && <p style={{ color: '#ff4444', fontSize: '0.85rem', marginBottom: '1rem', textAlign: 'center' }}>{error}</p>}

          <button type="submit" disabled={loading} className="btn-primary"
            style={{ width: '100%', padding: '14px', fontSize: '1rem', fontWeight: 700, border: 'none', borderRadius: '12px', cursor: loading ? 'not-allowed' : 'pointer' }}>
            {loading ? 'Logging in...' : require2FA ? 'Verify' : 'Login'}
          </button>

          {require2FA && (
            <button type="button" onClick={() => { setRequire2FA(false); setOtpCode(''); }} style={{ width: '100%', marginTop: '0.75rem', background: 'none', border: 'none', color: '#00f2ff', cursor: 'pointer', fontSize: '0.85rem' }}>
              ← Back to password
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
