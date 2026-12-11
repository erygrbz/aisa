'use strict';
/* Public form endpoints: online application, contact form, job application (with CV), newsletter */
const express = require('express');
const fs = require('fs');
const path = require('path');
const db = require('../lib/db');
const store = require('../lib/store');
const mailer = require('../lib/mailer');
const { rateLimit } = require('../lib/security');
const { cvUpload, PRIVATE_DIR, rel } = require('../lib/upload');
const { levels } = require('../lib/view-helpers');
const U = require('../lib/util');
const ai = require('../lib/ai');
const MKT = require('../lib/marketing');

const router = express.Router();
const ah = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const limit = rateLimit({ windowMs: 10 * 60 * 1000, max: 12, key: req => req.path });

const str = (v, max = 500) => String(v == null ? '' : v).trim().slice(0, max);
const twoWords = s => s.split(/\s+/).filter(Boolean).length >= 2;
const okMail = s => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
const okTrMobile = s => /^05\d{9}$/.test(s.replace(/\D/g, ''));
const okIntl = s => /^\+\d{10,15}$/.test(s.replace(/[\s()-]/g, ''));
/* JSON-only endpoints: browsers cannot send JSON cross-site without a CORS pre-flight */
const jsonOnly = (req, res, next) => req.is('application/json') ? next() : res.status(415).json({ ok: false, error: 'invalid' });
const truthy = v => v === true || v === 'true' || v === '1' || v === 'on';

async function save(type, req, { name, email, phone, subject, data, file, fileName }) {
  const prefix = { application: 'AISA', contact: 'AISA-MSG', job: 'AISA-HR', newsletter: 'AISA-NL' }[type] || 'AISA';
  const ref = U.randomRef(prefix);
  /* where the visitor came from (captured by /js/mk.js); form fields win */
  const mk = (req.body || {})._mk;
  data = Object.assign({}, MKT.attribution(mk), data || {});
  if (type !== 'newsletter') MKT.capi(req, mk, { event: 'Lead', email, phone });
  const ins = await db.q('INSERT INTO submissions (type, ref, name, email, phone, subject, data, file, file_name, ip) VALUES (?,?,?,?,?,?,?,?,?,?)',
    [type, ref, name || '', email || '', phone || '', subject || '', JSON.stringify(data || {}), file || null, fileName || null, String(req.ip || '').slice(0, 64)]);
  const payload = { ref, email, data: Object.assign({ name, email, phone, subject }, data) };
  if (type === 'application') {
    const crm = require('../lib/crm');
    crm.baseUrl(req).then(base => crm.onApplication(ins.insertId, base)).catch(e => console.error('[crm]', e.message));
  } else {
    const crm = require('../lib/crm');
    crm.baseUrl(req).then(async base => { await mailer.notify(type, Object.assign(payload, { link: base + '/admin/inbox/' + ins.insertId })); await crm.ack(ins.insertId, base); }).catch(() => mailer.notify(type, payload));
  }
  return ref;
}
/* Bots fill the hidden "website" field: pretend everything went fine. */
const isBot = b => !!(b && str(b.website));
const fakeRef = p => U.randomRef(p);

router.post('/apply', limit, jsonOnly, ah(async (req, res) => {
  const b = req.body || {};
  if (isBot(b)) return res.json({ ok: true, ref: fakeRef('AISA') });
  const LV = await levels();
  const lv = LV.find(l => l.key === b.level);
  const d = {
    level: lv ? lv.name : '', grade: str(b.grade, 60), student: str(b.student, 120), dob: str(b.dob, 10), school: str(b.school, 160),
    parent: str(b.parent, 120), relation: str(b.relation, 40), phone: str(b.phone, 20), email: str(b.email, 160), visit: str(b.visit, 80), heard: str(b.heard, 80), source: str(b.source, 20),
  };
  const errors = [];
  if (!lv) errors.push('level');
  if (!d.grade) errors.push('grade');
  if (!twoWords(d.student)) errors.push('student');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.dob)) errors.push('dob');
  if (!twoWords(d.parent)) errors.push('parent');
  if (!okTrMobile(d.phone)) errors.push('phone');
  if (!okMail(d.email)) errors.push('email');
  if (!truthy(b.kvkk)) errors.push('kvkk');
  if (errors.length) return res.status(422).json({ ok: false, error: 'invalid', fields: errors });
  d.coordinator = lv.coordinator ? `${lv.coordinator.name || ''} (${lv.coordinator.role || ''})` : '';
  const ref = await save('application', req, { name: d.parent, email: d.email, phone: d.phone, subject: `${d.level} · ${d.grade} · ${d.student}`, data: d });
  res.json({ ok: true, ref });
}));

