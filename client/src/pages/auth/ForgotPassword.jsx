import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api.js';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ busy: false, ok: false, err: null, url: null });

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, ok: false, err: null, url: null });
    try {
      const data = await api.post('/auth/forgot-password', { email });
      setState({ busy: false, ok: true, err: null, url: data.resetUrl || null });
    } catch (err) {
      setState({ busy: false, ok: false, err: err.message, url: null });
    }
  };

  return (
    <section className="section">
      <div className="container">
        <div className="card" style={{ maxWidth: 480, margin: '0 auto' }}>
          <h1 style={{ fontSize: '1.5rem', marginTop: 0 }}>Reset Password</h1>
          {state.ok ? (
            <>
              <div className="form-success">
                If an account exists for that email, a reset link has been sent.
              </div>
              <p className="hint mt-2">The link expires in one hour.</p>
            </>
          ) : (
            <form className="form" onSubmit={submit} style={{ maxWidth: 'none' }}>
              <div>
                <label htmlFor="email">Email</label>
                <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              {state.err && <div className="form-error">{state.err}</div>}
              <button className="btn btn-gold" disabled={state.busy} type="submit">
                {state.busy ? 'Sending…' : 'Send reset link'}
              </button>
            </form>
          )}
          <p className="hint mt-2">
            <Link to="/login">Back to login</Link>
          </p>
        </div>
      </div>
    </section>
  );
}
