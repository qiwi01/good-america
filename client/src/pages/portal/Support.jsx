import { useEffect, useState } from 'react';
import { api, fmtDate } from '../../services/api.js';

export default function Support() {
  const [tickets, setTickets] = useState([]);
  const [replies, setReplies] = useState([]);
  const [form, setForm] = useState({ subject: '', message: '' });
  const [reply, setReply] = useState({});
  const [state, setState] = useState({});
  const [openId, setOpenId] = useState(null);

  const load = () => {
    api.get('/support/tickets')
      .then((d) => { setTickets(d.tickets); setReplies(d.replies); })
      .catch((e) => setState({ err: e.message }));
  };
  useEffect(load, []);

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true });
    try {
      await api.post('/support/tickets', form);
      setForm({ subject: '', message: '' });
      setState({ ok: 'Ticket created — our team will respond here.' });
      load();
    } catch (err) { setState({ busy: false, err: err.message }); }
  };

  const sendReply = async (ticketId) => {
    try {
      await api.post(`/support/tickets/${ticketId}/replies`, { message: reply[ticketId] || '' });
      setReply({ ...reply, [ticketId]: '' });
      load();
    } catch (err) { setState({ err: err.message }); }
  };

  const ticketReplies = (id) => replies.filter((r) => r.ticket_id === id);

  return (
    <>
      <div className="page-title"><h1>Support</h1></div>

      <div className="grid grid-2">
        <div className="card">
          <h3>Open a ticket</h3>
          <form className="form" onSubmit={submit} style={{ maxWidth: 'none' }}>
            <div>
              <label htmlFor="subj">Subject</label>
              <input id="subj" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} required />
            </div>
            <div>
              <label htmlFor="msg">Message</label>
              <textarea id="msg" rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required />
            </div>
            {state.err && <div className="form-error">{state.err}</div>}
            {state.ok && <div className="form-success">{state.ok}</div>}
            <button className="btn btn-gold" disabled={state.busy} type="submit">
              {state.busy ? 'Sending…' : 'Submit ticket'}
            </button>
          </form>
          <p className="hint mt-1">
            Include your full name and any payment reference in the message so we can assist quickly.
            Complaints submitted here are logged and tracked.
          </p>
        </div>

        <div className="card">
          <h3>Your tickets</h3>
          {tickets.length === 0 && <div className="empty">No tickets yet.</div>}
          {tickets.map((t) => (
            <div key={t.id} style={{ borderBottom: '1px solid var(--line)', padding: '14px 0' }}>
              <div className="flex-between">
                <strong style={{ color: 'var(--navy)' }}>{t.subject}</strong>
                <span className={`badge ${t.status === 'closed' ? 'badge-navy' : t.status === 'answered' ? 'badge-green' : 'badge-amber'}`}>
                  {t.status}
                </span>
              </div>
              <div className="text-muted" style={{ fontSize: '0.86rem' }}>{fmtDate(t.created_at)}</div>
              <button className="btn btn-outline btn-sm mt-1" onClick={() => setOpenId(openId === t.id ? null : t.id)}>
                {openId === t.id ? 'Hide conversation' : `View conversation (${ticketReplies(t.id).length})`}
              </button>
              {openId === t.id && (
                <div style={{ marginTop: 12, background: '#F7F9FB', borderRadius: 8, padding: 14 }}>
                  <p style={{ marginBottom: 10 }}>{t.message}</p>
                  {ticketReplies(t.id).map((r) => (
                    <div key={r.id} style={{ borderTop: '1px solid var(--line)', paddingTop: 8, marginTop: 8 }}>
                      <div className="hint">{fmtDate(r.created_at)}</div>
                      <p style={{ marginBottom: 6 }}>{r.message}</p>
                    </div>
                  ))}
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      placeholder="Write a reply…"
                      value={reply[t.id] || ''}
                      onChange={(e) => setReply({ ...reply, [t.id]: e.target.value })}
                    />
                    <button className="btn btn-navy btn-sm" onClick={() => sendReply(t.id)}>Send</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
