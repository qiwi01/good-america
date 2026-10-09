export default function About() {
  return (
    <>
      <section className="hero" style={{ padding: '64px 0' }}>
        <div className="container">
          <span className="hero-eyebrow">About the Firm</span>
          <h1 style={{ fontSize: 'clamp(1.8rem, 3.6vw, 2.6rem)' }}>
            A practice built on clarity, diligence and candor.
          </h1>
        </div>
      </section>

      <section className="section bg-white">
        <div className="container prose">
          <h2>Who we are</h2>
          <p>
            Good America Law Firm provides legal counsel to individuals, families and businesses
            across business, real estate, investment and personal legal matters. The firm's approach
            is straightforward: understand the client's goal, explain the options and their risks in
            plain language, and document every decision carefully.
          </p>
          <p>
            Alongside its legal practice, the firm publishes investment education — structured,
            plain-language information about how different investment categories work, what they
            cost, and what can go wrong — so readers can make informed decisions before committing
            capital to any operator.
          </p>

          <div className="disclosure">
            <strong>Note on identity.</strong> Attorney names, bar admissions, office address and
            licensing details published on this site must match the firm's actual registrations.
            Verify credentials with the relevant state bar before engaging any attorney.
          </div>

          <h2>How we work</h2>
          <ul>
            <li>Written engagement terms and scope for every matter.</li>
            <li>Conflicts checks before any representation begins.</li>
            <li>Regular, plain-language communication — no surprise bills.</li>
            <li>Strict confidentiality of client information.</li>
          </ul>

          <h2>Investment information vs. legal services</h2>
          <p>
            Legal services and investment information are separate offerings of this site. Engaging
            the firm as counsel does not invest your money, and reading the firm's investment
            education does not create an attorney-client relationship. Any investment is made with
            the identified operator under that operator's own documentation.
          </p>
        </div>
      </section>
    </>
  );
}
