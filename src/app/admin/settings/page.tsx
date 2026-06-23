'use client';
import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

interface AuditEntry { id: string; action: string; details?: string; ipAddress?: string; createdAt: string; }

function AdminSettingsInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const isFirstLogin = sp.get('firstLogin') === 'true';

  const [admin, setAdmin] = useState<{ username: string; email: string; twoFactorEnabled: number; isFirstLogin: number } | null>(null);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwMsg, setPwMsg] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [qrCode, setQrCode] = useState('');
  const [tfaToken, setTfaToken] = useState('');
  const [tfaMsg, setTfaMsg] = useState('');
  const [auditLog, setAuditLog] = useState<AuditEntry[]>([]);

  useEffect(() => {
    fetch('/api/admin/auth/me').then(r => r.json()).then(d => setAdmin(d.admin));
    loadAuditLog();
  }, []);

  async function loadAuditLog() {
    const res = await fetch('/api/admin/settings/audit');
    if (res.ok) { const d = await res.json(); setAuditLog(d.logs || []); }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirmPassword) { setPwMsg('Passwords do not match'); return; }
    setPwSaving(true); setPwMsg('');
    const res = await fetch('/api/admin/auth/change-password', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword }),
    });
    const d = await res.json();
    if (res.ok) {
      setPwMsg('✓ Password changed successfully');
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      if (isFirstLogin) router.push('/admin/tokens');
    } else { setPwMsg('Error: ' + d.error); }
    setPwSaving(false);
  }

  async function setup2FA() {
    const res = await fetch('/api/admin/auth/2fa');
    const d = await res.json();
    setQrCode(d.qrCode);
  }

  async function enable2FA() {
    const res = await fetch('/api/admin/auth/2fa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: tfaToken, action: 'enable' }) });
    const d = await res.json();
    if (res.ok) { setTfaMsg('✓ 2FA enabled'); setQrCode(''); setTfaToken(''); fetch('/api/admin/auth/me').then(r => r.json()).then(d => setAdmin(d.admin)); }
    else setTfaMsg('Error: ' + d.error);
  }

  async function disable2FA() {
    if (!confirm('Disable 2FA?')) return;
    const res = await fetch('/api/admin/auth/2fa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'disable' }) });
    const d = await res.json();
    if (res.ok) { setTfaMsg('✓ 2FA disabled'); fetch('/api/admin/auth/me').then(r => r.json()).then(d => setAdmin(d.admin)); }
    else setTfaMsg('Error: ' + d.error);
  }

  const inputStyle = { width: '100%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(0,242,255,0.2)', borderRadius: '8px', padding: '10px 14px', color: '#ffffff', outline: 'none', boxSizing: 'border-box' as const, fontSize: '0.95rem' };
  const cardStyle = { background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(0,242,255,0.1)', borderRadius: '16px', padding: '1.5rem', marginBottom: '1.5rem' };

  return (
    <div style={{ maxWidth: '700px' }}>
      <h1 style={{ color: '#ffffff', fontSize: '1.6rem', fontWeight: 800, marginBottom: '0.5rem' }}>Settings</h1>

      {isFirstLogin && (
        <div style={{ background: 'rgba(255,200,0,0.1)', border: '1px solid rgba(255,200,0,0.3)', borderRadius: '12px', padding: '1rem', marginBottom: '1.5rem' }}>
          <p style={{ color: '#ffc800', fontWeight: 700, margin: '0 0 4px' }}>⚠️ First Login — Change Your Password</p>
          <p style={{ color: 'rgba(255,200,0,0.8)', fontSize: '0.85rem', margin: 0 }}>You must change the default password before accessing the admin panel.</p>
        </div>
      )}

      {/* Password Change */}
      <div style={cardStyle}>
        <h3 style={{ color: '#ffffff', margin: '0 0 1.25rem', fontWeight: 700 }}>Change Password</h3>
        <form onSubmit={changePassword} style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
          {!isFirstLogin && (
            <div>
              <label style={{ display: 'block', color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem', marginBottom: '4px' }}>Current Password</label>
              <input type="password" value={pwForm.currentPassword} onChange={e => setPwForm(p => ({ ...p, currentPassword: e.target.value }))} required={!isFirstLogin} style={inputStyle} />
            </div>
          )}
          <div>
            <label style={{ display: 'block', color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem', marginBottom: '4px' }}>New Password</label>
            <input type="password" value={pwForm.newPassword} onChange={e => setPwForm(p => ({ ...p, newPassword: e.target.value }))} required style={inputStyle} />
            <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.75rem', margin: '4px 0 0' }}>Min 8 chars, uppercase, lowercase, number, special character</p>
          </div>
          <div>
            <label style={{ display: 'block', color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem', marginBottom: '4px' }}>Confirm New Password</label>
            <input type="password" value={pwForm.confirmPassword} onChange={e => setPwForm(p => ({ ...p, confirmPassword: e.target.value }))} required style={inputStyle} />
          </div>
          {pwMsg && <p style={{ color: pwMsg.startsWith('✓') ? '#00ff88' : '#ff4444', fontSize: '0.85rem' }}>{pwMsg}</p>}
          <button type="submit" disabled={pwSaving} className="btn-primary" style={{ padding: '12px', border: 'none', cursor: 'pointer', fontWeight: 700, borderRadius: '10px' }}>
            {pwSaving ? 'Saving...' : isFirstLogin ? 'Set New Password & Continue' : 'Change Password'}
          </button>
        </form>
      </div>

      {/* 2FA */}
      {!isFirstLogin && (
        <div style={cardStyle}>
          <h3 style={{ color: '#ffffff', margin: '0 0 1rem', fontWeight: 700 }}>Two-Factor Authentication</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
            <span style={{ color: admin?.twoFactorEnabled ? '#00ff88' : 'rgba(255,255,255,0.5)' }}>
              {admin?.twoFactorEnabled ? '✓ 2FA is enabled' : '○ 2FA is disabled'}
            </span>
          </div>

          {admin?.twoFactorEnabled ? (
            <button onClick={disable2FA} style={{ background: 'rgba(255,68,68,0.1)', border: '1px solid rgba(255,68,68,0.2)', borderRadius: '10px', color: '#ff4444', padding: '10px 20px', cursor: 'pointer', fontWeight: 600 }}>
              Disable 2FA
            </button>
          ) : qrCode ? (
            <div>
              <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.85rem', marginBottom: '1rem' }}>
                Scan with Google Authenticator, Microsoft Authenticator, or Authy. Then enter the 6-digit code to confirm.
              </p>
              <img src={qrCode} alt="2FA QR Code" style={{ border: '8px solid #ffffff', borderRadius: '8px', marginBottom: '1rem', display: 'block' }} />
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <input value={tfaToken} onChange={e => setTfaToken(e.target.value)} placeholder="000000" maxLength={6}
                  style={{ ...inputStyle, flex: 1, fontSize: '1.5rem', letterSpacing: '0.3rem', textAlign: 'center' }} />
                <button onClick={enable2FA} className="btn-primary" style={{ padding: '10px 20px', border: 'none', cursor: 'pointer', fontWeight: 700, borderRadius: '10px' }}>Enable</button>
              </div>
            </div>
          ) : (
            <button onClick={setup2FA} className="btn-outline" style={{ padding: '10px 20px', cursor: 'pointer' }}>Setup 2FA</button>
          )}
          {tfaMsg && <p style={{ color: tfaMsg.startsWith('✓') ? '#00ff88' : '#ff4444', fontSize: '0.85rem', marginTop: '1rem' }}>{tfaMsg}</p>}
        </div>
      )}

      {/* Audit Log */}
      {!isFirstLogin && (
        <div style={cardStyle}>
          <h3 style={{ color: '#ffffff', margin: '0 0 1rem', fontWeight: 700 }}>Audit Log</h3>
          <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
            {auditLog.length === 0 ? (
              <p style={{ color: 'rgba(255,255,255,0.4)' }}>No audit entries yet</p>
            ) : auditLog.map(entry => (
              <div key={entry.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.04)', fontSize: '0.82rem' }}>
                <div>
                  <span style={{ color: '#00f2ff', fontWeight: 600 }}>{entry.action}</span>
                  {entry.details && <span style={{ color: 'rgba(255,255,255,0.5)', marginLeft: '8px' }}>{entry.details}</span>}
                </div>
                <span style={{ color: 'rgba(255,255,255,0.3)', whiteSpace: 'nowrap', marginLeft: '1rem' }}>
                  {new Date(entry.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense fallback={<div style={{ color: 'rgba(255,255,255,0.5)', padding: '2rem' }}>Loading...</div>}>
      <AdminSettingsInner />
    </Suspense>
  );
}
