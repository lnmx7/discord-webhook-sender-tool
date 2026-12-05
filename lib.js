'use strict';
const fs = require('fs');
const path = require('path');

const WH_RE = /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/(\d{15,25})\/([\w-]{20,})\/?$/i;
const LIMITS = { content: 2000, title: 256, description: 4096, footer: 2048, author: 256, fieldName: 256, fieldValue: 1024, fields: 25, embeds: 10, total: 6000, username: 80 };

function parseWebhook(url) {
  const clean = String(url || '').trim().replace(/[?#].*$/, '');
  const m = WH_RE.exec(clean);
  return m ? { id: m[1], token: m[2], url: 'https://discord.com/api/webhooks/' + m[1] + '/' + m[2] } : null;
}
function maskUrl(url) {
  const w = parseWebhook(url);
  return w ? 'discord.com/api/webhooks/' + w.id + '/' + w.token.slice(0, 4) + '…' + w.token.slice(-3) : '(invalid)';
}

const NAMED = { red: 0xED4245, green: 0x57F287, blue: 0x5865F2, yellow: 0xFEE75C, orange: 0xE67E22, purple: 0x9B59B6, pink: 0xEB459E, white: 0xFFFFFF, black: 0x000000, gray: 0x99AAB5, grey: 0x99AAB5, cyan: 0x1ABC9C, blurple: 0x5865F2 };
function parseColor(s) {
  if (s === undefined || s === null || String(s).trim() === '') return null;
  if (typeof s === 'number') return s >= 0 && s <= 0xFFFFFF ? Math.floor(s) : null;
  const v = String(s).trim().toLowerCase();
  if (NAMED[v] !== undefined) return NAMED[v];
  const hex = /^#?([0-9a-f]{6})$/.exec(v) || /^0x([0-9a-f]{6})$/.exec(v);
  if (hex) return parseInt(hex[1], 16);
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(v);
  if (short) return parseInt(short[1] + short[1] + short[2] + short[2] + short[3] + short[3], 16);
  if (/^\d+$/.test(v) && +v <= 0xFFFFFF) return +v;
  return null;
}
const isHttp = u => { try { const x = new URL(String(u)); return x.protocol === 'https:' || x.protocol === 'http:'; } catch { return false; } };

/* يبني Embed نظيف: يشيل الحقول الفاضية ويقصّ لحدود ديسكورد */
function buildEmbed(o) {
  const e = {};
  const cut = (s, n) => String(s).slice(0, n);
  if (o.title) e.title = cut(o.title, LIMITS.title);
  if (o.description) e.description = cut(o.description, LIMITS.description);
  if (o.url && isHttp(o.url)) e.url = String(o.url);
  const c = parseColor(o.color); if (c !== null) e.color = c;
  if (o.footer) e.footer = { text: cut(o.footer, LIMITS.footer) };
  if (o.author) e.author = { name: cut(o.author, LIMITS.author) };
  if (o.image && isHttp(o.image)) e.image = { url: String(o.image) };
  if (o.thumbnail && isHttp(o.thumbnail)) e.thumbnail = { url: String(o.thumbnail) };
  if (o.timestamp) e.timestamp = new Date().toISOString();
  if (Array.isArray(o.fields)) {
    const f = o.fields.filter(x => x && x.name && x.value).slice(0, LIMITS.fields)
      .map(x => ({ name: cut(x.name, LIMITS.fieldName), value: cut(x.value, LIMITS.fieldValue), inline: !!x.inline }));
    if (f.length) e.fields = f;
  }
  return e;
}
function embedSize(e) {
  return (e.title || '').length + (e.description || '').length + (e.footer ? e.footer.text.length : 0) + (e.author ? e.author.name.length : 0) +
    (e.fields || []).reduce((a, f) => a + f.name.length + f.value.length, 0);
}

/* يتأكد من الرسالة قبل الإرسال — يرجع نص الخطأ أو '' */
function validatePayload(p, lang) {
  const ar = lang === 'ar';
  if (!p || typeof p !== 'object' || Array.isArray(p)) return ar ? 'المحتوى لازم يكون كائن JSON' : 'The payload must be a JSON object';
  const hasContent = typeof p.content === 'string' && p.content.trim() !== '';
  const embeds = Array.isArray(p.embeds) ? p.embeds : [];
  if (!hasContent && !embeds.length) return ar ? 'الرسالة فاضية: لازم نص أو Embed' : 'Empty message: add text or an embed';
  if (hasContent && p.content.length > LIMITS.content) return ar ? 'النص أطول من 2000 حرف (' + p.content.length + ')' : 'Text is longer than 2000 characters (' + p.content.length + ')';
  if (embeds.length > LIMITS.embeds) return ar ? 'أكثر من 10 Embeds' : 'More than 10 embeds';
  let total = 0;
  for (const e of embeds) {
    if (!e || typeof e !== 'object') return ar ? 'Embed غير صالح' : 'Invalid embed';
    if (!e.title && !e.description && !(e.fields && e.fields.length) && !e.image && !e.thumbnail && !e.author && !e.footer) return ar ? 'Embed فاضي' : 'Empty embed';
    total += embedSize(e);
  }
  if (total > LIMITS.total) return ar ? 'مجموع حروف الـ Embeds أكثر من 6000 (' + total + ')' : 'Embeds total more than 6000 characters (' + total + ')';
  if (p.username !== undefined && String(p.username).length > LIMITS.username) return ar ? 'الاسم أطول من 80 حرف' : 'Username is longer than 80 characters';
  return '';
}

/* طلب HTTP مع إعادة المحاولة عند rate limit (429) */
async function request(fetchFn, method, url, body, opts) {
  const o = Object.assign({ retries: 3, sleep: ms => new Promise(r => setTimeout(r, ms)) }, opts);
  for (let attempt = 0; ; attempt++) {
    let res;
    try {
      res = await fetchFn(url, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined, signal: (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) ? AbortSignal.timeout(15000) : undefined });
    } catch (e) { return { ok: false, status: 0, error: 'network', message: (e && e.message) || 'network error' }; }
    let data = null;
    const text = await res.text().catch(() => '');
    if (text) { try { data = JSON.parse(text); } catch { data = null; } }
    if (res.status === 429 && attempt < o.retries) {
      const wait = Math.min(30, Math.max(0.2, Number(data && data.retry_after) || Number(res.headers && res.headers.get && res.headers.get('retry-after')) || 1));
      await o.sleep(Math.ceil(wait * 1000) + 100);
      continue;
    }
    if (res.ok) return { ok: true, status: res.status, data };
    return { ok: false, status: res.status, error: res.status === 404 ? 'notfound' : res.status === 401 ? 'unauthorized' : res.status === 429 ? 'ratelimit' : 'http', message: (data && data.message) || ('HTTP ' + res.status), data };
  }
}
const explain = (r, lang) => {
  const ar = lang === 'ar';
  if (r.error === 'network') return (ar ? 'تعذّر الاتصال بديسكورد: ' : 'Could not reach Discord: ') + r.message;
  if (r.error === 'notfound') return ar ? 'الويب هوك أو الرسالة غير موجودة (انحذفت أو الرابط غلط)' : 'Webhook or message not found (deleted, or wrong link)';
  if (r.error === 'unauthorized') return ar ? 'الرابط غير صالح (التوكن غلط)' : 'Invalid webhook (wrong token)';
  if (r.error === 'ratelimit') return ar ? 'ديسكورد حاصرك مؤقتاً — جرّب بعد شوي' : 'Rate limited by Discord — try again shortly';
  return (ar ? 'رفضها ديسكورد: ' : 'Discord rejected it: ') + r.message + ' (' + r.status + ')';
};

const send = (f, wh, payload, o) => request(f, 'POST', wh.url + '?wait=true', payload, o);
const edit = (f, wh, id, payload, o) => request(f, 'PATCH', wh.url + '/messages/' + encodeURIComponent(id), payload, o);
const remove = (f, wh, id, o) => request(f, 'DELETE', wh.url + '/messages/' + encodeURIComponent(id), null, o);
const info = (f, wh, o) => request(f, 'GET', wh.url, null, o);

/* حفظ الويب هوكات */
const STORE = path.join(__dirname, 'webhooks.json');
function loadStore(file) {
  try { const j = JSON.parse(fs.readFileSync(file || STORE, 'utf8')); return { hooks: Array.isArray(j.hooks) ? j.hooks : [], sent: Array.isArray(j.sent) ? j.sent : [] }; } catch { return { hooks: [], sent: [] }; }
}
function saveStore(s, file) {
  const f = file || STORE, tmp = f + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify({ hooks: s.hooks, sent: s.sent.slice(-30) }, null, 1));
  fs.renameSync(tmp, f);
}

module.exports = { parseWebhook, maskUrl, parseColor, buildEmbed, validatePayload, request, explain, send, edit, remove, info, loadStore, saveStore, LIMITS };
