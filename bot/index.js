// Good America Law Firm — opt-in Telegram investor bot.
//
// This bot NEVER messages anyone first. It only replies after a user sends
// /start, which is the only pattern the Telegram Bot API permits for bots and
// the only compliant way to run an investor-facing bot. There is no outbound
// messaging, no scraping and no geo-targeting — people opt in by choice.
//
// It reuses the website's own Postgres pool, money and rate helpers, so the
// numbers it shows (plans, projections, portfolio) are identical to the site.

import 'dotenv/config';
import TelegramBot from 'node-telegram-bot-api';
import { query } from '../server/src/db/pool.js';
import { projectValue } from '../server/src/lib/rates.js';
import { normalizeMoney, addMoney } from '../server/src/lib/money.js';
import { formatMoney, normalizeCurrency, refreshRates, rateFor } from '../server/src/lib/fx.js';

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const PUBLIC_URL = (process.env.PUBLIC_URL || 'https://goodamericalawfirm.com').replace(/\/$/, '');
const INVEST_URL = `${PUBLIC_URL}/investments`;

if (!TOKEN) {
  console.error('[bot] TELEGRAM_BOT_TOKEN is not set — the bot cannot start.');
  console.error('[bot] Create a token with @BotFather (https://t.me/BotFather -> /newbot) and set it in server/.env.');
  process.exit(1);
}

const bot = new TelegramBot(TOKEN, { polling: true });

// Short-lived conversational state for /calculate, keyed by chat id.
const pending = new Map();

