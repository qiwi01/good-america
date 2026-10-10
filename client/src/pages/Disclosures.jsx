import { Link } from 'react-router-dom';

export default function Disclosures() {
  return (
    <section className="section bg-white">
      <div className="container prose">
        <h1>Disclosures</h1>

        <h2>Our investment plans</h2>
        <p>
          We offer three plans — Starter, Growth and Premier. Each plan has a published amount
          range, a base annual rate, and a term you choose from 2 months to 5 years. Larger plans
          carry higher rates, and every additional year you hold adds to your effective rate.
          Interest compounds every hour once your position is live.
        </p>

        <h2>How interest works</h2>
        <ul>
          <li>Rates are stated as a percentage per year.</li>
          <li>Interest compounds hourly from the moment your position is marked live.</li>
          <li>Holding longer adds a bonus to your effective annual rate.</li>
          <li>Accrued interest is shown as growth on your investment; it is not withdrawable cash.</li>
        </ul>

        <h2>Operator identification</h2>
        <p>
          Investment plans on this site are operated by the entity identified on the relevant plan
          page — not by the law firm, unless the plan page expressly names the firm as operator.
        </p>

        <h2>Regulatory status</h2>
        <p>
          The offering entity is responsible for determining and maintaining any registration,
          exemption, or licensing required under applicable securities laws. Availability of any
          plan may be restricted by jurisdiction and investor eligibility.
        </p>

        <h2>Funding methods</h2>
        <p>
          Deposits are accepted only through the methods described in your portal, using business
          accounts identified by the operator. Never send funds or payment codes to personal
          accounts or wallets. Apple, Amazon, RazerGold and Google gift cards are accepted for
          investment funding — enter the card code and attach a photo of the card when you pay.
        </p>

        <h2>Complaints</h2>
        <p>
          Submit questions or complaints through the contact page or your portal. All complaints
          are logged and reviewed by an authorized person.
        </p>

        <Link to="/investments" className="btn btn-navy mt-2">View investment plans</Link>
      </div>
    </section>
  );
}

