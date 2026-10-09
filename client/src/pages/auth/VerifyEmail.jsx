import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../services/api.js';

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [state, setState] = useState({ loading: !!token, err: null, ok: false });

  useEffect(() => {
    if (!token) { setState((s) => ({ ...s, loading: false })); return; }
    api.post('/auth/verify-email', { token })
      .then(() => setState({ loading: false, ok: true, err: null }))
      .catch((err) => setState({ loading: false, ok: false, err: err.message }));
  }, [token]);

  return (
    <section className="section">
      <div className="container">
        <div className="card" style={{ maxWidth: 520, margin: '0 auto' }}>
          <h1 style={{ fontSize: '1.5rem', marginTop: 0 }}>Email Verification</h1>
          {state.loading && <p>Verifying…</p>}
          {state.ok && (
            <>
              <div className="form-success">Your email is verified. You can now sign in and use your account.</div>
              <Link to="/login" className="btn btn-navy mt-2">Sign in</Link>
            </>
          )}
          {state.err && (
            <>
              <div className="form-error">{state.err}</div>
              <p className="hint mt-2">Log in to request a new verification link.</p>
              <Link to="/login" className="btn btn-outline mt-1">Go to login</Link>
            </>
          )}
          {!token && !state.loading && (
            <>
              <p className="text-muted">
                Open the verification link from your email, or log in and request a new one.
              </p>
              <Link to="/login" className="btn btn-navy">Go to login</Link>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
