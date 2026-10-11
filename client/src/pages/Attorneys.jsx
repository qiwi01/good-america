import { Link } from 'react-router-dom';

// Illustrative roster with stock portraits. Replace each name, photo, title
// and bar admission with the firm's real attorneys and jurisdictions before
// publishing. Do not present these as actual licensed attorneys.
const ATTORNEYS = [
  {
    name: 'James R. Whitfield',
    title: 'Managing Partner',
    focus: 'Business & corporate law · Real estate',
    bar: 'Bar admission — replace with actual jurisdiction and number',
    photo: 'https://i.pravatar.cc/320?img=12'
  },
  {
    name: 'Marcus D. Ellison',
    title: 'Partner',
    focus: 'Estate planning · Asset protection',
    bar: 'Bar admission — replace with actual jurisdiction and number',
    photo: 'https://i.pravatar.cc/320?img=33'
  },
  {
    name: 'Danielle S. Okafor',
    title: 'Senior Counsel',
    focus: 'Securities & investment agreements · Business litigation',
    bar: 'Bar admission — replace with actual jurisdiction and number',
    photo: 'https://i.pravatar.cc/320?img=45'
  }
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
              <div key={a.name} className="card attorney-card">
                <div className="attorney-photo">
                  <img src={a.photo} alt={a.name} loading="lazy" />
                </div>
                <h3 style={{ marginBottom: 4 }}>{a.name}</h3>
                <p className="text-gold" style={{ fontWeight: 600, fontSize: '0.88rem' }}>{a.title}</p>
                <p className="text-muted">{a.focus}</p>
                <p className="text-muted" style={{ fontSize: '0.8rem' }}>{a.bar}</p>
              </div>
            ))}
          </div>

          <div className="mt-3">
            <Link to="/contact" className="btn btn-navy">Contact the firm</Link>
          </div>
        </div>
      </section>
    </>
  );
}
