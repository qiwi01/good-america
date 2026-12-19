// Outbound Telegram notifications for the API.
//
// The server sends event DMs (deposit confirmed, investment went live,
// withdrawal approved) and admin alerts (a new deposit awaiting review)
// directly through the Telegram Bot API — no bot library required, just the
// token. The interactive bot (/start, /plans, /portfolio…) is a separate
// read-mostly process in bot/; this module is the API's write-only side.
//
// Every function is a safe no-op when TELEGRAM_BOT_TOKEN is unset, so local
// dev and non-Telegram deployments are completely unaffected.

import { query } from '../db/pool.js';
import { normalizeCurrency, localizeMoneyText, refreshRates } from './fx.js';

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const ADMIN_ID = process.env.TELEGRAM_ADMIN_ID;
const API = TOKEN ? `https://api.telegram.org/bot${TOKEN}` : null;

export function telegramEnabled() {
  return Boolean(API);
}

async function sendMessage(chatId, text) {
  if (!API || chatId === undefined || chatId === null) return false;
  try {
    const res = await fetch(`${API}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true
      })
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      console.error(`[telegram] sendMessage failed (${res.status}): ${body.slice(0, 200)}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error('[telegram] sendMessage error:', err.message);
    return false;
  }
}

// DM a platform user if they have linked their Telegram account. Never throws.
// Amounts in the text are USD in the source strings, so they are rewritten into
// the currency the user selected on the website before sending.
export async function notifyUser(userId, text) {
  if (!API || !userId) return false;
  try {
    const { rows } = await query(
      `SELECT t.telegram_id, u.currency
         FROM telegram_links t
         JOIN users u ON u.id = t.user_id
        WHERE t.user_id = $1 LIMIT 1`,
      [userId]
    );
    if (!rows.length) return false;
    const currency = normalizeCurrency(rows[0].currency);
    if (currency !== 'USD') await refreshRates();
    return await sendMessage(
      String(rows[0].telegram_id),
      localizeMoneyText(text, currency)
    );
  } catch (err) {
    console.error('[telegram] notifyUser error:', err.message);
    return false;
  }
}

// DM the configured admin id (e.g. a new deposit pending review). Never throws.
export async function notifyAdmin(text) {
  if (!API || !ADMIN_ID) return false;
  return await sendMessage(String(ADMIN_ID), text);
}
