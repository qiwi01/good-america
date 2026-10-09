export default function Terms() {
  return (
    <section className="section bg-white">
      <div className="container prose">
        <h1>Terms of Use</h1>
        <p className="text-muted">Last updated: {new Date().toLocaleDateString('en-US', { dateStyle: 'long' })}</p>

        <h2>1. Acceptance</h2>
        <p>
          By accessing this website you agree to these terms. If you do not agree, do not use the site.
        </p>

        <h2>2. Nature of this website</h2>
        <p>
          This website provides (a) general information about legal services offered by Good America
          Law Firm and (b) educational information about investments, plus a client portal for
          record-keeping. Nothing on this site is legal advice, investment advice, or an offer to buy
          or sell any security.
        </p>

        <h2>3. No attorney-client relationship</h2>
        <p>
          Viewing this site, reading its articles, or sending a message does not create an
          attorney-client relationship. That relationship begins only upon a written engagement
          agreement with the firm.
        </p>

        <h2>4. No guarantee of returns</h2>
        <p>
          Investments are not deposits, are not bank guaranteed, and may lose value. Past performance
          does not predict future results. Any information displayed in the client portal reflects
          recorded transactions and valuations and is not a promise of future performance. A displayed
          valuation is not cash available for withdrawal.
        </p>

        <h2>5. Accounts</h2>
        <p>
          You are responsible for maintaining the confidentiality of your credentials and for all
          activity under your account. Provide accurate information and notify the firm of any
          unauthorized access. Accounts may be suspended for fraud, abuse, or violation of these terms.
        </p>

        <h2>6. Prohibited conduct</h2>
        <ul>
          <li>Providing false identity or payment information.</li>
          <li>Attempting to access other accounts or disrupt the service.</li>
          <li>Using the site for any unlawful purpose.</li>
        </ul>

        <h2>7. Limitation of liability</h2>
        <p>
          The site is provided “as is.” To the maximum extent permitted by law, the firm disclaims
          liability for damages arising from use of the site or reliance on its content.
        </p>

        <h2>8. Governing law</h2>
        <p>
          These terms are governed by the laws of the state in which the firm is registered, without
          regard to conflict-of-law principles.
        </p>

        <h2>9. Changes</h2>
        <p>
          We may update these terms. Continued use after changes constitutes acceptance of the
          revised terms.
        </p>
      </div>
    </section>
  );
}
