import { useState, useEffect } from 'react';
import { api, money, fmtDate } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';

export default function Account() {
  const { user, refresh } = useAuth();
  const [mfa, setMfa] = useState({ secret: null, url: null, code: '' });
  const [state, setState] = useState({});
  const [pw, setPw] = useState({ current: '', next: '' });
  const [positions, setPositions] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [tg, setTg] = useState({ linked: false, telegramId: null });
  const [tgCode, setTgCode] = useState('');

  // Personal investments and support requests shown alongside the profile.
  useEffect(() => {
    api.get('/api/investments/positions/all')
      .then((d) => setPositions(d.positions || []))
      .catch(() => setPositions([]));
    api.get('/support/tickets')
      .then((d) => setTickets(d.tickets || []))
      .catch(() => setTickets([]));
    api.get('/account/telegram/link')
      .then((d) => setTg({ linked: Boolean(d.linked), telegramId: d.telegramId || null }))
      .catch(() => {});
  }, []);

  const linkTelegram = async (e) => {
    e.preventDefault();
    setState({ tgBusy: true, tgErr: '', tgOk: '' });
    try {
      const d = await api.post('/account/telegram/link', { code: tgCode });
      setTg({ linked: true, telegramId: d.telegramId });
      setTgCode('');
      setState({ tgOk: 'Telegram account linked successfully.' });
    } catch (err) { setState({ tgBusy: false, tgErr: err.message }); }
  };

  const unlinkTelegram = async () => {
    setState({ tgBusy: true, tgErr: '' });
    try {
      await api.post('/account/telegram/unlink');
      setTg({ linked: false, telegramId: null });
      setState({ tgOk: 'Telegram account unlinked.' });
    } catch (err) { setState({ tgBusy: false, tgErr: err.message }); }
  };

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

        <div className="card">
          <h3>Telegram notifications</h3>
          <p className="hint">
            Link your Telegram account to receive deposit, investment and withdrawal updates, and
            to view your portfolio in the bot.
          </p>
          {tg.linked ? (
            <>
              <p>
                Status: <span className="badge badge-green">linked</span>
              </p>
              <p className="hint">Telegram account ID <code>{tg.telegramId}</code> is connected.</p>
              <button className="btn btn-danger" onClick={unlinkTelegram} disabled={state.tgBusy}>
                {state.tgBusy ? 'Unlinking…' : 'Unlink Telegram'}
              </button>
            </>
          ) : (
            <form onSubmit={linkTelegram}>
              <p>Open the bot, send <code>/link</code> to get a 6-digit code, then enter it here.</p>
              <label htmlFor="tgcode">Link code</label>
              <input id="tgcode" inputMode="numeric" maxLength={6} value={tgCode}
                onChange={(e) => setTgCode(e.target.value.replace(/\D/g, ''))} required />
              {state.tgErr && <div className="form-error mt-1">{state.tgErr}</div>}
              {state.tgOk && <div className="form-success mt-2">{state.tgOk}</div>}
              <button className="btn btn-navy mt-2" disabled={state.tgBusy} type="submit">
                {state.tgBusy ? 'Linking…' : 'Link account'}
              </button>
            </form>
          )}
        </div>
      </div>

      <div className="card mt-2">
        <h3>Your investments</h3>
        {positions.length === 0 && <p className="text-muted mb-0">You have no investments yet.</p>}
        {positions.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Plan</th><th className="num">Principal</th><th className="num">Interest</th><th className="num">Current value</th><th>Status</th></tr>
              </thead>
              <tbody>
                {positions.map((p) => (
                  <tr key={p.id}>
                    <td>{p.offeringTitle}</td>
                    <td className="num">{money(p.principal)}</td>
                    <td className="num">{money(p.accrued)}</td>
                    <td className="num">{money(p.currentValue)}</td>
                    <td><span className={`badge ${p.status === 'active' ? 'badge-green' : p.status === 'pending' ? 'badge-amber' : 'badge-navy'}`}>{p.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card mt-2">
        <h3>Support requests & legal issues</h3>
        {tickets.length === 0 && <p className="text-muted mb-0">You have not submitted any support requests.</p>}
        {tickets.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>#</th><th>Subject</th><th>Status</th><th>Opened</th></tr>
              </thead>
              <tbody>
                {tickets.map((t) => (
                  <tr key={t.id}>
                    <td>{t.id}</td>
                    <td>{t.subject}</td>
                    <td><span className={`badge ${t.status === 'closed' ? 'badge-navy' : 'badge-amber'}`}>{t.status}</span></td>
                    <td>{fmtDate(t.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </>
  );
}

