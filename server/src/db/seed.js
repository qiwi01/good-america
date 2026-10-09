import bcrypt from 'bcryptjs';
import { pool, query } from './pool.js';

// Seeds only site content (published offerings) and the initial admin account.
// No user financial records are created — investor accounts start at $0.00.
async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@goodamericalawfirm.com';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'ChangeMe-Admin-2026!';

  const existing = await query('SELECT id FROM users WHERE email = $1', [adminEmail]);
  if (!existing.rows.length) {
    const hash = await bcrypt.hash(adminPassword, 12);
    await query(
      `INSERT INTO users (email, password_hash, first_name, last_name, role, email_verified_at)
       VALUES ($1,$2,'Site','Administrator','admin', now())`,
      [adminEmail, hash]
    );
    console.log(`admin account created: ${adminEmail}`);
    if (!process.env.SEED_ADMIN_PASSWORD) {
      console.warn('WARNING: using default admin password. Set SEED_ADMIN_PASSWORD before production.');
    }
  } else {
    console.log('admin account already exists');
  }

  const offerings = [
    {
      slug: 'real-estate-portfolio',
      category: 'real_estate',
      title: 'Real Estate Investments',
      tagline: 'Property-backed investment structures with defined terms',
      operator_name: 'Configure the operating entity name before publishing',
      summary: 'Real estate investments give investors exposure to income-producing or development property. Ownership may be direct, or through a fund or special-purpose vehicle that holds title to the properties. Rental income is distributed net of property expenses, and the value of the underlying property can rise or fall with market conditions.',
      strategy: 'Capital is deployed into identified commercial or residential property according to the offering documents. The operator may pursue rental income, property appreciation, or a defined development exit. Each specific property opportunity is described in its own disclosure documents before any capital is accepted.',
      minimum_amount: '1000.00',
      fees: 'Management fees, acquisition fees, and disposition fees (if any) are disclosed in the offering documents for each specific opportunity. Review the fee schedule carefully before committing capital.',
      returns_text: 'Returns are variable and not guaranteed. They may come from rental distributions, property sale proceeds, or both. Past performance of any property or operator does not predict future results.',
      risks: 'Real estate investments carry substantial risk, including loss of principal. Property values can decline, tenants may default, markets can soften, and properties may be difficult or impossible to sell quickly. Investors may be unable to withdraw capital until the investment is liquidated. Balances shown as valuations are estimates, not cash available for withdrawal.',
      term_text: 'Investment terms, holding periods, and any target liquidation dates are defined per opportunity in the offering documents.',
      withdrawal_text: 'Withdrawals of invested capital are generally not available until the underlying investment is liquidated or the offering permits a redemption. Requested cash withdrawals from your uninvested balance are reviewed by an authorized administrator.',
      eligibility_text: 'Eligibility, including any accreditation or qualified-purchaser requirements, is determined per offering under applicable securities laws.',
      status: 'published',
      sort_order: 1
    },
    {
      slug: 'private-funds',
      category: 'private_funds',
      title: 'Private Funds & Business Investments',
      tagline: 'Fund structures, investor eligibility, and defined fee terms',
      operator_name: 'Configure the operating entity name before publishing',
      summary: 'Private funds pool capital from investors to invest in businesses, private credit, or other assets according to a stated strategy. Investors typically hold an interest in the fund rather than owning specific assets directly.',
      strategy: 'The fund manager selects investments within the strategy described in the fund documents — for example growth equity, private credit, or operating businesses. Investors receive reports describing fund activity on the schedule set out in the documents.',
      minimum_amount: '5000.00',
      fees: 'Management fees and, where applicable, performance-based fees are charged as described in the fund documents. Fees reduce returns and can apply even when the fund performs poorly.',
      returns_text: 'Returns are variable, uncertain, and not guaranteed. There is no assurance any target return will be achieved.',
      risks: 'Private funds are speculative and illiquid. Investors can lose their entire investment, including principal. Lock-up periods may prevent withdrawal for years. The manager has broad discretion within the stated strategy, and information about underlying holdings may be limited or delayed.',
      term_text: 'Funds typically have a fixed term with possible extensions, as described in the fund documents.',
      withdrawal_text: 'Capital commitments are generally irrevocable for the life of the fund. Transfers or redemptions, if permitted at all, require manager consent and may be at a discount.',
      eligibility_text: 'Private fund participation is generally limited to investors meeting specific legal standards (for example, accredited investors). Eligibility is verified before admission.',
      status: 'published',
      sort_order: 2
    }
  ];
  const moreOfferings = [
    {
      slug: 'retirement-plans',
      category: 'retirement',
      title: 'Retirement & Employee Plans',
      tagline: '401(k), employer matching, vesting, and plan investment choices',
      operator_name: 'Employer-sponsored — administered by the plan trustee and recordkeeper',
      summary: 'Employer-sponsored retirement plans such as 401(k) plans let employees defer compensation into investment options offered by the plan. Employers may contribute matching funds subject to plan rules. These are employer-sponsored arrangements, not products the general public can buy directly.',
      strategy: 'Plan participants choose among the investment menu offered by their employer’s plan, typically a selection of mutual funds, index funds, or target-date funds. Some plans offer default investments for participants who do not choose.',
      minimum_amount: '0.00',
      fees: 'Plan fees may include recordkeeping fees, investment management expenses, and advisory fees, paid either by the employer, the plan, or participants as the plan documents provide. Review your plan’s fee disclosures.',
      returns_text: 'Account values move with the investments participants select. Returns are variable and not guaranteed; balances can decrease.',
      risks: 'Investment losses reduce retirement balances. Early withdrawals may trigger taxes and penalties. Employer matching contributions may be subject to vesting schedules — leaving the employer before vesting can forfeit unvested amounts. Inflation can erode the purchasing power of fixed-income allocations.',
      term_text: 'Contributions accumulate until separation from service or plan-triggering events, subject to IRS limits and plan rules.',
      withdrawal_text: 'Withdrawals are generally restricted until age 59½ or a qualifying event, with exceptions per plan documents and IRS rules.',
      eligibility_text: 'Participation is available to employees of employers that sponsor the plan, per the plan’s eligibility rules. These plans are not offered to the general public.',
      status: 'published',
      sort_order: 3
    },
    {
      slug: 'legal-support-for-investors',
      category: 'legal_support',
      title: 'Legal Support for Investors',
      tagline: 'Attorney review of investment, business, and real estate matters',
      operator_name: 'Good America Law Firm',
      summary: 'Attorneys review investment agreements and offering documents, advise on business formation, handle real estate transactions, and provide securities-related legal services where the firm is qualified and licensed to do so.',
      strategy: 'Engagements begin with a conflicts check and a written scope of work. Attorneys review documents, explain terms and risks, negotiate provisions, and coordinate with your tax and financial advisors.',
      minimum_amount: '0.00',
      fees: 'Legal fees are charged per the engagement letter — hourly, flat fee, or fixed scope. Fee arrangements, estimated costs, and billing cadence are agreed in writing before work begins.',
      returns_text: 'Legal services do not produce investment returns. Engaging the firm does not affect the performance of any investment.',
      risks: 'Legal outcomes are never guaranteed. Engagement terms, jurisdictional limits, and conflicts of interest may restrict the matters the firm can take on.',
      term_text: 'Engagements continue until the matter concludes or is terminated per the engagement letter.',
      withdrawal_text: 'Clients may terminate an engagement as provided in the engagement letter; earned fees and outstanding costs are settled on termination.',
      eligibility_text: 'Services are available subject to a conflicts check and, where required, verification of accreditation or entity standing.',
      status: 'published',
      sort_order: 4
    }
  ];
  offerings.push(...moreOfferings);


  for (const o of offerings) {
    const found = await query('SELECT id FROM offerings WHERE slug = $1', [o.slug]);
    if (found.rows.length) {
      console.log(`offering exists: ${o.slug}`);
      continue;
    }
    await query(
      `INSERT INTO offerings (slug, category, title, tagline, operator_name, summary, strategy,
        minimum_amount, fees, returns_text, risks, term_text, withdrawal_text, eligibility_text,
        status, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
      [o.slug, o.category, o.title, o.tagline, o.operator_name, o.summary, o.strategy,
       o.minimum_amount, o.fees, o.returns_text, o.risks, o.term_text, o.withdrawal_text,
       o.eligibility_text, o.status, o.sort_order]
    );
    console.log(`offering created: ${o.slug}`);
  }

  console.log('seed complete');
}

main().then(() => pool.end()).catch((err) => {
  console.error('seed failed:', err.message);
  process.exit(1);
});

