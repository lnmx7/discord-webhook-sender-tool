#!/usr/bin/env node
'use strict';
/* Lnmx Webhook Sender — بدون أي حزم خارجية (يحتاج Node.js 18 أو أحدث) */
if (parseInt(process.versions.node, 10) < 18 || typeof fetch !== 'function') {
  console.log('Node.js 18 or newer is required / لازم Node.js 18 أو أحدث: https://nodejs.org');
  process.exit(1);
}
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const W = require('./lib');

const CONF = path.join(__dirname, 'webhook.config.json');
const T = {
  en: {
    title: 'Webhook Sender', menu: ['Send a text message', 'Send an embed', 'Send from a JSON file', 'Edit a sent message', 'Delete a sent message', 'Manage webhooks (add / list / test / remove)', 'Change language', 'Exit'],
    pick: 'Choose', bad: 'Invalid choice', noHooks: 'No saved webhooks yet. Add one first.', which: 'Which webhook?', add: 'Paste the webhook URL: ', badUrl: 'This is not a valid Discord webhook URL', name: 'Give it a name: ', nameTaken: 'This name is already used', saved: 'Saved.',
    text: 'Message text: ', empty: 'Cancelled (empty).', sending: 'Sending…', sent: 'Sent ✔ (message id: {id})', failed: 'Failed: ', uname: 'Display name (Enter = webhook default): ', avatar: 'Avatar URL (Enter = skip): ',
    eTitle: 'Embed title: ', eDesc: 'Embed description: ', eColor: 'Color (red / green / blue / #ff8800 — Enter = skip): ', eFooter: 'Footer text (Enter = skip): ', eImage: 'Big image URL (Enter = skip): ', eThumb: 'Small image URL (Enter = skip): ', eUrl: 'Title link URL (Enter = skip): ', eAuthor: 'Author name (Enter = skip): ', eTime: 'Add current time? (y/n): ', eField: 'Add a field? Name (Enter = no more): ', eFieldV: 'Field value: ', eInline: 'Inline? (y/n): ', badColor: 'Unknown color, skipped.', outText: 'Also add text above the embed? (Enter = no): ',
    file: 'Path to the JSON file (drag it here): ', noFile: 'File not found', badJson: 'The file is not valid JSON: ', msgId: 'Message id (Enter = last sent one): ', noLast: 'No message id known. Paste one.', newText: 'New text (Enter = keep the old one): ', edited: 'Edited ✔', deleted: 'Deleted ✔', confirmDel: 'Delete this message? (y/n): ',
    hm: ['Add a webhook', 'List webhooks', 'Test a webhook', 'Remove a webhook', 'Back'], none: '(none)', test: 'Works ✔ — channel: {c}', removed: 'Removed.', yes: 'y', bye: 'Bye!', lang: '1) English   2) العربية', secret: 'Tip: webhooks.json contains your webhook secrets — never share it.'
  },
  ar: {
    title: 'مرسل الويب هوك', menu: ['إرسال رسالة نصية', 'إرسال Embed', 'إرسال من ملف JSON', 'تعديل رسالة مرسلة', 'حذف رسالة مرسلة', 'إدارة الويب هوكات (إضافة / عرض / اختبار / حذف)', 'تغيير اللغة', 'خروج'],
    pick: 'اختر', bad: 'اختيار غير صحيح', noHooks: 'ما عندك ويب هوك محفوظ. أضف واحد أول.', which: 'أي ويب هوك؟', add: 'الصق رابط الويب هوك: ', badUrl: 'هذا مو رابط ويب هوك صحيح من ديسكورد', name: 'اكتب له اسم: ', nameTaken: 'الاسم مستخدم', saved: 'تم الحفظ.',
    text: 'نص الرسالة: ', empty: 'تم الإلغاء (فاضي).', sending: 'جاري الإرسال…', sent: 'انرسلت ✔ (رقم الرسالة: {id})', failed: 'فشل: ', uname: 'الاسم الظاهر (Enter = الافتراضي): ', avatar: 'رابط الصورة (Enter = تخطي): ',
    eTitle: 'عنوان الـ Embed: ', eDesc: 'وصف الـ Embed: ', eColor: 'اللون (red / green / blue / #ff8800 — Enter = تخطي): ', eFooter: 'نص الفوتر (Enter = تخطي): ', eImage: 'رابط الصورة الكبيرة (Enter = تخطي): ', eThumb: 'رابط الصورة الصغيرة (Enter = تخطي): ', eUrl: 'رابط العنوان (Enter = تخطي): ', eAuthor: 'اسم الكاتب (Enter = تخطي): ', eTime: 'تضيف الوقت الحالي؟ (y/n): ', eField: 'تضيف حقل؟ الاسم (Enter = كفاية): ', eFieldV: 'قيمة الحقل: ', eInline: 'بجنب الحقل اللي قبله؟ (y/n): ', badColor: 'لون غير معروف، تم تخطيه.', outText: 'تضيف نص فوق الـ Embed؟ (Enter = لا): ',
    file: 'مسار ملف JSON (اسحبه هنا): ', noFile: 'الملف غير موجود', badJson: 'الملف مو JSON صحيح: ', msgId: 'رقم الرسالة (Enter = آخر رسالة أرسلتها): ', noLast: 'ما في رقم رسالة معروف. الصق واحد.', newText: 'النص الجديد (Enter = إبقاء القديم): ', edited: 'تم التعديل ✔', deleted: 'انحذفت ✔', confirmDel: 'تحذف هذه الرسالة؟ (y/n): ',
    hm: ['إضافة ويب هوك', 'عرض الويب هوكات', 'اختبار ويب هوك', 'حذف ويب هوك', 'رجوع'], none: '(ما في)', test: 'شغّال ✔ — الروم: {c}', removed: 'تم الحذف.', yes: 'y', bye: 'مع السلامة!', lang: '1) English   2) العربية', secret: 'تنبيه: ملف webhooks.json فيه أسرار الويب هوك — لا تشاركه مع أحد.'
  }
};
function loadConf() { try { return JSON.parse(fs.readFileSync(CONF, 'utf8')) || {}; } catch { return {}; } }
const conf = loadConf();
let lang = conf.lang === 'ar' || conf.lang === 'en' ? conf.lang : '';
const t = (k, v) => { const x = T[lang || 'en'][k]; if (Array.isArray(x)) return x; let s = String(x); if (v) for (const [a, b] of Object.entries(v)) s = s.replace('{' + a + '}', b); return s; };

