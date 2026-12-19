import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ email: '', password: '', mfaCode: '' });
  const [needsMfa, setNeedsMfa] = useState(false);
  const [state, setState] = useState({ busy: false, err: null });

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const next = params.get('next');
  const isAdminLogin = next ? (next.startsWith('/admin') || next.startsWith('/mini-admin')) : false;

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, err: null });
    try {
      const user = await login(form);
      const isSuper = user.role === 'admin' || user.role === 'compliance';
      const isMini = user.role === 'mini_admin';
      if (next && next.startsWith('/')) {
        if (next.startsWith('/admin') && !isSuper) {
          navigate(isMini ? '/mini-admin' : '/portal');
        } else if (next.startsWith('/mini-admin') && !isSuper && !isMini) {
          navigate('/portal');
        } else {
          navigate(next);
        }
      }
      else if (isSuper) navigate('/admin');
      else if (isMini) navigate('/mini-admin');
      else navigate('/portal');
    } catch (err) {
      if (err.message === 'MFA_CODE_REQUIRED') {
        setNeedsMfa(true);
        setState({ busy: false, err: 'Enter the 6-digit code from your authenticator app.' });
      } else {
        setState({ busy: false, err: err.message });
      }
    }
  };

  return (
    <section className="section">
      <div className="container">
        <div className="card" style={{ maxWidth: 480, margin: '0 auto' }}>
          <h1 style={{ fontSize: '1.6rem', marginTop: 0 }}>{isAdminLogin ? 'Staff login' : 'Client Login'}</h1>
          <form className="form" onSubmit={submit} style={{ maxWidth: 'none' }}>
            <div>
              <label htmlFor="email">Email</label>
              <input id="email" type="email" autoComplete="email" value={form.email} onChange={set('email')} required />
            </div>
            <div>
              <label htmlFor="password">Password</label>
              <input id="password" type="password" autoComplete="current-password" value={form.password} onChange={set('password')} required />
            </div>
            {needsMfa && (
              <div>
                <label htmlFor="mfa">Authentication code</label>
                <input id="mfa" inputMode="numeric" autoComplete="one-time-code" placeholder="123456" value={form.mfaCode} onChange={set('mfaCode')} required />
              </div>
            )}
            {state.err && <div className="form-error">{state.err}</div>}
            <button className="btn btn-gold" disabled={state.busy} type="submit">
              {state.busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
          <div className="mt-2" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem' }}>
            <Link to="/forgot-password">Forgot password?</Link>
            <Link to="/register">Create account</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
