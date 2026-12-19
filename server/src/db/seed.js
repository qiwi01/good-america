import bcrypt from 'bcryptjs';
// Re-exported for backwards compatibility; the implementation lives in lib/rates.js.
export { effectiveRateBps, projectValue, hourlyFactor } from '../lib/rates.js';
import { pool, query } from './pool.js';

// Seeds site content only: the admin login and the three published investment
// plans. No user financial records are created — investor accounts start at
// $0.00 and every position comes from a real, admin-confirmed deposit.

const PLANS = [
  {
    slug: 'starter',
    category: 'energy_oil',
    title: 'Starter',
    tagline: 'Energy & oil',
    summary: 'The Starter plan invests in energy and oil ventures. Choose any amount from $100 to $999 and a term from 2 months to 3 years. It earns 10% per month, compounding every hour, so your balance grows continuously and pays out as dividends.',
    min_amount: '100.00',
    max_amount: '999.00',
    annual_rate_bps: 1000,
    min_term_months: 2,
    max_term_months: 36,
    sort_order: 1
  },
  {
    slug: 'growth',
    category: 'real_estate',
    title: 'Growth',
    tagline: 'Real estate',
    summary: 'The Growth plan invests in real estate — income-producing property that pays dividends from rent and property gains. It earns 12% per month on investments from $1,000 to $9,999, compounding hourly over a term of 2 months to 3 years.',
    min_amount: '1000.00',
    max_amount: '9999.00',
    annual_rate_bps: 1200,
    min_term_months: 2,
    max_term_months: 36,
    sort_order: 2
  },
  {
    slug: 'premier',
    category: 'crypto_mining',
    title: 'Premier',
    tagline: 'Cryptocurrency mining',
    summary: 'The Premier plan invests in cryptocurrency mining, where powerful hardware earns digital coins that are converted into dividends. It carries the highest rate — 15% per month — on investments from $10,000 to $99,999, compounding hourly over a term of 2 months to 3 years.',
    min_amount: '10000.00',
    max_amount: '99999.00',
    annual_rate_bps: 1500,
    min_term_months: 2,
    max_term_months: 36,
    sort_order: 3
  }
];

// Rate maths lives in lib/rates.js so routes and the accrual job can share it
// without importing this module (which would execute the seed).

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
  } else {
    console.log('admin account already exists');
  }

  // Optional mini admin account (scoped console: search one user, review that
  // user's deposits, withdrawals, investments and loans). Set the env vars to
  // create one; leaving them unset seeds nothing.
  const miniEmail = process.env.SEED_MINIADMIN_EMAIL;
  const miniPassword = process.env.SEED_MINIADMIN_PASSWORD;
  if (miniEmail && miniPassword) {
    const found = await query('SELECT id FROM users WHERE email = $1', [miniEmail]);
    if (!found.rows.length) {
      const hash = await bcrypt.hash(miniPassword, 12);
      await query(
        `INSERT INTO users (email, password_hash, first_name, last_name, role, email_verified_at)
         VALUES ($1,$2,'Support','Officer','mini_admin', now())`,
        [miniEmail, hash]
      );
      console.log(`mini admin account created: ${miniEmail}`);
    } else {
      console.log('mini admin account already exists');
    }
  }

  // Retire the previous category-based offerings; the plan model replaces them.
  await query(
    `UPDATE offerings SET status = 'closed'
      WHERE slug NOT IN (${PLANS.map((_, i) => `$${i + 1}`).join(',')})`,
    PLANS.map((p) => p.slug)
  );

  for (const p of PLANS) {
    const found = await query('SELECT id FROM offerings WHERE slug = $1', [p.slug]);
    if (found.rows.length) {
      await query(
        `UPDATE offerings SET
           title=$2, tagline=$3, summary=$4, category=$5, minimum_amount=$6, max_amount=$7,
           annual_rate_bps=$8, min_term_months=$9, max_term_months=$10,
           status='published', sort_order=$11, updated_at=now()
          WHERE slug=$1`,
        [p.slug, p.title, p.tagline, p.summary, p.category, p.min_amount, p.max_amount,
         p.annual_rate_bps, p.min_term_months, p.max_term_months, p.sort_order]
      );
      console.log(`plan updated: ${p.slug}`);
      continue;
    }
    await query(
      `INSERT INTO offerings (slug, category, title, tagline, summary, minimum_amount,
         max_amount, annual_rate_bps, min_term_months, max_term_months, status, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'published',$11)`,
      [p.slug, p.category, p.title, p.tagline, p.summary, p.min_amount, p.max_amount,
       p.annual_rate_bps, p.min_term_months, p.max_term_months, p.sort_order]
    );
    console.log(`plan created: ${p.slug}`);
  }

  console.log('seed complete');
}

main().then(() => pool.end()).catch((err) => {
  console.error('seed failed:', err.message);
  process.exit(1);
});
