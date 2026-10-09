import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api.js';

export default function Register() {
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '', password: '' });
  const [state, setState] = useState({ busy: false, err: null, ok: null, url: null });

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, err: null, ok: null, url: null });
    try {
      const data = await api.post('/auth/register', form);
      setState({
        busy: false,
        ok: 'Account created. Check your inbox for the verification link, then sign in.',
        url: data.verificationUrl || null
      });
    } catch (err) {
      setState({ busy: false, err: err.message, ok: null });
    }
  };

  if (state.ok) {
    return (
      <section className="section">
        <div className="container">
          <div className="card" style={{ maxWidth: 520, margin: '0 auto' }}>
            <h1 style={{ fontSize: '1.5rem', marginTop: 0 }}>Verify your email</h1>
            <div className="form-success">{state.ok}</div>
            {state.url && (
              <p className="hint mt-2">
                Dev mode — verification link: <a href={state.url}>{state.url}</a>
              </p>
            )}
            <Link to="/login" className="btn btn-navy mt-2">Go to login</Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="section">
      <div className="container">
        <div className="card" style={{ maxWidth: 520, margin: '0 auto' }}>
          <h1 style={{ fontSize: '1.6rem', marginTop: 0 }}>Create Your Account</h1>
          <p className="text-muted">Secure access to your investment records and documents.</p>
          <form className="form" onSubmit={submit} style={{ maxWidth: 'none' }}>
            <div className="form-row">
              <div>
                <label htmlFor="firstName">First name</label>
                <input id="firstName" value={form.firstName} onChange={set('firstName')} required />
              </div>
              <div>
                <label htmlFor="lastName">Last name</label>
                <input id="lastName" value={form.lastName} onChange={set('lastName')} required />
              </div>
            </div>
            <div>
              <label htmlFor="email">Email</label>
              <input id="email" type="email" autoComplete="email" value={form.email} onChange={set('email')} required />
            </div>
            <div>
              <label htmlFor="phone">Phone (optional)</label>
              <input id="phone" type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} />
            </div>
            <div>
              <label htmlFor="password">Password</label>
              <input id="password" type="password" autoComplete="new-password" minLength={10} value={form.password} onChange={set('password')} required />
              <p className="hint">At least 10 characters.</p>
            </div>
            {state.err && <div className="form-error">{state.err}</div>}
            <button className="btn btn-gold" disabled={state.busy} type="submit">
              {state.busy ? 'Creating…' : 'Create account'}
            </button>
          </form>
          <p className="hint mt-2">
            Already registered? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </div>
    </section>
  );
}
