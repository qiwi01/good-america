import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';

export default function Contact() {
  const { user } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [state, setState] = useState({ busy: false, ok: null, err: null });

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, ok: null, err: null });
    if (user) {
      try {
        await api.post('/support/tickets', { subject: form.subject, message: form.message });
        setState({ busy: false, ok: 'Message received — a reference was created in your portal. We will respond during business hours.', err: null });
        setForm({ name: form.name, email: form.email, subject: '', message: '' });
      } catch (err) {
        setState({ busy: false, ok: null, err: err.message });
      }
    } else {
      // Logged-out visitors: messages are routed to support after login to
      // keep an auditable record tied to a verified account.
      setState({
        busy: false,
        ok: 'Thank you. To keep a trackable record of your request, please create an account or log in and send your message through the portal — or call the office directly.',
        err: null
      });
    }
  };

  return (
    <>
      <section className="hero" style={{ padding: '64px 0' }}>
        <div className="container">
          <span className="hero-eyebrow">Contact</span>
          <h1 style={{ fontSize: 'clamp(1.8rem, 3.6vw, 2.6rem)' }}>Get in Touch</h1>
          <p className="lead">
            Consultation requests, investor questions and general enquiries — we respond during
            business hours.
          </p>
        </div>
      </section>

      <section className="section bg-white">
        <div className="container grid grid-2">
          <div>
            <h2>Send a message</h2>
            <form className="form" onSubmit={submit}>
              <div className="form-row">
                <div>
                  <label htmlFor="name">Name</label>
                  <input id="name" value={form.name} onChange={set('name')} required />
                </div>
                <div>
                  <label htmlFor="email">Email</label>
                  <input id="email" type="email" value={form.email} onChange={set('email')} required />
                </div>
              </div>
              <div>
                <label htmlFor="subject">Subject</label>
                <input id="subject" value={form.subject} onChange={set('subject')} required />
              </div>
              <div>
                <label htmlFor="message">Message</label>
                <textarea id="message" rows={6} value={form.message} onChange={set('message')} required />
              </div>
              {state.err && <div className="form-error">{state.err}</div>}
              {state.ok && <div className="form-success">{state.ok}</div>}
              <button className="btn btn-gold" disabled={state.busy} type="submit">
                {state.busy ? 'Sending…' : 'Send message'}
              </button>
            </form>
          </div>

          <div>
            <h2>Office</h2>
            <div className="card">
              <p>
                <strong>Good America Law Firm</strong><br />
                <span className="text-muted">
                  [Office address — insert the firm’s actual registered address before publishing]
                </span>
              </p>
              <p>
                <strong>Phone:</strong> [insert actual office phone]<br />
                <strong>Email:</strong> [insert actual office email]
              </p>
              <p className="text-muted" style={{ fontSize: '0.85rem', marginBottom: 0 }}>
                Hours: Monday–Friday, 9:00 AM – 5:00 PM (local time). Do not send confidential
                information until an attorney-client relationship has been established.
              </p>
            </div>
            <div className="disclosure mt-2">
              <strong>Investor complaints</strong> can also be submitted from your client portal so
              that a tracked, auditable record is created.
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
