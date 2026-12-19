import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, moneyBoth, fmtDate } from '../../services/api.js';

/**
 * Entry point for the mini admin: find one user.
 *
 * There is no user list on purpose — the API only answers a search with at
 * least three characters and returns at most ten matches, so this screen cannot
 * be used to browse the client base.
 */
export default function MiniSearch() {
  const [q, setQ] = useState('');
  const [results, setResults] = useState(null);
  const [state, setState] = useState({ busy: false, err: '' });

  const submit = async (e) => {
    e.preventDefault();
    const term = q.trim();
    // A numeric user ID is an exact lookup; names/emails need 3 characters.
    const isId = /^#?\d+$/.test(term);
    if (!isId && term.length < 3) {
      setResults(null);
      setState({ busy: false, err: 'Enter at least 3 characters of the email or name, or a full user ID.' });
      return;
    }
    setState({ busy: true, err: '' });
    try {
      const data = await api.get(`/admin/users/search?q=${encodeURIComponent(term)}`);
      setResults(data.users || []);
      setState({ busy: false, err: '' });
    } catch (err) {
      setResults(null);
      setState({ busy: false, err: err.message });
    }
  };

  return (
    <>
      <div className="page-title">
        <div>
          <h1>Find a client</h1>
          <p className="text-muted mb-0">
            Search by email, full name or user ID. You can only open one account at a time.
          </p>
        </div>
      </div>

      <div className="card">
        <form className="search-bar" onSubmit={submit}>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="e.g. jane@example.com, Jane Doe, or 42"
            aria-label="Search clients by email, name or user ID"
            autoFocus
          />
          <button className="btn btn-navy" type="submit" disabled={state.busy}>
            {state.busy ? 'Searching…' : 'Search'}
          </button>
        </form>
        <p className="hint mt-1 mb-0">
          The full client list is not available here. Enter at least 3 characters — only exact
          matches are shown, never a directory.
        </p>
      </div>

      {state.err && <div className="form-error mt-2">{state.err}</div>}

      {results && results.length === 0 && (
        <div className="empty mt-2">
          No account matches that search. Check the spelling, or ask a super admin to look it up.
        </div>
      )}

      {results && results.length > 0 && (
        <div className="mt-2">
          <h2 className="plans-heading" style={{ marginTop: 0 }}>
            {results.length} matching {results.length === 1 ? 'account' : 'accounts'}
          </h2>
          <div className="mini-result-grid">
            {results.map((u) => (
              <Link key={u.id} to={`/mini-admin/users/${u.id}`} className="card card-link mini-result">
                <div className="flex-between">
                  <strong>{u.first_name} {u.last_name}</strong>
                  <span className={`badge ${u.status === 'active' ? 'badge-green' : 'badge-red'}`}>{u.status}</span>
                </div>
                <div className="text-muted" style={{ fontSize: '0.9rem' }}>{u.email}</div>
                <div className="hint">
                  #{u.id} · {u.role} · {u.email_verified_at ? 'email verified' : 'email unverified'} ·
                  joined {fmtDate(u.created_at)}
                </div>
                <div className="mini-result-foot">
                  <span className="text-muted" style={{ fontSize: '0.86rem' }}>Cash balance</span>
                  <strong>{moneyBoth(u.cash_balance)}</strong>
                </div>
                <span className="text-gold" style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                  Open account →
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
