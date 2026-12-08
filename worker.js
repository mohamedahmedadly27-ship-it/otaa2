// CORSET FASHION Plus — Worker
//   POST /api/order       customer checkout  -> Telegram
//   POST /api/team-login  checks a team member's access code
//   POST /api/team-order  team member registers an order -> Telegram + Google Sheet
// Everything else is served from the static site (ASSETS).
//
// Secrets / variables (Cloudflare dashboard -> Settings -> Variables and secrets):
//   BOT_TOKEN   (secret)   Telegram bot token
//   CHAT_ID     (variable) Telegram chat that receives orders
//   TEAM_CODES  (secret)   access codes, e.g.  1234:سارة,5678:منى
//   SHEET_URL   (secret)   Google Apps Script web app URL (setup/google-sheet-script.gs)
//   SHEET_KEY   (secret)   shared key, same value as KEY inside the Apps Script

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });

const esc = (s) => String(s == null ? '' : s).replace(/([_*`\[\]])/g, '\\$1');
const str = (v, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const num = (v, max = 100000) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= max ? n : NaN;
};

function sameOrigin(request, url) {
  const origin = request.headers.get('Origin');
  if (!origin) return true;
  try { return new URL(origin).host === url.host; } catch (e) { return false; }
}

function teamMember(env, code) {
  if (!env.TEAM_CODES || !code) return null;
  for (const pair of String(env.TEAM_CODES).split(',')) {
    const i = pair.indexOf(':');
    if (i < 1) continue;
    const c = pair.slice(0, i).trim();
    const name = pair.slice(i + 1).trim();
    if (c && c === String(code).trim()) return name || 'فريق';
  }
  return null;
}

async function telegram(env, text) {
  const tg = await fetch('https://api.telegram.org/bot' + env.BOT_TOKEN + '/sendMessage', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: env.CHAT_ID, text: text, parse_mode: 'Markdown' })
  });
  const data = await tg.json().catch(() => ({ ok: false }));
  return !!data.ok;
}

async function toSheet(env, by, rows) {
  if (!env.SHEET_URL || !env.SHEET_KEY) return false;
  try {
    const res = await fetch(env.SHEET_URL, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ key: env.SHEET_KEY, by: by, rows: rows })
    });
    const data = await res.json().catch(() => ({ ok: false }));
    return !!data.ok;
  } catch (e) {
    return false;
  }
}

function cleanOrder(o) {
  if (!o || typeof o !== 'object') return null;
  const c = o.customer || {};
  const customer = {
    name: str(c.name, 100), phone: str(c.phone, 20), governorate: str(c.governorate, 50),
    address: str(c.address, 400), notes: str(c.notes, 400), fb: str(c.fb, 100)
  };
  if (!customer.name || !/^01[0-9]{9}$/.test(customer.phone) || !customer.governorate || !customer.address) return null;
  if (!Array.isArray(o.items) || o.items.length < 1 || o.items.length > 10) return null;
  const items = [];
  for (const it of o.items) {
    const item = { product: str(it && it.product, 100), size: str(it && it.size, 20), price: num(it && it.price), qty: num(it && it.qty, 1000) };
    if (!item.product || !item.size || Number.isNaN(item.price) || !(item.qty >= 1)) return null;
    items.push(item);
  }
  const shipping = o.shipping === '' || o.shipping == null ? 0 : num(o.shipping);
  if (Number.isNaN(shipping)) return null;
  return { customer, items, shipping };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path !== '/api/order' && path !== '/api/team-login' && path !== '/api/team-order') {
      return env.ASSETS.fetch(request);
    }
    if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);
    if (!sameOrigin(request, url)) return json({ ok: false, error: 'forbidden' }, 403);

    let body;
    try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'bad_request' }, 400); }

    // ---- customer checkout ----
    if (path === '/api/order') {
      if (!env.BOT_TOKEN || !env.CHAT_ID) return json({ ok: false, error: 'not_configured' }, 503);
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      if (!text || text.length > 3800 || text.indexOf('طلب جديد') === -1) return json({ ok: false, error: 'bad_request' }, 400);
      const ok = await telegram(env, text);
      return json({ ok }, ok ? 200 : 502);
    }

    // ---- team ----
    if (!env.TEAM_CODES) return json({ ok: false, error: 'not_configured' }, 503);
    const who = teamMember(env, body.code);
    if (!who) return json({ ok: false, error: 'bad_code' }, 401);

    if (path === '/api/team-login') return json({ ok: true, name: who });

    if (!env.BOT_TOKEN || !env.CHAT_ID) return json({ ok: false, error: 'not_configured' }, 503);
    const order = cleanOrder(body.order);
    if (!order) return json({ ok: false, error: 'bad_request' }, 400);

    const { customer, items, shipping } = order;
    const rows = items.map((it, i) => ({
      product: it.product, size: it.size, price: it.price, qty: it.qty,
      shipping: i === 0 ? shipping : '',
      name: customer.name, governorate: customer.governorate, address: customer.address,
      phone: customer.phone, notes: customer.notes, fb: customer.fb
    }));

    const itemsTotal = items.reduce((s, it) => s + it.price * it.qty, 0);
    let msg = '🛍️ *أوردر جديد (من الفريق)*\n';
    msg += '👩‍💼 *سجّلته:* ' + esc(who) + '\n\n';
    msg += '👤 ' + esc(customer.name) + '\n📱 ' + esc(customer.phone) + '\n';
    msg += '📍 ' + esc(customer.governorate) + ' - ' + esc(customer.address) + '\n';
    if (customer.fb) msg += '🔗 ' + esc(customer.fb) + '\n';
    msg += '\n';
    items.forEach((it) => {
      msg += '• ' + esc(it.product) + ' | ' + esc(it.size) + ' | ' + it.qty + ' × ' + it.price + ' = ' + (it.qty * it.price) + ' جنيه\n';
    });
    msg += '\n🚚 الشحن: ' + shipping + ' جنيه\n💰 *المجموع:* ' + (itemsTotal + shipping) + ' جنيه';
    if (customer.notes) msg += '\n\n📝 ' + esc(customer.notes);

    const [tgOk, sheetOk] = await Promise.all([telegram(env, msg), toSheet(env, who, rows)]);
    if (!tgOk && !sheetOk) return json({ ok: false, error: 'failed' }, 502);
    return json({ ok: true, telegram: tgOk, sheet: sheetOk });
  }
};
