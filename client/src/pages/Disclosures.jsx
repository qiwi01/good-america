import { Link } from 'react-router-dom';

export default function Disclosures() {
  return (
    <section className="section bg-white">
      <div className="container prose">
        <h1>Risk Disclosures</h1>

        <div className="disclosure" style={{ marginBottom: 26 }}>
          <strong>Read this first.</strong> All investments involve risk. Investments are not
          deposits, are not bank guaranteed, and may lose value. You may lose your entire investment.
        </div>

        <h2>General investment risks</h2>
        <ul>
          <li><strong>Loss of principal.</strong> The value of an investment can fall, sometimes to zero.</li>
          <li><strong>Illiquidity.</strong> You may be unable to sell, redeem, or withdraw on your preferred schedule.</li>
          <li><strong>Variable returns.</strong> Unless explicitly stated in offering documents, returns are uncertain and not guaranteed.</li>
          <li><strong>Fees.</strong> Management, performance and transaction fees reduce returns and can apply even when performance is poor.</li>
          <li><strong>Valuations.</strong> Displayed values are estimates based on recorded valuations; they are not cash available for withdrawal until liquidation.</li>
          <li><strong>Concentration.</strong> Holding few investments increases the impact of any single loss.</li>
        </ul>

        <h2>Offering-specific disclosures</h2>
        <p>
          Each published offering page discloses: the operator’s full legal name, the underlying
          assets and strategy, minimums and eligibility, fees and expenses, how returns are
          calculated, the risks, the term and withdrawal rules, and where to obtain documents.
          Those offering documents control if they differ from this page.
        </p>

        <h2>Operator identification</h2>
        <p>
          Investment offerings on this site are operated by the entity identified on the relevant
          offering page — not by the law firm, unless the offering page expressly names the firm as
          operator. Legal representation by the firm does not guarantee the performance of any
          investment, and the firm’s investment education does not constitute a recommendation.
        </p>

        <h2>Regulatory status</h2>
        <p>
          The offering entity is responsible for determining and maintaining any registration,
          exemption, or licensing required under applicable securities laws. Availability of any
          offering may be restricted by jurisdiction and investor eligibility. If an offering’s legal
          status is not stated, request it before investing.
        </p>

        <h2>Funding methods</h2>
        <p>
          Deposits are accepted only through the methods described in your portal, using business
          accounts identified by the operator. Never send funds or payment codes to personal accounts
          or wallets. Gift cards are not accepted for investment funding.
        </p>

        <h2>Complaints</h2>
        <p>
          Submit questions or complaints through the contact page or your portal. All complaints are
          logged and reviewed by an authorized person.
        </p>

        <Link to="/investments" className="btn btn-navy mt-2">View investment offerings</Link>
      </div>
    </section>
  );
}
