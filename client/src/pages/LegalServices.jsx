import { Link } from 'react-router-dom';

const PRACTICE_AREAS = [
  ['Business & Corporate Law', 'Entity formation, governance, shareholder agreements, commercial contracts and ongoing outside general counsel for growing businesses.'],
  ['Real Estate', 'Residential and commercial purchases, sales, financing, leases, title issues and development agreements.'],
  ['Investment & Securities Review', 'Attorney review of investment agreements, private fund documents, subscription packages and related disclosures where the firm is qualified to act.'],
  ['Estate & Asset Planning', 'Wills, trusts, powers of attorney and succession strategies for families and business owners.'],
  ['Litigation & Dispute Resolution', 'Contract disputes, partnership disagreements, mediation, arbitration and litigation in state and federal courts where admitted.'],
  ['Immigration', 'Family-based and employment-based immigration matters, petitions and status applications.'],
  ['Employment Matters', 'Employment agreements, handbooks, restrictive covenants and workplace dispute advice.'],
  ['Nonprofit & Regulatory', 'Formation and compliance guidance for nonprofit organizations and regulated activities.']
];

export default function LegalServices() {
  return (
    <>
      <section className="hero" style={{ padding: '64px 0' }}>
        <div className="container">
          <span className="hero-eyebrow">Legal Services</span>
          <h1 style={{ fontSize: 'clamp(1.8rem, 3.6vw, 2.6rem)' }}>Practice Areas</h1>
          <p className="lead">
            Careful, well-documented legal work for individuals and businesses — explained in plain language.
          </p>
        </div>
      </section>

      <section className="section bg-white">
        <div className="container">
          <div className="grid grid-2">
            {PRACTICE_AREAS.map(([title, text], i) => (
              <div key={title} className="card">
                <span className="card-num">{String(i + 1).padStart(2, '0')}</span>
                <h3>{title}</h3>
                <p className="text-muted mb-0">{text}</p>
              </div>
            ))}
          </div>

          <div className="disclosure mt-3">
            <strong>Attorney advertising.</strong> The information on this website is for general
            information only and is not legal advice. An attorney-client relationship is formed only
            by a written engagement agreement. Prior results do not guarantee a similar outcome.
            The firm practices only in jurisdictions where its attorneys are licensed.
          </div>

          <div className="mt-3 flex-between">
            <span className="text-muted">Not sure which area fits your matter?</span>
            <Link to="/contact" className="btn btn-navy">Request a consultation</Link>
          </div>
        </div>
      </section>
    </>
  );
}
