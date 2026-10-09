export default function Privacy() {
  return (
    <section className="section bg-white">
      <div className="container prose">
        <h1>Privacy Policy</h1>
        <p className="text-muted">Last updated: {new Date().toLocaleDateString('en-US', { dateStyle: 'long' })}</p>

        <h2>Information we collect</h2>
        <p>
          We collect information you provide when creating an account (name, email address, phone
          number), when submitting deposit or withdrawal requests (payment references), and when
          contacting support. We also record standard technical data such as IP address and session
          timestamps for security and audit purposes.
        </p>

        <h2>How we use your information</h2>
        <ul>
          <li>To create and secure your account, and to verify your identity where required.</li>
          <li>To process and record financial transactions you initiate.</li>
          <li>To respond to support requests and complaints you submit.</li>
          <li>To maintain security, prevent fraud, and keep required audit records.</li>
          <li>To comply with legal obligations.</li>
        </ul>

        <h2>How we protect your information</h2>
        <p>
          Passwords are stored only as salted cryptographic hashes. Sessions use secure, HttpOnly
          cookies. Sensitive actions are recorded in an immutable audit log. Access to client data is
          restricted by role and limited to personnel who need it.
        </p>

        <h2>Sharing</h2>
        <p>
          We do not sell personal information. Information is shared only with service providers
          necessary to operate the service, or where required by law or legal process.
        </p>

        <h2>Retention</h2>
        <p>
          Financial and audit records are retained for the period required by applicable law and
          regulation. Other personal data is retained only as long as needed for the purposes above.
        </p>

        <h2>Your rights</h2>
        <p>
          You may request access to, correction of, or deletion of your personal information, subject
          to recordkeeping obligations. Contact the firm through the contact page to make a request.
        </p>

        <h2>Contact</h2>
        <p>Questions about this policy can be submitted through the contact page.</p>
      </div>
    </section>
  );
}
