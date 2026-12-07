// CORSET FASHION Plus — order relay
// Receives the order text from checkout.html and forwards it to the Telegram bot.
// The bot token lives only here, as the Secret BOT_TOKEN (never in the site's public files).
// Everything that is not /api/order is served from the static site (ASSETS).

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname !== '/api/order') return env.ASSETS.fetch(request);

    if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);

    // Not set up yet: tell the page so it can use its temporary fallback.
    if (!env.BOT_TOKEN || !env.CHAT_ID) return json({ ok: false, error: 'not_configured' }, 503);

    // Only accept orders sent from this site.
    const origin = request.headers.get('Origin');
    if (origin) {
      let host = '';
      try { host = new URL(origin).host; } catch (e) {}
      if (host !== url.host) return json({ ok: false, error: 'forbidden' }, 403);
    }

    let body;
    try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'bad_request' }, 400); }

    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (!text || text.length > 3800 || text.indexOf('طلب جديد') === -1) {
      return json({ ok: false, error: 'bad_request' }, 400);
    }

    const tg = await fetch('https://api.telegram.org/bot' + env.BOT_TOKEN + '/sendMessage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: env.CHAT_ID, text: text, parse_mode: 'Markdown' })
    });
    const data = await tg.json().catch(() => ({ ok: false }));
    return json({ ok: !!data.ok }, data.ok ? 200 : 502);
  }
};