/* ad landing pages (campus invitation) → CRM application with source "landing" */
const lpLimit = rateLimit({ windowMs: 10 * 60 * 1000, max: 8, key: req => req.path });
router.post('/landing', lpLimit, jsonOnly, ah(async (req, res) => {
  const b = req.body || {};
  if (isBot(b)) return res.json({ ok: true });
  const all = await store.list('landings');
  const L = all.find(x => x._slug === str(b.slug, 100));
  if (!L) return res.status(404).json({ ok: false, error: 'not_found' });
  const slots = (L.slots || []).filter(x => x && x.label);
  const slot = slots[parseInt(b.slot, 10)] || null;
  const d = {
    parent: str(b.name, 120), phone: str(b.phone, 24), email: str(b.email, 160), visit_date: str(b.visit_date, 10), visit_time: slot ? `${slot.label}${slot.hours ? ' (' + slot.hours + ')' : ''}` : '',
    child_age: b.child_age === 'coklu' ? 'Birden fazla çocuk' : str(b.child_age, 3), whatsapp: truthy(b.whatsapp) ? 'Evet' : 'Hayır',
    source: 'landing', landing: L._slug, lang: str(L.lang, 5),
  };
  ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid'].forEach(k => { if (b[k]) d[k] = str(b[k], 120); });
  if (b.referrer) d.referrer = str(b.referrer, 300);
  const errors = [];
  if (!twoWords(d.parent)) errors.push('name');
  const ph = d.phone.replace(/[^\d+]/g, '');
  if (!(okTrMobile(d.phone) || okIntl(d.phone) || /^00\d{10,15}$/.test(ph))) errors.push('phone');
  if (d.email && !okMail(d.email)) errors.push('email');
  const price = b.kind === 'price';
  if (price) { d.request = 'price'; d.visit_date = ''; d.visit_time = ''; }
  else {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.visit_date)) errors.push('visit_date');
    if (slots.length && !slot) errors.push('slot');
  }
  if (!d.child_age) errors.push('child_age');
  if (!truthy(b.kvkk)) errors.push('kvkk');
  if (errors.length) return res.status(422).json({ ok: false, error: 'invalid', fields: errors });
  if (!price) d.visit = `${d.visit_date}${d.visit_time ? ' · ' + d.visit_time : ''}`;
  const ref = await save('application', req, { name: d.parent, email: d.email, phone: d.phone, subject: price ? `Ücret bilgisi talebi · ${d.child_age} yaş · /${L._slug}` : `Kampüs ziyareti · ${d.visit} · /${L._slug}`, data: d });
  require('../lib/db').q('INSERT INTO landing_stats (slug, day, leads) VALUES (?, CURDATE(), 1) ON DUPLICATE KEY UPDATE leads=leads+1', [L._slug]).catch(() => {});
  res.json({ ok: true, ref });
}));