const rl = readline.createInterface({ input: process.stdin, terminal: false });
const queue = []; let waiter = null, closed = false;
rl.on('line', l => { if (waiter) { const w = waiter; waiter = null; w(l); } else queue.push(l); });
rl.on('close', () => { closed = true; if (waiter) { const w = waiter; waiter = null; w(null); } });
const ask = q => { process.stdout.write(q); return new Promise(res => { if (queue.length) res(queue.shift()); else if (closed) res(null); else waiter = res; }); };
const yes = s => /^(y|yes|ن|نعم|1)$/i.test(String(s || '').trim());

const store = W.loadStore();
const save = () => { try { W.saveStore(store); } catch (e) { console.log('⚠ ' + e.message); } };
const doFetch = (...a) => fetch(...a);

async function pickLang() {
  console.log(T.en.lang);
  const a = await ask('> ');
  lang = String(a || '').trim() === '2' ? 'ar' : 'en';
  conf.lang = lang;
  try { fs.writeFileSync(CONF, JSON.stringify(conf)); } catch { /* للقراءة فقط */ }
}

async function chooseHook() {
  if (!store.hooks.length) { console.log(t('noHooks')); return null; }
  if (store.hooks.length === 1) return store.hooks[0];
  console.log(t('which'));
  store.hooks.forEach((h, i) => console.log('  ' + (i + 1) + ') ' + h.name + '  ' + W.maskUrl(h.url)));
  const a = await ask('> ');
  const h = store.hooks[(parseInt(a, 10) || 0) - 1] || store.hooks.find(x => x.name.toLowerCase() === String(a || '').trim().toLowerCase());
  if (!h) console.log('✖ ' + t('bad'));
  return h || null;
}

async function addHook() {
  const a = await ask(t('add'));
  if (a === null) return;
  const wh = W.parseWebhook(a);
  if (!wh) { console.log('✖ ' + t('badUrl')); return; }
  const n = String(await ask(t('name')) || '').trim() || ('webhook-' + (store.hooks.length + 1));
  if (store.hooks.some(h => h.name.toLowerCase() === n.toLowerCase())) { console.log('✖ ' + t('nameTaken')); return; }
  store.hooks.push({ name: n, url: wh.url });
  save();
  console.log('✔ ' + t('saved') + '\n' + t('secret'));
}

