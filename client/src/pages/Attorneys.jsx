import { Link } from 'react-router-dom';

// Placeholder roster: replace each entry with the firm's actual attorneys,
// bar numbers and jurisdictions before publishing. Do not publish invented
// credentials.
const ATTORNEYS = [
  { name: 'Attorney name — placeholder', title: 'Managing Partner', focus: 'Business & corporate law · Real estate', bar: 'Bar admission placeholder — replace with actual jurisdiction and number' },
  { name: 'Attorney name — placeholder', title: 'Partner', focus: 'Estate planning · Asset protection', bar: 'Bar admission placeholder — replace with actual jurisdiction and number' },
  { name: 'Attorney name — placeholder', title: 'Senior Counsel', focus: 'Securities & investment agreements · Business litigation', bar: 'Bar admission placeholder — replace with actual jurisdiction and number' }
];

export default function Attorneys() {
  return (
    <>
      <section className="hero" style={{ padding: '64px 0' }}>
        <div className="container">
          <span className="hero-eyebrow">Our Team</span>
          <h1 style={{ fontSize: 'clamp(1.8rem, 3.6vw, 2.6rem)' }}>Attorneys</h1>
          <p className="lead">
            Experienced lawyers focused on practical outcomes for clients.
          </p>
        </div>
      </section>

      <section className="section bg-white">
        <div className="container">
          <div className="grid grid-3">
            {ATTORNEYS.map((a) => (
              <div key={a.name} className="card">
                <div style={{
                  height: 120, borderRadius: 6, background: 'linear-gradient(135deg,#14283F,#27496E)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#C5A66A', fontFamily: 'var(--serif)', fontSize: '1.6rem', marginBottom: 18
                }}>
                  GAL
                </div>
                <h3 style={{ marginBottom: 4 }}>{a.name}</h3>
                <p className="text-gold" style={{ fontWeight: 600, fontSize: '0.88rem' }}>{a.title}</p>
                <p className="text-muted">{a.focus}</p>
                <p className="text-muted" style={{ fontSize: '0.8rem' }}>{a.bar}</p>
              </div>
            ))}
          </div>

          <div className="disclosure mt-3">
            <strong>Verification notice.</strong> The profiles above are structural placeholders
            pending confirmation of the firm's actual attorneys. Replace them with real names,
            admissions and biographies — do not publish invented credentials — and link each
            attorney to their state bar listing where available.
          </div>

          <div className="mt-3">
            <Link to="/contact" className="btn btn-navy">Contact the firm</Link>
          </div>
        </div>
      </section>
    </>
  );
}
