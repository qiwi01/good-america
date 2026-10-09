import { useState } from 'react';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';

export default function Account() {
  const { user, refresh } = useAuth();
  const [mfa, setMfa] = useState({ secret: null, url: null, code: '' });
  const [state, setState] = useState({});
  const [pw, setPw] = useState({ current: '', next: '' });

  const setupMfa = async () => {
    setState({ mfaBusy: true });
    try {
      const data = await api.post('/auth/mfa/setup');
      setMfa({ secret: data.secret, url: data.otpauthUrl, code: '' });
      setState({});
    } catch (err) { setState({ err: err.message }); }
  };

  const enableMfa = async (e) => {
    e.preventDefault();
    setState({ mfaBusy: true });
    try {
      await api.post('/auth/mfa/enable', { code: mfa.code });
      setMfa({ secret: null, url: null, code: '' });
      setState({ mfaOk: 'Two-factor authentication is now enabled.' });
      refresh();
    } catch (err) { setState({ mfaBusy: false, err: err.message }); }
  };

  const disableMfa = async (e) => {
    e.preventDefault();
    setState({ disableBusy: true });
    try {
      await api.post('/auth/mfa/disable', { code: mfa.code, password: pw.current });
      setMfa({ secret: null, url: null, code: '' });
      setPw({ current: '', next: '' });
      setState({ mfaOk: 'Two-factor authentication disabled.' });
      refresh();
    } catch (err) { setState({ disableBusy: false, err: err.message }); }
  };

  return (
    <>
      <div className="page-title"><h1>Profile & security</h1></div>

      <div className="grid grid-2">
        <div className="card">
          <h3>Profile</h3>
          <p><strong>Name:</strong> {user?.first_name} {user?.last_name}</p>
          <p><strong>Email:</strong> {user?.email}</p>
          <p><strong>Phone:</strong> {user?.phone || '—'}</p>
          <p>
            <strong>Email status:{' '}</strong>
            {user?.email_verified_at
              ? <span className="badge badge-green">verified</span>
              : <span className="badge badge-amber">unverified</span>}
          </p>
          <p><strong>Role:</strong> {user?.role}</p>
          <p className="hint mb-0">
            To change your name, phone number or email, submit a support ticket so the change is
            recorded and verified.
          </p>
        </div>

        <div className="card">
          <h3>Two-factor authentication</h3>
          <p>
            Status:{' '}
            {user?.mfa_enabled
              ? <span className="badge badge-green">enabled</span>
              : <span className="badge badge-amber">disabled</span>}
          </p>

          {!user?.mfa_enabled && !mfa.secret && (
            <button className="btn btn-gold" onClick={setupMfa} disabled={state.mfaBusy}>
              {state.mfaBusy ? 'Preparing…' : 'Set up 2FA'}
            </button>
          )}

          {!user?.mfa_enabled && mfa.secret && (
            <form onSubmit={enableMfa}>
              <p className="hint">
                Add this secret to your authenticator app (Google Authenticator, Authy, 1Password…):
              </p>
              <code style={{ display: 'block', background: '#F1F3F6', padding: '10px 14px', borderRadius: 6, wordBreak: 'break-all', marginBottom: 10 }}>
                {mfa.secret}
              </code>
              <label htmlFor="code">6-digit code</label>
              <input id="code" inputMode="numeric" maxLength={6} value={mfa.code}
                onChange={(e) => setMfa({ ...mfa, code: e.target.value })} required />
              {state.err && <div className="form-error mt-1">{state.err}</div>}
              <button className="btn btn-navy mt-2" disabled={state.mfaBusy} type="submit">Enable 2FA</button>
            </form>
          )}

          {user?.mfa_enabled && (
            <form onSubmit={disableMfa}>
              <p className="hint">To disable, enter your current password and a code from your app.</p>
              <label htmlFor="curpw">Current password</label>
              <input id="curpw" type="password" autoComplete="current-password" value={pw.current}
                onChange={(e) => setPw({ ...pw, current: e.target.value })} required />
              <label htmlFor="code2" className="mt-1">Authentication code</label>
              <input id="code2" inputMode="numeric" maxLength={6} value={mfa.code}
                onChange={(e) => setMfa({ ...mfa, code: e.target.value })} required />
              {state.err && <div className="form-error mt-1">{state.err}</div>}
              <button className="btn btn-danger mt-2" disabled={state.disableBusy} type="submit">Disable 2FA</button>
            </form>
          )}

          {state.mfaOk && <div className="form-success mt-2">{state.mfaOk}</div>}
        </div>
      </div>

      <div className="disclosure mt-3">
        <strong>Security tips.</strong> Use a unique password of at least 10 characters, enable 2FA,
        and never share your authentication codes. The firm will never ask for your password.
      </div>
    </>
  );
}