/* Open Day registration → openday_regs (+ e-mails with the calendar file) */
const odLimit = rateLimit({ windowMs: 10 * 60 * 1000, max: 8, key: req => req.path });
router.post('/openday', odLimit, jsonOnly, ah(async (req, res) => {
  const OD = require('../lib/openday');
  const b = req.body || {};
  if (isBot(b)) return res.json({ ok: true, ref: fakeRef('AISA-OD') });
  const cfg = await OD.config();
  if (!OD.isOpen(cfg)) return res.status(409).json({ ok: false, error: 'closed' });
  const g = OD.GRADES.find(x => x[0] === str(b.grade, 8));
  const d = { parent_name: str(b.parent, 120), phone: str(b.phone, 30), email: str(b.email, 160), child_name: str(b.child, 120), child_age: parseInt(b.age, 10), grade: g ? g[1] : '', level: g ? g[2] : '' };
  d.whatsapp = truthy(b.wa_same) ? d.phone : str(b.whatsapp, 30);
  const okPhone = v => { const ph = v.replace(/[^\d+]/g, ''); return okTrMobile(v) || okIntl(v) || /^00\d{10,15}$/.test(ph) || /^\d{10,15}$/.test(ph); };
  const errors = [];
  if (!twoWords(d.parent_name)) errors.push('parent');
  if (!okPhone(d.phone)) errors.push('phone');
  if (!okMail(d.email)) errors.push('email');
  if (!okPhone(d.whatsapp)) errors.push('whatsapp');
  if (!d.child_name) errors.push('child');
  if (!(d.child_age >= 2 && d.child_age <= 19)) errors.push('age');
  if (!g) errors.push('grade');
  if (!truthy(b.kvkk)) errors.push('kvkk');
  if (errors.length) return res.status(422).json({ ok: false, error: 'invalid', fields: errors });
  const meta = {};
  ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid'].forEach(k => { if (b[k]) meta[k] = str(b[k], 120); });
  if (b.referrer) meta.referrer = str(b.referrer, 300);
  Object.entries(MKT.attribution(b._mk)).forEach(([k, v]) => { if (meta[k] == null) meta[k] = v; });
  MKT.capi(req, b._mk, { event: 'CompleteRegistration', email: d.email, phone: d.phone });
  const ref = U.randomRef('AISA-OD');
  const r = await db.q('INSERT INTO openday_regs (ref, event_date, parent_name, phone, email, whatsapp, child_name, child_age, grade, level, meta, ip_hash) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
    [ref, (cfg.event || {}).date || '', d.parent_name, d.phone, d.email, d.whatsapp, d.child_name, d.child_age, d.grade, d.level, JSON.stringify(meta), ai.ipHash(req.ip)]);
  const base = await require('../lib/crm').baseUrl(req);
  OD.onRegistration(r.insertId, base);
  res.json({ ok: true, ref });
}));

router.post('/contact', limit, jsonOnly, ah(async (req, res) => {
  const b = req.body || {};
  if (isBot(b)) return res.json({ ok: true, ref: fakeRef('AISA-MSG') });
  const d = { name: str(b.name, 120), email: str(b.email, 160), phone: str(b.phone, 20), subject: str(b.subject || b.topic, 160), message: str(b.message, 5000) };
  const errors = [];
  if (!twoWords(d.name)) errors.push('name');
  if (!okMail(d.email)) errors.push('email');
  if (d.phone && !okTrMobile(d.phone)) errors.push('phone');
  if (d.message.length < 5) errors.push('message');
  if (!truthy(b.kvkk)) errors.push('kvkk');
  if (errors.length) return res.status(422).json({ ok: false, error: 'invalid', fields: errors });
  const ref = await save('contact', req, { name: d.name, email: d.email, phone: d.phone, subject: d.subject || 'Contact form', data: d });
  res.json({ ok: true, ref });
}));

router.post('/careers', limit, (req, res, next) => {
  cvUpload.single('cv')(req, res, err => {
    if (err) return res.status(400).json({ ok: false, error: 'file' });
    next();
  });
}, ah(async (req, res) => {
  const b = req.body || {};
  const drop = () => { if (req.file) fs.unlink(req.file.path, () => {}); };
  if (isBot(b)) { drop(); return res.json({ ok: true, ref: fakeRef('AISA-HR') }); }
  const d = { position: str(b.position, 160), name: str(b.name, 120), email: str(b.email, 160), phone: str(b.phone, 24), note: str(b.note, 5000) };
  const errors = [];
  if (!d.position) errors.push('position');
  if (!twoWords(d.name)) errors.push('name');
  if (!okMail(d.email)) errors.push('email');
  if (!okTrMobile(d.phone) && !okIntl(d.phone)) errors.push('phone');
  if (!truthy(b.kvkk)) errors.push('kvkk');
  if (!req.file) errors.push('cv');
  if (errors.length) { drop(); return res.status(422).json({ ok: false, error: errors.includes('cv') && errors.length === 1 ? 'file' : 'invalid', fields: errors }); }
  const ref = await save('job', req, { name: d.name, email: d.email, phone: d.phone, subject: d.position, data: d, file: rel(req.file.path, PRIVATE_DIR), fileName: path.basename(req.file.originalname).slice(0, 200) });
  res.json({ ok: true, ref });
}));

