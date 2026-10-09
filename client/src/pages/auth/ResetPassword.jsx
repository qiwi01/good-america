import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../services/api.js';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token');
  const [password, setPassword] = useState('');
  const [state, setState] = useState({ busy: false, err: null });

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, err: null });
    try {
      await api.post('/auth/reset-password', { token, password });
      navigate('/login');
    } catch (err) {
      setState({ busy: false, err: err.message });
    }
  };

  return (
    <section className="section">
      <div className="container">
        <div className="card" style={{ maxWidth: 480, margin: '0 auto' }}>
          <h1 style={{ fontSize: '1.5rem', marginTop: 0 }}>Choose a New Password</h1>
          {!token && <div className="form-error">Missing reset token. Request a new link.</div>}
          <form className="form" onSubmit={submit} style={{ maxWidth: 'none' }}>
            <div>
              <label htmlFor="password">New password</label>
              <input id="password" type="password" autoComplete="new-password" minLength={10}
                value={password} onChange={(e) => setPassword(e.target.value)} required />
              <p className="hint">At least 10 characters.</p>
            </div>
            {state.err && <div className="form-error">{state.err}</div>}
            <button className="btn btn-gold" disabled={state.busy || !token} type="submit">
              {state.busy ? 'Updating…' : 'Update password'}
            </button>
          </form>
          <p className="hint mt-2"><Link to="/login">Back to login</Link></p>
        </div>
      </div>
    </section>
  );
}
