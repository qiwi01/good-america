import { Link } from 'react-router-dom';

const FAQS = [
  ['Is this a law firm or an investment platform?',
   'Both kinds of information live on this site, but they are separate. Good America Law Firm provides legal services. Investment offerings are operated by the identified operator named on each offering page. The firm does not guarantee any investment return.'],
  ['How do I create an account?',
   'Register with your email, verify the link we send you, and log in. Securing your account with two-factor authentication is strongly recommended.'],
  ['How do I fund my account?',
   'Submit a deposit request through your portal using an approved method — cryptocurrency, Zelle, Venmo or debit card. Your request shows payment instructions and a reference code. Funds are credited to your account only after the payment is received and confirmed by an authorized administrator.'],
  ['Do you accept gift cards?',
   'No. Gift cards are not accepted for investment funding under any circumstances.'],
  ['How quickly are deposits credited?',
   'After you submit proof or reference of payment, an administrator verifies the transfer. Confirmation timing depends on the method — network confirmation for cryptocurrency, settlement for card payments, and receipt verification for transfers.'],
  ['Can I withdraw at any time?',
   'Uninvested cash can be requested for withdrawal from your portal; requests are reviewed and approved by an authorized administrator. Money committed to an investment follows that offering’s term and exit rules, which may restrict or delay withdrawals.'],
  ['Are returns guaranteed?',
   'No. Investments are not deposits and are not guaranteed. You may lose some or all of your principal. Any figures shown in your portal are records of actual transactions and valuations, not promises of future performance.'],
  ['How is my money kept safe?',
   'Every balance is computed from an append-only transaction ledger — balances are never edited directly. Sensitive actions are recorded in an immutable audit log, and access requires authenticated sessions with role-based permissions.'],
  ['Who do I contact with a complaint?',
   'Submit a support ticket from your portal or use the contact page. Complaints are logged and reviewed by an authorized person; you will receive tracking updates.'],
  ['Does reading this site create an attorney-client relationship?',
   'No. An attorney-client relationship begins only with a written engagement agreement from the firm.']
];

export default function Faqs() {
  return (
    <>
      <section className="hero" style={{ padding: '64px 0' }}>
        <div className="container">
          <span className="hero-eyebrow">FAQ</span>
          <h1 style={{ fontSize: 'clamp(1.8rem, 3.6vw, 2.6rem)' }}>Frequently Asked Questions</h1>
        </div>
      </section>

      <section className="section bg-white">
        <div className="container prose" style={{ maxWidth: 860 }}>
          {FAQS.map(([q, a]) => (
            <details key={q} className="card" style={{ marginBottom: 14, padding: '20px 24px' }}>
              <summary style={{ fontWeight: 600, cursor: 'pointer', color: 'var(--navy)' }}>{q}</summary>
              <p className="text-muted" style={{ marginTop: 12, marginBottom: 0 }}>{a}</p>
            </details>
          ))}
          <div className="mt-3">
            <Link to="/contact" className="btn btn-navy">Ask another question</Link>
          </div>
        </div>
      </section>
    </>
  );
}