router.post('/newsletter', limit, jsonOnly, ah(async (req, res) => {
  const b = req.body || {};
  const P = await store.getPage('news');
  const message = ((P.newsletter || {}).thanks || 'Thank you for subscribing.').replace(/^✓\s*/, '✓ ');
  if (isBot(b)) return res.json({ ok: true, message });
  const email = str(b.email, 160).toLowerCase();
  if (!okMail(email)) return res.status(422).json({ ok: false, error: 'invalid' });
  const exists = await db.one("SELECT id FROM submissions WHERE type='newsletter' AND email=?", [email]);
  if (!exists) await save('newsletter', req, { name: '', email, subject: 'Newsletter', data: { email } });
  res.json({ ok: true, message });
}));

/* ---------------- AI assistant ---------------- */
const aiLimit = rateLimit({ windowMs: 10 * 60 * 1000, max: 30, key: () => 'ai' });
router.post('/ai/chat', aiLimit, jsonOnly, ah(async (req, res) => {
  const b = req.body || {};
  if (isBot(b)) return res.json({ ok: true, answer: '', actions: [] });
  try {
    const r = await ai.chat({ messages: b.messages, session: str(b.session, 40), ip: req.ip, source: b.source === 'mobile' ? 'mobile' : 'site', page: str(b.page, 190) });
    res.json({ ok: true, id: r.id, answer: r.answer, actions: r.actions, lang: r.lang });
  } catch (e) {
    const code = e.code || 'error';
    if (code === 'provider') console.error('[ai]', e.message);
    res.status({ limit: 429, disabled: 404, empty: 400 }[code] || 502).json({ ok: false, error: code });
  }
}));
router.post('/ai/rate', aiLimit, jsonOnly, ah(async (req, res) => {
  const b = req.body || {}; const id = parseInt(b.id, 10); const v = b.value > 0 ? 1 : -1;
  if (id) await require('../lib/db').q('UPDATE ai_chats SET rating=? WHERE id=? AND session=?', [v, id, str(b.session, 40)]);
  res.json({ ok: true });
}));

/* which action button a visitor clicked under an answer (for the AI dashboard) */
const evLimit = rateLimit({ windowMs: 10 * 60 * 1000, max: 60, key: req => req.path });
router.post('/ai/event', evLimit, jsonOnly, ah(async (req, res) => {
  const b = req.body || {}; const id = parseInt(b.id, 10) || null; const a = str(b.action, 20); const session = str(b.session, 40);
  if (!ai.ACTIONS.includes(a)) return res.json({ ok: true });
  const db = require('../lib/db');
  if (id) await db.q("UPDATE ai_chats SET clicked=IF(FIND_IN_SET(?, clicked), clicked, TRIM(BOTH ',' FROM CONCAT(clicked, ',', ?))) WHERE id=? AND session=?", [a, a, id, session]);
  await db.q('INSERT INTO ai_events (session, kind, chat_id, place, page, lang, source, ip_hash) VALUES (?,?,?,?,?,?,?,?)',
    [session, a, id, str(b.place, 20).replace(/[^a-z]/g, ''), str(b.page, 190), str(b.lang, 8).replace(/[^a-z]/g, ''), b.source === 'mobile' ? 'mobile' : 'site', ai.ipHash(req.ip)]);
  res.json({ ok: true });
}));

/* first-party anonymous counts from /js/mk.js (sendBeacon) */
const hitLimit = rateLimit({ windowMs: 10 * 60 * 1000, max: 400, key: () => 'ev' });
router.post('/ev', hitLimit, jsonOnly, (req, res) => { MKT.hit(req.body || {}, req).catch(e => console.error('[ev]', e.message)); res.status(204).end(); });

router.use((req, res) => res.status(404).json({ ok: false, error: 'not_found' }));

module.exports = router;