/* الاسم والصورة يتحفظون مع الويب هوك: Enter = المحفوظ، وكلمة - = مسح */
async function identity(hook) {
  const p = {};
  const su = hook.username ? ' [' + hook.username + ']' : '', sa = hook.avatar ? ' [✔]' : '';
  let u = String(await ask(t('uname').replace(': ', su + ': ')) || '').trim();
  if (u === '-') { delete hook.username; u = ''; save(); } else if (u) { hook.username = u.slice(0, 80); save(); }
  if (hook.username) p.username = hook.username;
  let av = String(await ask(t('avatar').replace(': ', sa + ': ')) || '').trim();
  if (av === '-') { delete hook.avatar; av = ''; save(); } else if (av && /^https?:\/\//i.test(av)) { hook.avatar = av; save(); }
  if (hook.avatar) p.avatar_url = hook.avatar;
  return p;
}

async function deliver(hook, payload) {
  const err = W.validatePayload(payload, lang);
  if (err) { console.log('✖ ' + err); return; }
  console.log(t('sending'));
  const r = await W.send(doFetch, W.parseWebhook(hook.url), payload);
  if (!r.ok) { console.log('✖ ' + t('failed') + W.explain(r, lang)); return; }
  const id = r.data && r.data.id ? String(r.data.id) : '';
  console.log('✔ ' + t('sent', { id: id || '?' }));
  if (id) { store.sent.push({ id, hook: hook.name, at: new Date().toISOString() }); save(); }
}

async function sendText() {
  const hook = await chooseHook(); if (!hook) return;
  const txt = await ask(t('text'));
  if (txt === null || !txt.trim()) { console.log(t('empty')); return; }
  await deliver(hook, Object.assign(await identity(hook), { content: txt.replace(/\\n/g, '\n') }));
}

async function sendEmbed() {
  const hook = await chooseHook(); if (!hook) return;
  const o = {};
  o.title = String(await ask(t('eTitle')) || '').trim();
  o.description = String(await ask(t('eDesc')) || '').replace(/\\n/g, '\n').trim();
  const col = String(await ask(t('eColor')) || '').trim();
  if (col && W.parseColor(col) === null) console.log('⚠ ' + t('badColor')); else o.color = col;
  o.footer = String(await ask(t('eFooter')) || '').trim();
  o.author = String(await ask(t('eAuthor')) || '').trim();
  o.url = String(await ask(t('eUrl')) || '').trim();
  o.image = String(await ask(t('eImage')) || '').trim();
  o.thumbnail = String(await ask(t('eThumb')) || '').trim();
  o.timestamp = yes(await ask(t('eTime')));
  o.fields = [];
  while (o.fields.length < 25) {
    const n = String(await ask(t('eField')) || '').trim(); if (!n) break;
    const v = String(await ask(t('eFieldV')) || '').replace(/\\n/g, '\n').trim(); if (!v) break;
    o.fields.push({ name: n, value: v, inline: yes(await ask(t('eInline'))) });
  }
  const p = Object.assign(await identity(hook), { embeds: [W.buildEmbed(o)] });
  const top = String(await ask(t('outText')) || '').trim();
  if (top) p.content = top;
  await deliver(hook, p);
}

async function sendFile() {
  const hook = await chooseHook(); if (!hook) return;
  const raw = await ask(t('file')); if (raw === null) return;
  let fp = raw.trim().replace(/^["']|["']$/g, '');
  if (!fp || !fs.existsSync(fp) || !fs.statSync(fp).isFile()) { console.log('✖ ' + t('noFile')); return; }
  let p;
  try { p = JSON.parse(fs.readFileSync(fp, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { console.log('✖ ' + t('badJson') + e.message); return; }
  if (p && Array.isArray(p.embeds)) p.embeds = p.embeds.map(e => (e && typeof e === 'object') ? e : {});
  await deliver(hook, p);
}

async function pickMessage(hook) {
  const last = [...store.sent].reverse().find(s => s.hook === hook.name);
  const a = String(await ask(t('msgId')) || '').trim();
  const id = a || (last && last.id) || '';
  if (!/^\d{15,25}$/.test(id)) { console.log('✖ ' + t('noLast')); return ''; }
  return id;
}

async function editMsg() {
  const hook = await chooseHook(); if (!hook) return;
  const id = await pickMessage(hook); if (!id) return;
  const txt = await ask(t('newText')); if (!txt || !txt.trim()) { console.log(t('empty')); return; }
  const p = { content: txt.replace(/\\n/g, '\n') };
  const err = W.validatePayload(p, lang); if (err) { console.log('✖ ' + err); return; }
  const r = await W.edit(doFetch, W.parseWebhook(hook.url), id, p);
  console.log(r.ok ? '✔ ' + t('edited') : '✖ ' + t('failed') + W.explain(r, lang));
}

async function deleteMsg() {
  const hook = await chooseHook(); if (!hook) return;
  const id = await pickMessage(hook); if (!id) return;
  if (!yes(await ask(t('confirmDel')))) return;
  const r = await W.remove(doFetch, W.parseWebhook(hook.url), id);
  if (r.ok) { store.sent = store.sent.filter(s => s.id !== id); save(); }
  console.log(r.ok ? '✔ ' + t('deleted') : '✖ ' + t('failed') + W.explain(r, lang));
}

async function manage() {
  for (;;) {
    t('hm').forEach((x, i) => console.log('  ' + (i + 1 === 5 ? 0 : i + 1) + ') ' + x));
    const c = String(await ask(t('pick') + ': ') || '').trim();
    if (c === '1') await addHook();
    else if (c === '2') { if (!store.hooks.length) console.log(t('none')); store.hooks.forEach((h, i) => console.log('  ' + (i + 1) + ') ' + h.name + '  ' + W.maskUrl(h.url))); }
    else if (c === '3') {
      const h = await chooseHook(); if (!h) continue;
      const r = await W.info(doFetch, W.parseWebhook(h.url));
      console.log(r.ok ? '✔ ' + t('test', { c: (r.data && r.data.channel_id) || '?' }) : '✖ ' + t('failed') + W.explain(r, lang));
    } else if (c === '4') {
      const h = await chooseHook(); if (!h) continue;
      store.hooks = store.hooks.filter(x => x !== h); save(); console.log('✔ ' + t('removed'));
    } else if (c === '0' || c === '') return;
    else console.log('✖ ' + t('bad'));
  }
}

async function menu() {
  for (;;) {
    console.log('\n══════ Lnmx · ' + t('title') + ' ══════');
    t('menu').forEach((x, i) => console.log('  ' + (i + 1 === 8 ? 0 : i + 1) + ') ' + x));
    const a = await ask(t('pick') + ': ');
    if (a === null) return;
    try {
      const c = a.trim();
      if (c === '1') await sendText();
      else if (c === '2') await sendEmbed();
      else if (c === '3') await sendFile();
      else if (c === '4') await editMsg();
      else if (c === '5') await deleteMsg();
      else if (c === '6') await manage();
      else if (c === '7') await pickLang();
      else if (c === '0') { console.log(t('bye')); return; }
      else console.log('✖ ' + t('bad'));
    } catch (e) { console.log('✖ ' + e.message); }
  }
}

/* إرسال سريع بدون قائمة: node index.js --text "رسالة" [--hook اسم] */
async function quick(args) {
  const get = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
  const hook = get('--hook') ? store.hooks.find(h => h.name.toLowerCase() === get('--hook').toLowerCase()) : store.hooks[0];
  if (!hook) { console.log('✖ ' + t('noHooks')); process.exitCode = 1; return; }
  const p = {};
  if (get('--text')) p.content = get('--text').replace(/\\n/g, '\n');
  if (get('--file')) { try { Object.assign(p, JSON.parse(fs.readFileSync(get('--file'), 'utf8').replace(/^\uFEFF/, ''))); } catch (e) { console.log('✖ ' + t('badJson') + e.message); process.exitCode = 1; return; } }
  if (hook.username && !p.username) p.username = hook.username;
  if (hook.avatar && !p.avatar_url) p.avatar_url = hook.avatar;
  await deliver(hook, p);
}
(async () => {
  const args = process.argv.slice(2);
  if (args.includes('--text') || args.includes('--file')) { if (!lang) lang = 'en'; return quick(args); }
  if (!lang) await pickLang(); await menu();
})().then(() => rl.close(), e => { console.log('✖ ' + e.message); rl.close(); process.exitCode = 1; });
