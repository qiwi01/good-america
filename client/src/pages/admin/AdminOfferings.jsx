import { useEffect, useState } from 'react';
import { api, money, fmtDate } from '../../services/api.js';

export default function AdminOfferings() {
  const [offerings, setOfferings] = useState([]);
  const [editing, setEditing] = useState(null);
  const [state, setState] = useState({});

  const load = () => api.get('/admin/offerings').then((d) => setOfferings(d.offerings)).catch((e) => setState({ err: e.message }));
  useEffect(() => { load(); }, []);

  const empty = {
    title: '', category: 'real_estate', tagline: '', operator_name: '', summary: '', strategy: '',
    minimum_amount: '', fees: '', returns_text: '', risks: '', term_text: '', withdrawal_text: '',
    eligibility_text: '', status: 'draft', sort_order: 0
  };

  const save = async (e) => {
    e.preventDefault();
    setState({ busy: true });
    try {
      if (editing.id) await api.put(`/admin/offerings/${editing.id}`, editing);
      else await api.post('/admin/offerings', editing);
      setEditing(null);
      setState({ ok: 'Offering saved.' });
      load();
    } catch (err) { setState({ busy: false, err: err.message }); }
  };

  const set = (k) => (e) => setEditing({ ...editing, [k]: e.target.value });

  return (
    <>
      <div className="page-title">
        <h1>Offerings</h1>
        <button className="btn btn-gold btn-sm" onClick={() => { setEditing({ ...empty }); setState({}); }}>
          + New offering
        </button>
      </div>

      {state.err && <div className="form-error" style={{ marginBottom: 18 }}>{state.err}</div>}
      {state.ok && <div className="form-success" style={{ marginBottom: 18 }}>{state.ok}</div>}

      {editing && (
        <form className="card form wide" onSubmit={save} style={{ marginBottom: 26 }}>
          <h3>{editing.id ? `Edit #${editing.id}` : 'New offering'}</h3>
          <div className="form-row">
            <div><label>Title</label><input value={editing.title} onChange={set('title')} required /></div>
            <div>
              <label>Category</label>
              <select value={editing.category} onChange={set('category')}>
                <option value="real_estate">Real estate</option>
                <option value="private_funds">Private funds</option>
                <option value="retirement">Retirement plans</option>
                <option value="legal_support">Legal support</option>
              </select>
            </div>
          </div>
          <div className="form-row">
            <div><label>Tagline</label><input value={editing.tagline || ''} onChange={set('tagline')} /></div>
            <div><label>Operator (legal entity name)</label><input value={editing.operator_name || ''} onChange={set('operator_name')} /></div>
          </div>
          <div className="form-row">
            <div><label>Minimum amount (USD)</label><input inputMode="decimal" value={editing.minimum_amount || ''} onChange={set('minimum_amount')} /></div>
            <div>
              <label>Status</label>
              <select value={editing.status} onChange={set('status')}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="closed">Closed</option>
              </select>
            </div>
          </div>
          {[
            ['summary', 'What this investment is'], ['strategy', 'Strategy'],
            ['fees', 'Fees & expenses'], ['returns_text', 'How returns are determined'],
            ['risks', 'Risks'], ['term_text', 'Term & holding period'],
            ['withdrawal_text', 'Withdrawals & exit'], ['eligibility_text', 'Eligibility']
          ].map(([k, label]) => (
            <div key={k}>
              <label>{label}</label>
              <textarea rows={3} value={editing[k] || ''} onChange={set(k)} />
            </div>
          ))}
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-navy" disabled={state.busy} type="submit">Save offering</button>
            <button className="btn btn-outline" type="button" onClick={() => setEditing(null)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>#</th><th>Title</th><th>Category</th><th>Operator</th><th className="num">Min.</th><th>Status</th><th></th></tr>
          </thead>
          <tbody>
            {offerings.map((o) => (
              <tr key={o.id}>
                <td>{o.id}</td>
                <td>{o.title}</td>
                <td>{o.category}</td>
                <td>{o.operator_name || '—'}</td>
                <td className="num">{Number(o.minimum_amount) > 0 ? money(o.minimum_amount) : '—'}</td>
                <td>
                  <span className={`badge ${o.status === 'published' ? 'badge-green' : o.status === 'closed' ? 'badge-red' : 'badge-amber'}`}>
                    {o.status}
                  </span>
                </td>
                <td><button className="btn btn-outline btn-sm" onClick={() => { setEditing(o); setState({}); }}>Edit</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="disclosure mt-3">
        <strong>Publishing rule.</strong> Only publish an offering once its operator identity, fee
        schedule, risk disclosures and documents are final and legally reviewed. Draft offerings are
        invisible to the public.
      </div>
    </>
  );
}