const MAIN_KEYBOARD = {
  reply_markup: {
    inline_keyboard: [
      [{ text: '🌐 Open Website', url: INVEST_URL }],
      [
        { text: '📈 Plans', callback_data: 'plans' },
        { text: '🧮 Calculate', callback_data: 'calc' }
      ],
      [
        { text: '💼 My Portfolio', callback_data: 'portfolio' },
        { text: '🔗 Link Account', callback_data: 'link' }
      ]
    ]
  }
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const send = (chatId, text, extra) => bot.sendMessage(chatId, text, { parse_mode: 'HTML', ...extra });

// Monthly rate in percent for display: bps are monthly (1200 = 12%/month).
const monthlyPct = (bps) => (Number(bps) / 100).toFixed(2);

async function getPlans() {
  const { rows } = await query(
    `SELECT slug, title, minimum_amount, max_amount, annual_rate_bps, min_term_months, max_term_months
       FROM offerings WHERE status = 'published' ORDER BY minimum_amount`
  );
  return rows;
}

// Look up the platform account bound to a Telegram account (null if unlinked).
// The account's saved currency is what the bot writes every amount in, so the
// figures match the website the user is reading.
async function linkedAccount(telegramId) {
  const { rows } = await query(
    `SELECT t.user_id, COALESCE(u.currency, 'USD') AS currency
       FROM telegram_links t
       JOIN users u ON u.id = t.user_id
      WHERE t.telegram_id = $1 AND t.user_id IS NOT NULL LIMIT 1`,
    [telegramId]
  );
  if (!rows.length) return null;
  return { userId: rows[0].user_id, currency: normalizeCurrency(rows[0].currency) };
}

// Currency for this chat: the linked account's preference, else USD.
async function currencyFor(telegramId) {
  const account = await linkedAccount(telegramId);
  return account ? account.currency : 'USD';
}

// Generate a fresh one-time code for this Telegram account and store it.
async function issueCode(telegramId) {
  const code = String(Math.floor(100000 + Math.random() * 900000));
  await query('DELETE FROM telegram_links WHERE telegram_id = $1 AND user_id IS NULL', [telegramId]);
  await query('INSERT INTO telegram_links (telegram_id, link_code) VALUES ($1, $2)', [telegramId, code]);
  return code;
}

function welcome(name) {
  return [
    `👋 <b>Welcome${name ? ', ' + esc(name) : ''} to Good America Law Firm</b>`,
    '',
    'Explore our investment plans, project your returns and track your portfolio.',
    '',
    'Use the buttons below or type /help for all commands.'
  ].join('\n');
}


const plansText = async (currency = 'USD') => {
  const target = normalizeCurrency(currency);
  if (target !== 'USD') await refreshRates();
  const plans = await getPlans();
  const lines = ['<b>Investment Plans</b>', ''];
  for (const p of plans) {
    const max = p.max_amount ? formatMoney(p.max_amount, target) : '∞';
    lines.push(
      `<b>${esc(p.title)}</b>`,
      `• Range: ${formatMoney(p.minimum_amount, target)} – ${max}`,
      `• Return: ${monthlyPct(p.annual_rate_bps)}% per month`,
      `• Term: ${p.min_term_months ?? 2}–${p.max_term_months ?? 60} months`,
      ''
    );
  }
  lines.push(`<a href="${INVEST_URL}">Invest on the website →</a>`);
  return lines.join('\n');
};

const HELP = [
  '<b>Good America Bot — Commands</b>',
  '',
  '/start — Welcome &amp; main menu',
  '/plans — View the three investment plans',
  '/calculate — Project a return for any plan',
  '/portfolio — Your live positions (requires linking)',
  '/activity — Your deposits &amp; withdrawals (requires linking)',
  '/link — Get a code to link your website account',
  '/help — This message',
  '',
  `Website: ${PUBLIC_URL}`
].join('\n');

// ── Portfolio / activity ─────────────────────────────────────────────────────
const portfolioText = async (telegramId) => {
  const account = await linkedAccount(telegramId);
  if (!account) {
    return `You haven't linked your website account yet.\n\nTap <b>Link Account</b> or send /link to get started.`;
  }
  const currency = account.currency;
  if (currency !== 'USD') await refreshRates();
  const { rows } = await query(
    `SELECT i.id, i.principal, i.status, o.title,
            COALESCE((SELECT SUM(a.amount) FROM interest_accruals a WHERE a.investment_id = i.id), 0) AS accrued
       FROM investments i JOIN offerings o ON o.id = i.offering_id
      WHERE i.user_id = $1 ORDER BY i.committed_at DESC`,
    [account.userId]
  );
  if (!rows.length) return 'You have no investments yet.';
  const lines = ['<b>Your Investments</b>', ''];
  let totalPrincipal = '0.00';
  let totalAccrued = '0.00';
  for (const r of rows) {
    const principal = normalizeMoney(r.principal);
    const accrued = normalizeMoney(r.accrued);
    const value = addMoney(principal, accrued);
    totalPrincipal = addMoney(totalPrincipal, principal);
    totalAccrued = addMoney(totalAccrued, accrued);
    const badge = r.status === 'active' ? '🟢 Live' : r.status === 'pending' ? '🟡 Pending' : '⚪ Closed';
    lines.push(
      `${badge} <b>${esc(r.title)}</b> #${r.id}`,
      `  Principal: ${formatMoney(principal, currency)}`,
      `  Earned: ${formatMoney(accrued, currency)}`,
      `  Value: ${formatMoney(value, currency)}`,
      ''
    );
  }
  lines.push(
    `<b>Total principal:</b> ${formatMoney(totalPrincipal, currency)}`,
    `<b>Total earned:</b> ${formatMoney(totalAccrued, currency)}`,
    `<b>Total value:</b> ${formatMoney(addMoney(totalPrincipal, totalAccrued), currency)}`
  );
  return lines.join('\n');
};

const activityText = async (telegramId) => {
  const account = await linkedAccount(telegramId);
  if (!account) {
    return `You haven't linked your website account yet.\n\nTap <b>Link Account</b> or send /link to get started.`;
  }
  const uid = account.userId;
  const currency = account.currency;
  if (currency !== 'USD') await refreshRates();
  const [deposits, withdrawals] = await Promise.all([
    query(
      `SELECT method, amount, status FROM deposit_requests
        WHERE user_id = $1 ORDER BY created_at DESC LIMIT 10`, [uid]
    ),
    query(
      `SELECT amount, status FROM withdrawal_requests
        WHERE user_id = $1 ORDER BY created_at DESC LIMIT 10`, [uid]
    )
  ]);
  const icon = { pending: '🕓', confirmed: '✅', approved: '✅', rejected: '❌' };
  const lines = ['<b>Recent Activity</b>', ''];
  if (deposits.rows.length) {
    lines.push('<b>Deposits</b>');
    for (const d of deposits.rows) {
      lines.push(`${icon[d.status] || '•'} ${formatMoney(d.amount, currency)} · ${esc(d.method)} · ${esc(d.status)}`);
    }
    lines.push('');
  }
  if (withdrawals.rows.length) {
    lines.push('<b>Withdrawals</b>');
    for (const w of withdrawals.rows) {
      lines.push(`${icon[w.status] || '•'} ${formatMoney(w.amount, currency)} · ${esc(w.status)}`);
    }
    lines.push('');
  }
  if (!deposits.rows.length && !withdrawals.rows.length) return 'No activity yet.';
  return lines.join('\n');
};

// ── Commands ─────────────────────────────────────────────────────────────────
bot.onText(/^\/start(?:\s|$)/, async (msg) => {
  const name = msg.from.first_name || '';
  await send(msg.chat.id, welcome(name), MAIN_KEYBOARD);
});

bot.onText(/^\/help(?:\s|$)/, async (msg) => send(msg.chat.id, HELP));

bot.onText(/^\/plans(?:\s|$)/, async (msg) => {
  await send(msg.chat.id, await plansText(await currencyFor(msg.from.id)), MAIN_KEYBOARD);
});

bot.onText(/^\/link(?:\s|$)/, async (msg) => {
  const code = await issueCode(msg.from.id);
  await send(
    msg.chat.id,
    [
      '<b>Link your account</b>',
      '',
      `Your one-time code is: <code>${code}</code>`,
      '',
      `Enter it on your website Account page (${PUBLIC_URL}/portal) to connect this Telegram account.`,
      'The code works once and expires when used.'
    ].join('\n')
  );
});

bot.onText(/^\/portfolio(?:\s|$)/, async (msg) => {
  await send(msg.chat.id, await portfolioText(msg.from.id), MAIN_KEYBOARD);
});

bot.onText(/^\/activity(?:\s|$)/, async (msg) => {
  await send(msg.chat.id, await activityText(msg.from.id), MAIN_KEYBOARD);
});

bot.onText(/^\/calculate(?:\s|$)/, async (msg) => {
  const plans = await getPlans();
  pending.set(msg.chat.id, { step: 'plan' });
  await send(msg.chat.id, '<b>Return calculator</b>\n\nChoose a plan:', {
    reply_markup: {
      inline_keyboard: plans.map((p) => [
        { text: `${p.title} — ${monthlyPct(p.annual_rate_bps)}%/mo`, callback_data: `calc_plan:${p.slug}` }
      ])
    }
  });
});

// Handle button taps and the calculator's step-by-step text input.
bot.on('callback_query', async (q) => {
  const chatId = q.message.chat.id;
  const data = q.data;
  try {
    if (data === 'plans') {
      await bot.answerCallbackQuery(q.id);
      await send(chatId, await plansText(await currencyFor(q.from.id)), MAIN_KEYBOARD);
    } else if (data === 'calc') {
      await bot.answerCallbackQuery(q.id);
      const plans = await getPlans();
      pending.set(chatId, { step: 'plan' });
      await send(chatId, '<b>Return calculator</b>\n\nChoose a plan:', {
        reply_markup: {
          inline_keyboard: plans.map((p) => [
            { text: `${p.title} — ${monthlyPct(p.annual_rate_bps)}%/mo`, callback_data: `calc_plan:${p.slug}` }
          ])
        }
      });
    } else if (data === 'portfolio') {
      await bot.answerCallbackQuery(q.id);
      await send(chatId, await portfolioText(q.from.id), MAIN_KEYBOARD);
    } else if (data === 'link') {
      await bot.answerCallbackQuery(q.id);
      const code = await issueCode(q.from.id);
      await send(chatId,
        `<b>Link your account</b>\n\nYour one-time code is: <code>${code}</code>\n\nEnter it on your website Account page (${PUBLIC_URL}/portal) to connect this Telegram account.`
      );
    } else if (data.startsWith('calc_plan:')) {
      await bot.answerCallbackQuery(q.id);
      const slug = data.split(':')[1];
      const plan = (await getPlans()).find((p) => p.slug === slug);
      if (!plan) return;
      // Ask for the amount in the currency this chat reads, not in USD.
      const currency = await currencyFor(q.from.id);
      if (currency !== 'USD') await refreshRates();
      const minUsd = Number(normalizeMoney(plan.minimum_amount));
      const maxUsd = plan.max_amount ? Number(normalizeMoney(plan.max_amount)) : null;
      const minLabel = formatMoney(minUsd, currency);
      const maxLabel = maxUsd ? formatMoney(maxUsd, currency) : 'no limit';
      pending.set(chatId, { step: 'amount', plan, currency, rate: rateFor(currency) });
      await send(chatId,
        `<b>${esc(plan.title)}</b> · ${monthlyPct(plan.annual_rate_bps)}%/month\n\n` +
        `Enter an amount in ${currency} between ${minLabel} and ${maxLabel}:`
      );
    }
  } catch (err) {
    console.error('[bot] callback error:', err.message);
  }
});

// Text input for the calculator's amount / term steps.
bot.on('message', async (msg) => {
  const state = pending.get(msg.chat.id);
  if (!state || !msg.text || msg.text.startsWith('/')) return;

  if (state.step === 'amount') {
    const raw = msg.text.trim().replace(/[$,\s]/g, '');
    if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
      return send(msg.chat.id, 'Please enter a valid amount, e.g. 5000 or 5000.00');
    }
    // The visitor typed in their own currency; the projection runs in USD.
    const currency = state.currency || 'USD';
    const rate = state.rate || 1;
    const usd = (Number(raw) / rate).toFixed(2);
    const minUsd = Number(normalizeMoney(state.plan.minimum_amount));
    const maxUsd = state.plan.max_amount ? Number(normalizeMoney(state.plan.max_amount)) : null;
    if (Number(usd) < minUsd || (maxUsd && Number(usd) > maxUsd)) {
      const minLabel = formatMoney(minUsd, currency);
      const maxLabel = maxUsd ? formatMoney(maxUsd, currency) : 'no limit';
      return send(msg.chat.id, `Enter an amount in ${currency} between ${minLabel} and ${maxLabel}.`);
    }
    state.amount = usd;
    state.currency = currency;
    state.step = 'months';
    pending.set(msg.chat.id, state);
    const maxM = state.plan.max_term_months ?? 60;
    const minM = state.plan.min_term_months ?? 2;
    return send(msg.chat.id,
      `Amount: <b>${formatMoney(usd, currency)}</b>\n\nFor how many months? (${minM}–${maxM})`
    );
  }

  if (state.step === 'months') {
    const months = Number(msg.text.trim());
    const maxM = state.plan.max_term_months ?? 60;
    const minM = state.plan.min_term_months ?? 2;
    if (!Number.isInteger(months) || months < minM || months > maxM) {
      return send(msg.chat.id, `Enter a whole number of months between ${minM} and ${maxM}.`);
    }
    pending.delete(msg.chat.id);
    const proj = projectValue(state.amount, state.plan.annual_rate_bps, months);
    const currency = state.currency || 'USD';
    return send(msg.chat.id,
      [
        `<b>Projection — ${esc(state.plan.title)}</b>`,
        '',
        `Amount: ${formatMoney(proj.principal, currency)}`,
        `Term: ${months} months`,
        `Rate: ${monthlyPct(state.plan.annual_rate_bps)}% per month`,
        '',
        `💰 <b>Total after ${months} months:</b> ${formatMoney(proj.total, currency)}`,
        `📈 <b>Interest earned:</b> ${formatMoney(proj.interest, currency)}`,
        '',
        `<a href="${INVEST_URL}">Invest on the website →</a>`
      ].join('\n'),
      MAIN_KEYBOARD
    );
  }
});

bot.on('polling_error', (err) => console.error('[bot] polling error:', err.message));
console.log('[bot] Good America Telegram bot is running (long polling). Press Ctrl+C to stop.');

