const ARTICLES = [
  {
    tag: 'Investing',
    title: 'How to read an investment offering before you fund it',
    excerpt: 'A checklist: identify the operator, understand the fee schedule, learn how returns are calculated, and confirm when — or whether — you can withdraw.'
  },
  {
    tag: 'Investing',
    title: 'Valuation vs. cash: why your dashboard number is not your balance',
    excerpt: 'Estimated valuations reflect what a position may be worth. Only your cash balance, derived from recorded ledger entries, is available to withdraw.'
  },
  {
    tag: 'Legal',
    title: 'Five contract terms that deserve a second look',
    excerpt: 'Indemnification, termination, assignment, dispute resolution and limitation of liability — what they mean and why they matter.'
  },
  {
    tag: 'Business',
    title: 'Choosing a business entity: the practical trade-offs',
    excerpt: 'Liability protection, taxes, fundraising and administration — a plain-language comparison of the common structures.'
  },
  {
    tag: 'Real estate',
    title: 'Due diligence checklist for a property purchase',
    excerpt: 'Title, surveys, inspections, zoning, estoppels and financing contingencies — the questions to answer before signing.'
  },
  {
    tag: 'Retirement',
    title: '401(k) basics: contributions, matching and vesting',
    excerpt: 'How employer plans actually work, what vesting schedules mean for your balance, and common mistakes to avoid.'
  }
];

export default function Insights() {
  return (
    <>
      <section className="hero" style={{ padding: '64px 0' }}>
        <div className="container">
          <span className="hero-eyebrow">Insights</span>
          <h1 style={{ fontSize: 'clamp(1.8rem, 3.6vw, 2.6rem)' }}>Articles & Education</h1>
          <p className="lead">Plain-language explainers on legal topics and investment structures.</p>
        </div>
      </section>

      <section className="section bg-white">
        <div className="container">
          <div className="disclosure" style={{ marginBottom: 30 }}>
            Articles are general information, not legal or investment advice, and do not create an
            attorney-client relationship.
          </div>
          <div className="grid grid-3">
            {ARTICLES.map((a) => (
              <article key={a.title} className="card">
                <span className="badge badge-gold">{a.tag}</span>
                <h3 style={{ marginTop: 12 }}>{a.title}</h3>
                <p className="text-muted">{a.excerpt}</p>
                <span className="text-gold" style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                  Full article coming soon
                </span>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
