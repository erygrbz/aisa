'use strict';
/* Admin panel */
const express = require('express');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const db = require('../lib/db');
const store = require('../lib/store');
const schema = require('../schema');
const sec = require('../lib/security');
const { mediaUpload, PUBLIC_DIR, PRIVATE_DIR, rel } = require('../lib/upload');
const { obj: cleanObj, fieldsOf } = require('../lib/content-clean');
const { levels } = require('../lib/view-helpers');
const mailer = require('../lib/mailer');
const i18n = require('../lib/admin-i18n');
const U = require('../lib/util');
const perms = require('../lib/perms');

const router = express.Router();
const ASSET_V = Date.now().toString(36);
const ah = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/* routes that a level slug may not take */
const RESERVED = ['admin', 'api', 'news', 'events', 'admissions', 'parents', 'gallery', 'contact', 'careers', 'student-life', 'academics', 'our-school', 'legal', 'uploads', 'css', 'js', 'img', 'fonts', 'robots.txt', 'sitemap.xml', 'events.ics'];
const A_KEY_ERR = { tr: 'Kurulum anahtarı hatalı (.env dosyasındaki SETUP_KEY).', en: 'Wrong setup key (SETUP_KEY in the .env file).' };
const SUB_TYPES = ['application', 'contact', 'job', 'newsletter'];
const SUB_STATUS = ['new', 'in_progress', 'done', 'archived'];

router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); res.set('X-Robots-Tag', 'noindex, nofollow'); next(); });

/* locals for every admin view */
router.use(ah(async (req, res, next) => {
  const lang = (req.session.user && req.session.user.lang) || req.session.lang || 'tr';
  const u = req.session.user || null;
  res.locals.A = {
    lang, t: i18n.t(lang), L: i18n.L(lang), dict: i18n.T[lang], version: require('../package.json').version, user: u, isAdmin: !!(u && u.role === 'admin'),
    csrf: sec.csrfToken(req), path: req.path, schema, esc: U.esc, fmtDate: U.fmtDate,
    assetV: ASSET_V,
  };
  res.locals.A.query = req.query;
  Object.assign(res.locals, { esc: U.esc, fmtDate: U.fmtDate, json: U.json });
  res.locals.A.can = () => false;
  if (u) {
    /* re-read the user on every request so role / permission / deactivation changes apply at once */
    const fresh = await db.one('SELECT id, role, perms, active FROM users WHERE id=?', [u.id]);
    if (!fresh || !fresh.active) { return req.session.destroy(() => res.redirect('/admin/login')); }
    u.role = fresh.role;
    const can = perms.checker(fresh);
    Object.assign(res.locals.A, { isAdmin: fresh.role === 'admin', can, perms: perms.list(fresh) });
    req.can = can;
    const c = await db.q("SELECT type, COUNT(*) n FROM submissions WHERE status='new' GROUP BY type");
    res.locals.A.badges = Object.fromEntries(c.filter(r => can(perms.TYPE_PERM[r.type] || 'admin')).map(r => [r.type, r.n]));
    if (can('openday')) { try { const o = await db.one("SELECT COUNT(*) n FROM openday_regs WHERE status='new'"); if (o && o.n) res.locals.A.badges.openday = o.n; } catch (e) { /* table missing */ } }
    res.locals.aiTodo = 0;
    if (can('ai')) { try { const t = await db.one("SELECT COUNT(*) n FROM ai_chats WHERE unknown=1 AND taught=0 AND created_at > (NOW() - INTERVAL 30 DAY)"); res.locals.aiTodo = t ? t.n : 0; } catch (e) { /* table missing */ } }
  }
  next();
}));
router.use(sec.csrfCheck);

/* ---------------- auth ---------------- */
const loginLimit = sec.rateLimit({ windowMs: 15 * 60 * 1000, max: 10, key: () => 'login' });
async function hasUsers() { const r = await db.one('SELECT COUNT(*) n FROM users'); return r.n > 0; }

router.get('/setup', ah(async (req, res) => {
  if (await hasUsers()) return res.redirect('/admin/login');
  res.render('admin/setup', { error: '', form: {}, needKey: !!process.env.SETUP_KEY });
}));
router.post('/setup', ah(async (req, res) => {
  if (await hasUsers()) return res.redirect('/admin/login');
  const { name = '', email = '', password = '' } = req.body;
  const t = res.locals.A.t; const needKey = !!process.env.SETUP_KEY;
  if (needKey && req.body.setup_key !== process.env.SETUP_KEY) return res.render('admin/setup', { error: A_KEY_ERR[res.locals.A.lang], form: req.body, needKey });
  if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.render('admin/setup', { error: t('required'), form: req.body, needKey });
  if (password.length < 8) return res.render('admin/setup', { error: t('password_short'), form: req.body, needKey });
  await db.q('INSERT INTO users (name,email,password_hash,role,lang) VALUES (?,?,?,?,?)', [name.trim(), email.trim().toLowerCase(), await bcrypt.hash(password, 11), 'admin', res.locals.A.lang]);
  res.redirect('/admin/login?created=1');
}));
router.get('/login', ah(async (req, res) => {
  if (!(await hasUsers())) return res.redirect('/admin/setup');
  if (req.session.user) return res.redirect('/admin');
  res.render('admin/login', { error: '', email: '', created: !!req.query.created });
}));
router.post('/login', loginLimit, ah(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const u = await db.one('SELECT * FROM users WHERE email=? AND active=1', [email]);
  const ok = u && await bcrypt.compare(String(req.body.password || ''), u.password_hash);
  if (!ok) return res.status(401).render('admin/login', { error: res.locals.A.t('login_error'), email, created: false });
  const back = req.session.returnTo && req.session.returnTo.startsWith('/admin') ? req.session.returnTo : '/admin';
  req.session.regenerate(err => {
    if (err) return res.redirect('/admin/login');
    req.session.user = { id: u.id, name: u.name, email: u.email, role: u.role, lang: u.lang };
    db.q('UPDATE users SET last_login=NOW() WHERE id=?', [u.id]).catch(() => {});
    req.session.save(() => res.redirect(back));
  });
}));
router.post('/logout', (req, res) => { req.session.destroy(() => res.redirect('/admin/login')); });
router.post('/lang', ah(async (req, res) => {
  const lang = req.body.lang === 'en' ? 'en' : 'tr';
  req.session.lang = lang;
  if (req.session.user) { req.session.user.lang = lang; await db.q('UPDATE users SET lang=? WHERE id=?', [lang, req.session.user.id]); }
  res.redirect(req.get('referer') && req.get('referer').includes('/admin') ? req.get('referer') : '/admin');
}));

router.use(sec.requireUser);

/* permission guard */
router.use((req, res, next) => {
  const need = perms.required(req.method, req.path);
  if (need === null) return next();
  const ok = need === 'admin' ? res.locals.A.isAdmin : req.can(need);
  if (ok) return next();
  return denied(req, res);
});
function denied(req, res) {
  res.status(403);
  if (req.method !== 'GET' || (req.get('accept') || '').includes('json')) return res.json({ ok: false, error: 'forbidden' });
  return res.render('admin/denied', {});
}
const allowedTypes = req => SUB_TYPES.filter(t => req.can(perms.TYPE_PERM[t]));

/* option lists that come from page data (news / event categories) */
async function optionsFrom() {
  const news = await store.getPage('news'); const ev = await store.getPage('events'); const bl = await store.getPage('blog');
  return {
    'blog.topics': (bl.topics || []).filter(c => c && c.name).map(c => [c.name, c.name]),
    'news.categories': (news.categories || []).map(c => [c.name, c.name]),
    'events.categories': (ev.categories || []).map(c => [c.name, c.name]),
  };
}
async function editorCtx() {
  const LV = await levels();
  return { levels: LV.map(l => ({ key: l.key, name: l.name, color: l.color })), options: await optionsFrom() };
}

/* ---------------- dashboard ---------------- */
router.get('/', ah(async (req, res) => {
  const types = allowedTypes(req);
  const counts = Object.fromEntries((await db.q("SELECT type, SUM(status='new') AS n, COUNT(*) AS total FROM submissions GROUP BY type")).filter(r => types.includes(r.type)).map(r => [r.type, { n: +r.n, total: +r.total }]));
  const recent = (await requestRows(req, { limit: 8 })).rows;
  if (req.can('openday')) { try { const o = await db.one("SELECT SUM(status='new') n, COUNT(*) total FROM openday_regs"); counts.openday = { n: +o.n || 0, total: +o.total || 0 }; } catch (e) { /* table missing */ } }
  const today = require('../lib/page-data').todayStr();
  const events = (await store.list('events', { order: 'date_asc', all: true })).filter(e => (e.date || '') >= today).slice(0, 5);
  const changed = (await db.q('SELECT id,type,data,updated_at FROM items ORDER BY updated_at DESC LIMIT 30')).filter(r => req.can('c:' + r.type)).slice(0, 6);
  res.render('admin/dashboard', { counts, recent, events, changed: changed.map(r => ({ id: r.id, type: r.type, updated_at: r.updated_at, title: (() => { const d = store.parse(r.data, {}); const def = schema.collections[r.type]; return def ? (d[def.titleKey] || '') : ''; })() })) });
}));

/* ---------------- pages ---------------- */
router.get('/pages', (req, res) => res.render('admin/pages', {}));
router.get('/pages/:slug', ah(async (req, res, next) => {
  const def = schema.pages[req.params.slug]; if (!def) return next();
  res.render('admin/editor', { kind: 'page', key: req.params.slug, def, data: await store.getPage(req.params.slug), meta: {}, ctx: await editorCtx(), title: res.locals.A.L(def.label), previewUrl: def.url, backUrl: '/admin/pages' });
}));
router.post('/pages/:slug', ah(async (req, res) => {
  const def = schema.pages[req.params.slug]; if (!def) return res.status(404).json({ ok: false });
  const LV = await levels();
  const old = await store.getPage(req.params.slug);
  const data = cleanObj(def.fields, (req.body || {}).data, old, { isAdmin: res.locals.A.isAdmin, levelKeys: LV.map(l => l.key) });
  let warning = '';
  if (req.params.slug === 'contact' && data.map && data.map.embed) {
    /* maps.app.goo.gl short links: follow the redirect once to get the full Google Maps address */
    if (U.isShortMapLink(data.map.embed)) {
      try {
        let u = data.map.embed.trim();
        for (let i = 0; i < 5 && !U.mapEmbed(u); i++) {
          const r = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(8000) });
          const loc = r.headers.get('location'); if (!loc) break;
          u = new URL(loc, u).href;
          const cont = u.match(/[?&]continue=([^&]+)/); if (cont) u = decodeURIComponent(cont[1]);
        }
        if (U.mapEmbed(u)) data.map.embed = u;
      } catch (e) { /* keep what the user pasted */ }
    }
    if (!U.mapEmbed(data.map.embed)) warning = res.locals.A.lang === 'tr'
      ? 'Kaydedildi, ancak harita kodu tanınmadı. Google Maps → Paylaş → Harita yerleştir → HTML\'yi kopyala ile alınan iframe kodunu yapıştırın.'
      : 'Saved, but the map code was not recognised. Paste the iframe code from Google Maps → Share → Embed a map → Copy HTML.';
  }
  await store.savePage(req.params.slug, Object.assign({}, old, data), req.session.user.id);
  res.json({ ok: true, warning });
}));

/* ---------------- collections ---------------- */
router.get('/c/landings', (req, res) => res.redirect('/admin/landing' + (req.query.deleted ? '?deleted=1' : '')));

function colDef(req, res, next) { const def = schema.collections[req.params.type]; if (!def) return next('route'); req.def = def; next(); }
router.get('/c/:type', colDef, ah(async (req, res) => {
  const order = req.def.order === 'manual' ? '' : req.def.order;
  const items = await store.list(req.params.type, { all: true, order });
  res.render('admin/list', { type: req.params.type, def: req.def, items, LV: await levels() });
}));
router.post('/c/:type/reorder', colDef, ah(async (req, res) => {
  const ids = (req.body.ids || []).map(Number).filter(Boolean);
  await store.reorder(req.params.type, ids);
  res.json({ ok: true });
}));
router.get('/c/:type/:id', colDef, ah(async (req, res, next) => {
  const def = req.def; let data = {}, meta = { status: 'published', slug: '' };
  if (req.params.id !== 'new') {
    const it = await store.getItem(+req.params.id); if (!it || it._type !== req.params.type) return next();
    data = it; meta = { status: it._status, slug: it._slug || '', id: it._id };
  } else if (def.fixed) return res.redirect('/admin/c/' + req.params.type);
  if (req.params.id === 'new' && req.params.type === 'ai_knowledge' && req.query.q) {
    data = { q: String(req.query.q).slice(0, 300), a: String(req.query.a || '').slice(0, 4000) };
    req.session.aiTeach = parseInt(req.query.from, 10) || null;
  }
  const preview = meta.id && def.preview ? def.preview(data) : '';
  res.render('admin/editor', { kind: 'item', key: req.params.type, def, data, meta, ctx: await editorCtx(), title: meta.id ? (data[def.titleKey] || res.locals.A.L(def.label)) : res.locals.A.t('add_new'), previewUrl: preview, backUrl: req.params.type === 'landings' ? '/admin/landing' : '/admin/c/' + req.params.type });
}));
router.post('/c/:type/:id', colDef, ah(async (req, res) => {
  const def = req.def, type = req.params.type; const isNew = req.params.id === 'new';
  if (isNew && def.fixed) return res.status(403).json({ ok: false, error: 'fixed' });
  let old = {};
  if (!isNew) { const it = await store.getItem(+req.params.id); if (!it || it._type !== type) return res.status(404).json({ ok: false }); old = it; }
  const LV = await levels();
  const body = req.body || {}; const metaIn = body.meta || {};
  const data = cleanObj(fieldsOf(def), body.data, old, { isAdmin: res.locals.A.isAdmin, levelKeys: LV.map(l => l.key) });
  /* required fields */
  const missing = fieldsOf(def).filter(f => f.required && (data[f.k] === '' || data[f.k] == null)).map(f => f.k);
  if (missing.length) return res.status(422).json({ ok: false, error: 'required', fields: missing });
  /* slug */
  let slug = null;
  if (def.slugFrom) {
    slug = U.slugify(metaIn.slug || data[def.slugFrom]);
    if (type === 'levels' && RESERVED.includes(slug)) slug = slug + '-level';
    if (type === 'landings') {
      const LVs = (await levels()).map(l => l._slug);
      if (RESERVED.includes(slug) || LVs.includes(slug)) slug = slug + '-lp';
    }
    if (type === 'levels') {
      const lps = (await store.list('landings', { all: true })).map(l => l._slug);
      if (lps.includes(slug)) slug = slug + '-level';
    }
    let base = slug, n = 2; while (await store.slugTaken(type, slug, isNew ? 0 : +req.params.id)) slug = `${base}-${n++}`;
  }
  const meta = { slug, status: def.statusable ? (metaIn.status === 'draft' ? 'draft' : 'published') : 'published', date: def.dateKey ? (data[def.dateKey] || null) : null };
  /* keep level identity */
  if (type === 'levels' && old.key) data.key = old.key;
  const id = await store.saveItem(type, isNew ? null : +req.params.id, data, meta, req.session.user.id);
  if (type === 'ai_knowledge' && isNew && req.session.aiTeach) { await db.q('UPDATE ai_chats SET taught=1 WHERE id=?', [req.session.aiTeach]); req.session.aiTeach = null; }
  res.json({ ok: true, id, slug, redirect: isNew ? `/admin/c/${type}/${id}` : null, preview: def.preview ? def.preview(Object.assign({ _slug: slug }, data)) : '' });
}));
router.post('/c/:type/:id/delete', colDef, ah(async (req, res) => {
  if (req.def.fixed) return res.status(403).send(res.locals.A.t('forbidden'));
  await store.deleteItem(req.params.type, +req.params.id);
  res.redirect('/admin/c/' + req.params.type + '?deleted=1');
}));
router.post('/c/:type/:id/duplicate', colDef, ah(async (req, res) => {
  if (req.def.fixed) return res.status(403).send(res.locals.A.t('forbidden'));
  const it = await store.getItem(+req.params.id); if (!it) return res.redirect('/admin/c/' + req.params.type);
  const def = req.def; const data = Object.assign({}, it);
  if (def.titleKey && data[def.titleKey]) data[def.titleKey] = data[def.titleKey] + ' (copy)';
  let slug = def.slugFrom ? U.slugify(data[def.slugFrom]) : null;
  if (slug) { let base = slug, n = 2; while (await store.slugTaken(req.params.type, slug, 0)) slug = `${base}-${n++}`; }
  const id = await store.saveItem(req.params.type, null, data, { slug, status: def.statusable ? 'draft' : 'published', date: def.dateKey ? data[def.dateKey] || null : null }, req.session.user.id);
  res.redirect(`/admin/c/${req.params.type}/${id}`);
}));


/* ---------------- AI assistant ---------------- */
const ai = require('../lib/ai');
const AI_LN = { tr: 'Türkçe', en: 'English', ru: 'Русский', de: 'Deutsch', ar: 'العربية', uk: 'Українська', fr: 'Français', fa: 'فارسی', pl: 'Polski', nl: 'Nederlands', es: 'Español', it: 'Italiano', az: 'Azərbaycan', kk: 'Қазақ', ro: 'Română' };
const aiRange = q => ([7, 30, 90].includes(+q.r) ? +q.r : 30);
router.get('/ai', ah(async (req, res) => {
  const c = await ai.config();
  const tab = ['overview', 'chats', 'messages', 'test'].includes(req.query.tab) ? req.query.tab : 'overview';
  const R = aiRange(req.query);
  const k = await ai.knowledge();
  const cfg = { enabled: c.enabled !== false, ready: ai.ready(c), provider: c.provider, fallback: c.fallback !== false, anthropic: !!String(c.anthropic_key || '').trim(), openai: !!String(c.openai_key || '').trim(), anthropic_model: c.anthropic_model, openai_model: c.openai_model, log: c.log !== false, name: c.name, cost_in: +c.cost_in || 0, cost_out: +c.cost_out || 0, retention: +c.retention_days || 90 };
  const todo = (await db.one("SELECT COUNT(*) n FROM ai_chats WHERE unknown=1 AND taught=0 AND ok=1 AND created_at > (NOW() - INTERVAL 30 DAY)")).n;
  const base = { tab, R, cfg, k: k.stats || {}, todo, LN: AI_LN };
  const IN = `created_at > (NOW() - INTERVAL ${R} DAY) AND source<>'admin'`;
  if (tab === 'overview') {
    const kp = await db.one(`SELECT COUNT(*) q, COUNT(DISTINCT session) s, COUNT(DISTINCT ip_hash) v, SUM(ok=1 AND unknown=0) ans, SUM(ok=1 AND unknown=1) unk, SUM(ok=0) errs,
      SUM(rating=1) up, SUM(rating=-1) down, SUM(tokens_in) tin, SUM(tokens_out) tout, ROUND(AVG(NULLIF(ms,0))) ms, SUM(clicked<>'') clicks, SUM(FIND_IN_SET('apply',clicked)>0) apply, SUM(FIND_IN_SET('visit',clicked)>0) visit, SUM(source='mobile') mob
      FROM ai_chats WHERE ${IN}`);
    const prev = await db.one(`SELECT COUNT(*) q, COUNT(DISTINCT session) s FROM ai_chats WHERE created_at > (NOW() - INTERVAL ${R * 2} DAY) AND created_at <= (NOW() - INTERVAL ${R} DAY) AND source<>'admin'`);
    const daily = await db.q(`SELECT DATE(created_at) d, SUM(ok=1 AND unknown=0) a, SUM(ok=0 OR unknown=1) u FROM ai_chats WHERE ${IN} GROUP BY DATE(created_at)`);
    const hours = await db.q(`SELECT HOUR(created_at) h, COUNT(*) n FROM ai_chats WHERE ${IN} GROUP BY HOUR(created_at)`);
    const langs = await db.q(`SELECT lang, COUNT(*) n FROM ai_chats WHERE ${IN} GROUP BY lang ORDER BY n DESC LIMIT 10`);
    const pages = await db.q(`SELECT IF(page='','—',SUBSTRING_INDEX(page,'?',1)) page, COUNT(*) n FROM ai_chats WHERE ${IN} GROUP BY 1 ORDER BY n DESC LIMIT 8`);
    const top = await db.q(`SELECT LOWER(TRIM(TRAILING '?' FROM TRIM(q))) k, MAX(q) q, COUNT(*) n, MAX(id) id, SUM(unknown=1 AND taught=0) unk FROM ai_chats WHERE ${IN} AND ok=1 GROUP BY 1 ORDER BY n DESC, id DESC LIMIT 10`);
    const acts = await Promise.all(ai.ACTIONS.map(async a => { const r = await db.one(`SELECT SUM(FIND_IN_SET(?,actions)>0) sug, SUM(FIND_IN_SET(?,clicked)>0) clk FROM ai_chats WHERE ${IN}`, [a, a]); return { a, sug: +r.sug || 0, clk: +r.clk || 0 }; }));
    const prov = await db.q(`SELECT provider, COUNT(*) n, SUM(ok=0) e FROM ai_chats WHERE ${IN} GROUP BY provider`);
    const unanswered = await db.q(`SELECT id, q, lang, created_at FROM ai_chats WHERE unknown=1 AND taught=0 AND ok=1 AND created_at > (NOW() - INTERVAL 30 DAY) ORDER BY id DESC LIMIT 6`);
    const EIN = `created_at > (NOW() - INTERVAL ${R} DAY) AND kind='whatsapp'`;
    const wa = (await db.one(`SELECT COUNT(*) clicks, COUNT(DISTINCT session) people, SUM(place='answer') answer, SUM(place='live') live, SUM(place='tools') tools, SUM(source='mobile') mob FROM ai_events WHERE ${EIN}`)) || {};
    const waList = await db.q(`SELECT e.session, MIN(e.created_at) at, COUNT(*) clicks, MAX(e.lang) lang, MAX(e.source) src, MAX(e.page) page,
      (SELECT q FROM ai_chats c WHERE c.session=e.session ORDER BY c.id LIMIT 1) q, (SELECT COUNT(*) FROM ai_chats c WHERE c.session=e.session) msgs
      FROM ai_events e WHERE ${EIN.replace(/created_at/g, 'e.created_at').replace("kind=", 'e.kind=')} GROUP BY e.session ORDER BY at DESC LIMIT 8`);
    const waLangs = await db.q(`SELECT lang, COUNT(DISTINCT session) n FROM ai_events WHERE ${EIN} GROUP BY lang ORDER BY n DESC LIMIT 6`);
    return res.render('admin/ai', Object.assign(base, { kp: kp || {}, prev: prev || {}, daily, hours, langs, pages, top, acts, prov, unanswered, wa, waList, waLangs, waOn: !!ai.waDigits(c) }));
  }
  if (tab === 'chats') {
    const page = Math.max(1, parseInt(req.query.p, 10) || 1), per = 30;
    const q = String(req.query.q || '').trim().slice(0, 100);
    const wf = req.query.wa === '1';
    const W = IN + (q ? ' AND session IN (SELECT session FROM ai_chats WHERE q LIKE ? OR a LIKE ?)' : '') + (wf ? " AND session IN (SELECT session FROM ai_events WHERE kind='whatsapp')" : '');
    const args = q ? ['%' + q + '%', '%' + q + '%'] : [];
    const rows = await db.q(`SELECT session, MIN(created_at) start, MAX(created_at) last, COUNT(*) n, MAX(source) src, GROUP_CONCAT(DISTINCT lang) langs, SUM(unknown=1) unk, SUM(ok=0) errs,
      SUM(rating=1) up, SUM(rating=-1) down, GROUP_CONCAT(DISTINCT NULLIF(clicked,'')) clicked, MIN(id) fid, MAX(id) lid, MAX(page) page,
      (SELECT COUNT(*) FROM ai_events e WHERE e.session=ai_chats.session AND e.kind='whatsapp') wa
      FROM ai_chats WHERE ${W} GROUP BY session ORDER BY lid DESC LIMIT ${per + 1} OFFSET ${(page - 1) * per}`, args);
    const firsts = rows.length ? Object.fromEntries((await db.q(`SELECT id, q FROM ai_chats WHERE id IN (${rows.map(() => '?').join(',')})`, rows.map(r => r.fid))).map(r => [r.id, r.q])) : {};
    return res.render('admin/ai', Object.assign(base, { rows: rows.slice(0, per).map(r => Object.assign(r, { first: firsts[r.fid] || '' })), more: rows.length > per, page, q, wf }));
  }
  if (tab === 'messages') {
    const f = ['todo', 'bad', 'good', 'errors', 'clicked'].includes(req.query.f) ? req.query.f : 'all';
    const q = String(req.query.q || '').trim().slice(0, 100);
    const lang = /^[a-z]{2,3}$/.test(req.query.lang || '') ? req.query.lang : '';
    const page = Math.max(1, parseInt(req.query.p, 10) || 1), per = 40;
    const where = [], args = [];
    if (f === 'todo') where.push('unknown=1 AND taught=0 AND ok=1');
    if (f === 'bad') where.push('rating=-1');
    if (f === 'good') where.push('rating=1');
    if (f === 'errors') where.push('ok=0');
    if (f === 'clicked') where.push("clicked<>''");
    if (lang) { where.push('lang=?'); args.push(lang); }
    if (q) { where.push('(q LIKE ? OR a LIKE ?)'); args.push('%' + q + '%', '%' + q + '%'); }
    const W = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const rows = await db.q(`SELECT id,session,source,page,q,a,provider,model,lang,ok,unknown,taught,rating,actions,clicked,ms,error,ip_hash,created_at FROM ai_chats ${W} ORDER BY id DESC LIMIT ${per + 1} OFFSET ${(page - 1) * per}`, args);
    const langs = await db.q("SELECT lang, COUNT(*) n FROM ai_chats GROUP BY lang ORDER BY n DESC LIMIT 12");
    const LS = await db.one("SELECT COUNT(*) total, SUM(created_at >= CURDATE()) today, SUM(created_at > NOW() - INTERVAL 7 DAY) week, SUM(created_at > NOW() - INTERVAL 30 DAY) month, COUNT(DISTINCT NULLIF(ip_hash,'')) people, COUNT(DISTINCT session) chats, SUM(ok=1 AND unknown=0) ans, MIN(created_at) first FROM ai_chats WHERE source<>'admin'");
    const found = W ? (await db.one(`SELECT COUNT(*) n FROM ai_chats ${W}`, args)).n : null;
    return res.render('admin/ai', Object.assign(base, { rows: rows.slice(0, per), more: rows.length > per, page, f, q, lang, langs, LS: LS || {}, found }));
  }
  res.render('admin/ai', base);
}));
router.get('/ai/s/:session', ah(async (req, res, next) => {
  const rows = await db.q('SELECT * FROM ai_chats WHERE session=? ORDER BY id', [String(req.params.session).slice(0, 40)]);
  if (!rows.length) return next();
  const c = await ai.config();
  const events = await db.q('SELECT kind, place, created_at FROM ai_events WHERE session=? ORDER BY id', [String(req.params.session).slice(0, 40)]);
  res.render('admin/ai-session', { rows, events, session: req.params.session, LN: AI_LN, cost: { i: +c.cost_in || 0, o: +c.cost_out || 0 } });
}));
router.get('/ai/export.xlsx', ah(async (req, res) => {
  const R = +req.query.r === 3650 ? 3650 : aiRange(req.query); const T = (tr, en) => (res.locals.A.lang === 'tr' ? tr : en);
  const rows = await db.q(`SELECT * FROM ai_chats WHERE created_at > (NOW() - INTERVAL ${R} DAY) ORDER BY id DESC LIMIT 50000`);
  const st = r => !r.ok ? T('Hata', 'Error') : r.unknown && !r.taught ? T('Cevaplanamadı', 'Not answered') : r.taught ? T('Öğretildi', 'Taught') : T('Cevaplandı', 'Answered');
  const cols = [[T('Tarih', 'Date'), 17], [T('Sohbet', 'Conversation'), 14], [T('Cihaz', 'Device'), 10], [T('Sayfa', 'Page'), 22], [T('Dil', 'Language'), 10], [T('Soru', 'Question'), 50, true], [T('Cevap', 'Answer'), 70, true], [T('Durum', 'Status'), 14],
    [T('Puan', 'Rating'), 8], [T('Önerilen butonlar', 'Suggested buttons'), 16], [T('Tıklanan', 'Clicked'), 12], [T('Sağlayıcı', 'Provider'), 10], [T('Model', 'Model'), 18], ['ms', 8], [T('Token (giriş)', 'Tokens in'), 11], [T('Token (çıkış)', 'Tokens out'), 11], [T('Hata', 'Error'), 30, true]]
    .map(([header, width, wrap]) => ({ header, width, wrap }));
  const data = rows.map(r => [String(r.created_at).slice(0, 16), String(r.session).slice(0, 10), r.source === 'mobile' ? T('Mobil', 'Mobile') : r.source === 'admin' ? 'Test' : T('Masaüstü', 'Desktop'), r.page || '', AI_LN[r.lang] || r.lang, r.q, r.a, st(r), r.rating === 1 ? '👍' : r.rating === -1 ? '👎' : '', r.actions || '', r.clicked || '', r.provider === 'openai' ? 'ChatGPT' : 'Claude', r.model, r.ms, r.tokens_in, r.tokens_out, r.error || '']);
  const name = `aisa-yapay-zeka-${R}gun-${new Date().toISOString().slice(0, 10)}.xlsx`;
  res.set('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.set('Content-Disposition', `attachment; filename="${name}"`);
  const ev = await db.q(`SELECT e.*, (SELECT q FROM ai_chats c WHERE c.session=e.session ORDER BY c.id LIMIT 1) q FROM ai_events e WHERE e.kind='whatsapp' AND e.created_at > (NOW() - INTERVAL ${R} DAY) ORDER BY e.id DESC LIMIT 50000`);
  const PL = { answer: T('Cevabın altındaki buton', 'Button under an answer'), live: T('Canlı görüşme satırı', 'Live chat row'), tools: T('Araçlar kutusu', 'Tools box') };
  const waSheet = { name: 'WhatsApp', columns: [[T('Tarih', 'Date'), 17], [T('Sohbet', 'Conversation'), 14], [T('Nereden tıkladı', 'Clicked from'), 24], [T('Cihaz', 'Device'), 10], [T('Dil', 'Language'), 12], [T('Sayfa', 'Page'), 22], [T('İlk soru', 'First question'), 60, true]].map(([header, width, wrap]) => ({ header, width, wrap })),
    rows: ev.map(e => [String(e.created_at).slice(0, 16), String(e.session).slice(0, 10), PL[e.place] || e.place, e.source === 'mobile' ? T('Mobil', 'Mobile') : T('Masaüstü', 'Desktop'), AI_LN[e.lang] || e.lang, e.page, e.q || T('(soru sormadan)', '(before asking)')]) };
  res.send(xlsx.build([{ name: T('Mesajlar', 'Messages'), columns: cols, rows: data }, waSheet]));
}));
router.post('/ai/ping', sec.requireAdmin, ah(async (req, res) => res.json(await ai.ping(req.body.provider === 'openai' ? 'openai' : 'anthropic'))));
router.post('/ai/test', ah(async (req, res) => {
  try { const r = await ai.chat({ messages: req.body.messages, session: 'admin-' + req.session.user.id, ip: req.ip, source: 'admin', bypass: true }); res.json(Object.assign({ ok: true }, r)); }
  catch (e) { res.json({ ok: false, error: e.code === 'empty' ? 'empty' : e.message }); }
}));
router.get('/ai/knowledge.txt', sec.requireAdmin, ah(async (req, res) => { const k = await ai.knowledge(true); res.type('text/plain; charset=utf-8').send(ai.instructions(await ai.config(), '') + '\n\n----- KNOWLEDGE -----\n' + k.text); }));
router.get('/ai/chats/:id/teach', ah(async (req, res, next) => {
  const r = await db.one('SELECT id,q,a,unknown FROM ai_chats WHERE id=?', [+req.params.id]); if (!r) return next();
  res.redirect('/admin/c/ai_knowledge/new?' + new URLSearchParams({ q: r.q.slice(0, 300), a: r.unknown ? '' : r.a.slice(0, 3000), from: r.id }).toString());
}));
router.post('/ai/chats/:id/done', ah(async (req, res) => { await db.q('UPDATE ai_chats SET taught=1 WHERE id=?', [+req.params.id]); res.redirect(req.get('referer') || '/admin/ai'); }));
router.post('/ai/chats/:id/delete', ah(async (req, res) => { await db.q('DELETE FROM ai_chats WHERE id=?', [+req.params.id]); res.redirect(req.get('referer') || '/admin/ai'); }));
router.post('/ai/clear', sec.requireAdmin, ah(async (req, res) => { await db.q('DELETE FROM ai_chats'); if (req.body.events) await db.q('DELETE FROM ai_events'); res.redirect('/admin/ai?tab=messages&cleared=1'); }));

/* ---------------- Landing pages (ads) ---------------- */
router.get('/landing', ah(async (req, res) => {
  const items = await store.list('landings', { all: true });
  const st30 = Object.fromEntries((await db.q('SELECT slug, SUM(views) v, SUM(leads) l FROM landing_stats WHERE day > CURDATE() - INTERVAL 30 DAY GROUP BY slug')).map(r => [r.slug, { v: +r.v, l: +r.l }]));
  const st7 = Object.fromEntries((await db.q('SELECT slug, SUM(views) v, SUM(leads) l FROM landing_stats WHERE day > CURDATE() - INTERVAL 7 DAY GROUP BY slug')).map(r => [r.slug, { v: +r.v, l: +r.l }]));
  const total = Object.fromEntries((await db.q("SELECT JSON_UNQUOTE(JSON_EXTRACT(data,'$.landing')) s, COUNT(*) n, SUM(stage='enrolled') e FROM submissions WHERE type='application' AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.source'))='landing' GROUP BY s")).map(r => [r.s, { n: +r.n, e: +r.e }]));
  const daily = await db.q('SELECT day, SUM(views) v, SUM(leads) l FROM landing_stats WHERE day > CURDATE() - INTERVAL 30 DAY GROUP BY day ORDER BY day');
  const base = await crm.baseUrl(req);
  res.render('admin/landing', { items, st30, st7, total, daily, base });
}));
router.post('/landing/new', ah(async (req, res) => {
  const { LANDING_TR } = require('../seed/landings');
  let slug = 'invite-new', n = 2; while (await store.slugTaken('landings', slug, 0)) slug = 'invite-new-' + n++;
  const id = await store.saveItem('landings', null, Object.assign({}, LANDING_TR, { name: 'Yeni landing sayfası' }), { slug, status: 'draft', date: null }, req.session.user.id);
  res.redirect('/admin/c/landings/' + id);
}));

/* ---------------- CRM: applications ---------------- */
const crm = require('../lib/crm');
const xlsx = require('../lib/xlsx');
function crmWhere(qs) {
  const st = crm.STAGE_KEYS.includes(qs.st) ? qs.st : '';
  const lv = String(qs.lv || '').slice(0, 80);
  const q = String(qs.q || '').trim().slice(0, 100);
  const from = /^\d{4}-\d{2}-\d{2}$/.test(qs.from || '') ? qs.from : '';
  const to = /^\d{4}-\d{2}-\d{2}$/.test(qs.to || '') ? qs.to : '';
  const src = /^(site|landing|landing:[a-z0-9-]{1,100})$/.test(qs.src || '') ? qs.src : '';
  const where = ["type='application'"], args = [];
  if (src === 'site') where.push("COALESCE(JSON_UNQUOTE(JSON_EXTRACT(data,'$.source')),'') <> 'landing'");
  if (src === 'landing') where.push("JSON_UNQUOTE(JSON_EXTRACT(data,'$.source'))='landing'");
  if (src.startsWith('landing:')) { where.push("JSON_UNQUOTE(JSON_EXTRACT(data,'$.landing'))=?"); args.push(src.slice(8)); }
  if (st) { where.push('stage=?'); args.push(st); }
  if (lv) { where.push("JSON_UNQUOTE(JSON_EXTRACT(data,'$.level'))=?"); args.push(lv); }
  if (q) { where.push('(name LIKE ? OR email LIKE ? OR phone LIKE ? OR subject LIKE ? OR ref LIKE ?)'); for (let i = 0; i < 5; i++) args.push('%' + q + '%'); }
  if (from) { where.push('created_at >= ?'); args.push(from + ' 00:00:00'); }
  if (to) { where.push('created_at <= ?'); args.push(to + ' 23:59:59'); }
  return { f: { st, lv, q, from, to, src }, W: 'WHERE ' + where.join(' AND '), args };
}
const lastMails = async ids => {
  if (!ids.length) return {};
  const rows = await db.q(`SELECT sub_id, kind, ok, created_at FROM crm_log WHERE kind IN ('mail_applicant','mail_team') AND sub_id IN (${ids.map(() => '?').join(',')}) ORDER BY id`, ids);
  const m = {}; rows.forEach(r => { (m[r.sub_id] = m[r.sub_id] || {})[r.kind] = r; }); return m;
};
router.get('/crm', ah(async (req, res) => {
  const { f, W, args } = crmWhere(req.query);
  const page = Math.max(1, parseInt(req.query.p, 10) || 1), per = 30;
  const total = (await db.one(`SELECT COUNT(*) n FROM submissions ${W}`, args)).n;
  const rows = await db.q(`SELECT id,ref,name,email,phone,subject,status,stage,data,created_at FROM submissions ${W} ORDER BY id DESC LIMIT ${per} OFFSET ${(page - 1) * per}`, args);
  const pipe = Object.fromEntries((await db.q("SELECT stage, COUNT(*) n FROM submissions WHERE type='application' GROUP BY stage")).map(r => [r.stage, +r.n]));
  const kpi = await db.one(`SELECT COUNT(*) total, SUM(created_at >= DATE_FORMAT(NOW(),'%Y-%m-01')) month, SUM(created_at > NOW() - INTERVAL 7 DAY) week,
    SUM(status='new') unread, SUM(stage='enrolled') enrolled, SUM(stage='lost') lost FROM submissions WHERE type='application'`);
  const levelsUsed = (await db.q("SELECT DISTINCT JSON_UNQUOTE(JSON_EXTRACT(data,'$.level')) lv FROM submissions WHERE type='application' ORDER BY lv")).map(r => r.lv).filter(Boolean);
  const srcList = (await db.q("SELECT DISTINCT JSON_UNQUOTE(JSON_EXTRACT(data,'$.landing')) l FROM submissions WHERE type='application' AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.source'))='landing' ORDER BY l")).map(r => r.l).filter(Boolean);
  const daily = await db.q("SELECT DATE(created_at) d, COUNT(*) n FROM submissions WHERE type='application' AND created_at > NOW() - INTERVAL 30 DAY GROUP BY DATE(created_at)");
  const smtp = !!(await mailer.transport());
  const cfg = await crm.settings();
  res.render('admin/crm', { srcList, rows: rows.map(r => Object.assign(r, { d: store.parse(r.data, {}) })), mails: await lastMails(rows.map(r => r.id)), f, page, pages: Math.max(1, Math.ceil(total / per)), total, pipe, kpi: kpi || {}, levelsUsed, daily, smtp, cfg, STAGES: crm.STAGES });
}));
router.get('/crm/export.xlsx', ah(async (req, res) => {
  const { f, W, args } = crmWhere(req.query);
  const rows = await db.q(`SELECT * FROM submissions ${W} ORDER BY id DESC`, args);
  const mails = await lastMails(rows.map(r => r.id));
  const lang = res.locals.A.lang; const SL = Object.fromEntries(crm.STAGES.map(s => [s.k, s[lang] || s.en]));
  const T = (tr, en) => (lang === 'tr' ? tr : en);
  const columns = [[T('Başvuru no', 'Reference'), 16], [T('Tarih', 'Date'), 17], [T('Aşama', 'Stage'), 20], [T('Öğrenci', 'Student'), 22], [T('Doğum tarihi', 'Date of birth'), 13], [T('Yaş', 'Age'), 6], [T('Kademe', 'Level'), 18], [T('Sınıf', 'Grade'), 14], [T('Mevcut okul', 'Current school'), 24],
    [T('Veli', 'Parent'), 22], [T('Yakınlık', 'Relationship'), 12], [T('Telefon', 'Phone'), 16], [T('E-posta', 'E-mail'), 28], [T('Ziyaret tercihi', 'Visit preference'), 18], [T('Bizi nereden duydu', 'Heard about us'), 18], [T('Sorumlu', 'Coordinator'), 22], [T('Kaynak', 'Source'), 18], [T('Ziyaret günü', 'Visit date'), 13], [T('Ziyaret saati', 'Visit time'), 20], [T('Çocuğun yaşı', 'Child age'), 10], ['WhatsApp', 9], [T('Reklam kaynağı', 'Ad source'), 14], [T('Kampanya', 'Campaign'), 18], [T('Veliye mail', 'Parent e-mail'), 12], [T('Not', 'Note'), 40, true]]
    .map(([header, width, wrap]) => ({ header, width, wrap }));
  const data = rows.map(r => { const d = store.parse(r.data, {}); const m = mails[r.id] || {}; const age = crm.ageOn(d.dob);
    return [r.ref, String(r.created_at).slice(0, 16), SL[r.stage] || r.stage, d.student || '', crm.fmtDob(d.dob), age === '' ? '' : age, d.level || '', d.grade || '', d.school || '', d.parent || r.name, d.relation || '', d.phone || r.phone, d.email || r.email, d.visit || '', d.heard || '', d.coordinator || '', d.source === 'landing' ? 'Landing /' + d.landing + (d.request === 'price' ? ' · ' + T('Ücret bilgisi', 'Fee info') : '') : T('Web sitesi formu', 'Website form'), crm.fmtDob(d.visit_date || ''), d.visit_time || '', d.child_age || '', d.whatsapp || '', d.utm_source || '', d.utm_campaign || '', m.mail_applicant ? (m.mail_applicant.ok ? T('Gönderildi', 'Sent') : T('Hata', 'Failed')) : '', r.note || '']; });
  const sheets = [{ name: T('Başvurular', 'Applications'), columns, rows: data }];
  /* summary sheet */
  const by = (k) => { const m = {}; rows.forEach(r => { const d = store.parse(r.data, {}); const v = k === 'stage' ? (SL[r.stage] || r.stage) : (d[k] || '—'); m[v] = (m[v] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  const sum = [[T('Toplam başvuru', 'Total applications'), rows.length], ['', '']].concat([[T('— Aşamaya göre', '— By stage'), '']], by('stage'), [['', ''], [T('— Kademeye göre', '— By level'), '']], by('level'), [['', ''], [T('— Bizi nereden duydu', '— Heard about us'), '']], by('heard'));
  sheets.push({ name: T('Özet', 'Summary'), columns: [{ header: T('Başlık', 'Item'), width: 34 }, { header: T('Adet', 'Count'), width: 10 }], rows: sum });
  const name = `aisa-basvurular-${new Date().toISOString().slice(0, 10)}${f.st ? '-' + f.st : ''}.xlsx`;
  res.set('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.set('Content-Disposition', `attachment; filename="${name}"`);
  res.send(xlsx.build(sheets));
}));
/* ---------- Open Day registrations ---------- */
router.get('/openday', ah(async (req, res) => {
  const OD = require('../lib/openday');
  const { f, W, args } = OD.where(req.query);
  const page = Math.max(1, parseInt(req.query.p, 10) || 1), per = 50;
  const total = (await db.one(`SELECT COUNT(*) n FROM openday_regs ${W}`, args)).n;
  const rows = await db.q(`SELECT * FROM openday_regs ${W} ORDER BY id DESC LIMIT ? OFFSET ?`, args.concat([per, (page - 1) * per]));
  const dates = await db.q("SELECT event_date d, COUNT(*) n, SUM(status='attended') a FROM openday_regs GROUP BY event_date ORDER BY event_date DESC");
  const cfg = await OD.config(); const cur = (cfg.event || {}).date || '';
  const evd = f.d || cur;
  const byStatus = Object.fromEntries((await db.q('SELECT status, COUNT(*) n FROM openday_regs WHERE event_date=? GROUP BY status', [evd])).map(r => [r.status, +r.n]));
  const byLevel = await db.q("SELECT level, COUNT(*) n FROM openday_regs WHERE event_date=? AND status<>'cancelled' GROUP BY level ORDER BY n DESC", [evd]);
  const daily = await db.q('SELECT DATE(created_at) d, COUNT(*) n FROM openday_regs WHERE event_date=? GROUP BY DATE(created_at) ORDER BY d', [evd]);
  res.render('admin/openday', { rows, f, total, page, pages: Math.ceil(total / per), dates, cur, evd, byStatus, byLevel, daily, when: OD.when(cfg), open: OD.isOpen(cfg), STATUS: OD.STATUS });
}));
router.get('/openday/export.xlsx', ah(async (req, res) => {
  const OD = require('../lib/openday');
  const { f, W, args } = OD.where(req.query);
  const rows = await db.q(`SELECT * FROM openday_regs ${W} ORDER BY event_date DESC, id`, args);
  const lang = res.locals.A.lang; const T = (tr, en) => (lang === 'tr' ? tr : en);
  const SL = Object.fromEntries(OD.STATUS.map(s => [s.k, s[lang] || s.en]));
  const columns = [[T('Kayıt no', 'Reference'), 16], [T('Open Day tarihi', 'Open Day date'), 14], [T('Kayıt zamanı', 'Registered'), 17], [T('Durum', 'Status'), 18], [T('Veli ad soyad', 'Parent'), 24], [T('Telefon', 'Phone'), 17], [T('WhatsApp', 'WhatsApp'), 17], [T('E-posta', 'E-mail'), 28],
    [T('Çocuk ad soyad', 'Child'), 24], [T('Yaş', 'Age'), 6], [T('Sınıf', 'Grade'), 20], [T('Kademe', 'Level'), 16], [T('Not', 'Note'), 30, true], [T('Kaynak', 'Source'), 18]].map(([header, width, wrap]) => ({ header, width, wrap }));
  const data = rows.map(r => { const m = store.parse(r.meta, {}); return [r.ref, r.event_date, String(r.created_at).slice(0, 16), SL[r.status] || r.status, r.parent_name, r.phone, r.whatsapp, r.email, r.child_name, r.child_age == null ? '' : r.child_age, r.grade, r.level, r.note || '', m.utm_source || (m.referrer ? m.referrer.replace(/^https?:\/\//, '').split('/')[0] : '')]; });
  const cnt = k => { const m = {}; rows.forEach(r => { const v = k === 'status' ? (SL[r.status] || r.status) : (r[k] || '—'); m[v] = (m[v] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  const sum = [[T('Toplam kayıt', 'Total registrations'), rows.length], ['', ''], [T('— Duruma göre', '— By status'), '']].concat(cnt('status'), [['', ''], [T('— Kademeye göre', '— By level'), '']], cnt('level'), [['', ''], [T('— Sınıfa göre', '— By grade'), '']], cnt('grade'));
  const sheets = [{ name: 'Open Day', columns, rows: data }, { name: T('Özet', 'Summary'), columns: [{ header: T('Başlık', 'Item'), width: 34 }, { header: T('Adet', 'Count'), width: 10 }], rows: sum }];
  res.set('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.set('Content-Disposition', `attachment; filename="aisa-open-day-${f.d || new Date().toISOString().slice(0, 10)}.xlsx"`);
  res.send(xlsx.build(sheets));
}));
router.get('/openday/:id', ah(async (req, res, next) => {
  if (!/^\d+$/.test(req.params.id)) return next();
  const OD = require('../lib/openday');
  const r = await db.one('SELECT * FROM openday_regs WHERE id=?', [+req.params.id]); if (!r) return next();
  res.render('admin/openday-item', { r, m: store.parse(r.meta, {}), STATUS: OD.STATUS });
}));
router.post('/openday/:id/save', ah(async (req, res) => {
  const OD = require('../lib/openday'); const st = OD.STATUS_KEYS.includes(req.body.status) ? req.body.status : 'new';
  await db.q('UPDATE openday_regs SET status=?, note=? WHERE id=?', [st, String(req.body.note || '').trim().slice(0, 2000), +req.params.id]);
  res.redirect('/admin/openday/' + +req.params.id + '?saved=1');
}));
router.post('/openday/:id/remove', ah(async (req, res) => {
  if (!res.locals.A.isAdmin) return denied(req, res);
  await db.q('DELETE FROM openday_regs WHERE id=?', [+req.params.id]);
  res.redirect('/admin/inbox?type=openday&deleted=1');
}));
router.post('/openday/:id/status', ah(async (req, res) => {
  const OD = require('../lib/openday'); const st = OD.STATUS_KEYS.includes(req.body.status) ? req.body.status : null;
  if (st) await db.q('UPDATE openday_regs SET status=? WHERE id=?', [st, +req.params.id]);
  res.json({ ok: !!st });
}));
router.post('/openday/:id/note', ah(async (req, res) => {
  await db.q('UPDATE openday_regs SET note=? WHERE id=?', [String(req.body.note || '').trim().slice(0, 2000), +req.params.id]);
  res.json({ ok: true });
}));
router.post('/openday/:id/delete', ah(async (req, res) => {
  if (!res.locals.A.isAdmin) return res.status(403).json({ ok: false });
  await db.q('DELETE FROM openday_regs WHERE id=?', [+req.params.id]);
  res.json({ ok: true });
}));
router.get('/crm/mails', ah(async (req, res) => {
  res.render('admin/crm-mails', { smtp: !!(await mailer.transport()), cfg: await crm.settings(), hasApp: !!(await db.one("SELECT id FROM submissions WHERE type='application' LIMIT 1")) });
}));
router.get('/crm/mails/:kind.html', ah(async (req, res) => {
  const m = await crm.preview(req.params.kind === 'team' ? 'team' : 'applicant', await crm.baseUrl(req));
  res.type('html').send(m.html);
}));
router.post('/crm/mails/test', ah(async (req, res) => {
  const to = crm.emails([req.body.to || req.session.user.email])[0];
  if (!to) return res.json({ ok: false, error: 'email' });
  try { await crm.sendTest(req.body.kind === 'team' ? 'team' : 'applicant', to, await crm.baseUrl(req)); res.json({ ok: true, to }); } catch (e) { res.json({ ok: false, error: e.message }); }
}));
router.get('/crm/:id', ah(async (req, res, next) => {
  const r = await db.one("SELECT * FROM submissions WHERE id=? AND type='application'", [+req.params.id]); if (!r) return next();
  if (r.status === 'new') { await db.q("UPDATE submissions SET status='in_progress' WHERE id=?", [r.id]); r.status = 'in_progress'; }
  const logs = await db.q('SELECT * FROM crm_log WHERE sub_id=? ORDER BY id DESC', [r.id]);
  const nav = { prev: await db.one("SELECT id FROM submissions WHERE type='application' AND id>? ORDER BY id ASC LIMIT 1", [r.id]), next: await db.one("SELECT id FROM submissions WHERE type='application' AND id<? ORDER BY id DESC LIMIT 1", [r.id]) };
  res.render('admin/crm-item', { r, d: store.parse(r.data, {}), logs, nav, STAGES: crm.STAGES, age: crm.ageOn(store.parse(r.data, {}).dob), smtp: !!(await mailer.transport()) });
}));
router.post('/crm/:id/stage', ah(async (req, res) => {
  const id = +req.params.id; const st = crm.STAGE_KEYS.includes(req.body.stage) ? req.body.stage : null;
  const r = await db.one("SELECT stage FROM submissions WHERE id=? AND type='application'", [id]);
  if (r && st && st !== r.stage) {
    await db.q('UPDATE submissions SET stage=?, status=? WHERE id=?', [st, ['enrolled', 'lost'].includes(st) ? 'done' : 'in_progress', id]);
    await crm.log(id, 'stage', r.stage + '→' + st, true, req.session.user.name);
  }
  if (req.is('application/json')) return res.json({ ok: true });
  res.redirect('/admin/crm/' + id);
}));
router.post('/crm/:id/note', ah(async (req, res) => {
  const id = +req.params.id; const text = String(req.body.text || '').trim().slice(0, 5000);
  const kind = ['note', 'call', 'meeting'].includes(req.body.kind) ? req.body.kind : 'note';
  if (text) await crm.log(id, kind, text, true, req.session.user.name);
  res.redirect('/admin/crm/' + id + '#log');
}));
router.post('/crm/:id/mail', ah(async (req, res) => {
  const id = +req.params.id;
  const r = await crm.send(req.body.kind === 'team' ? 'team' : 'applicant', id, { base: await crm.baseUrl(req), user: req.session.user.name });
  res.redirect('/admin/crm/' + id + '?mail=' + (r.ok ? 'ok' : encodeURIComponent(r.error || 'error')) + '#mails');
}));
router.post('/crm/:id/delete', ah(async (req, res) => {
  const id = +req.params.id;
  await db.q("DELETE FROM submissions WHERE id=? AND type='application'", [id]);
  await db.q('DELETE FROM crm_log WHERE sub_id=?', [id]);
  res.redirect('/admin/crm?deleted=1');
}));

/* ---------------- settings ---------------- */
function setDef(req, res, next) {
  const def = schema.settings[req.params.group]; if (!def) return next('route');
  if (def.adminOnly && !res.locals.A.isAdmin) return res.status(403).send(res.locals.A.t('forbidden'));
  req.def = def; next();
}
router.get('/settings/:group', setDef, ah(async (req, res) => {
  const data = Object.assign({}, await store.getSetting(req.params.group));
  req.def.fields.filter(f => f.t === 'password').forEach(f => { data[f.k] = ''; });
  res.render('admin/editor', { kind: 'setting', key: req.params.group, def: req.def, data, meta: {}, ctx: await editorCtx(), title: res.locals.A.L(req.def.label), previewUrl: '/', backUrl: '' });
}));
router.post('/settings/:group', setDef, ah(async (req, res) => {
  const LV = await levels();
  const old = await store.getSetting(req.params.group);
  const data = cleanObj(req.def.fields, (req.body || {}).data, old, { isAdmin: res.locals.A.isAdmin, levelKeys: LV.map(l => l.key) });
  await store.saveSetting(req.params.group, data);
  res.json({ ok: true });
}));
router.post('/email/test', sec.requireAdmin, ah(async (req, res) => {
  try { const to = await mailer.test(req.session.user.email); res.json({ ok: true, to }); } catch (e) { res.json({ ok: false, error: e.message }); }
}));

/* ---------------- media ---------------- */
router.get('/media', ah(async (req, res) => res.render('admin/media', {})));
router.get('/media.json', ah(async (req, res) => {
  const q = String(req.query.q || '').trim(); const kind = req.query.kind;
  const page = Math.max(1, +req.query.page || 1), per = 48;
  const where = []; const params = [];
  if (q) { where.push('(original LIKE ? OR alt LIKE ?)'); params.push('%' + q + '%', '%' + q + '%'); }
  if (kind === 'image') where.push("mime LIKE 'image/%'");
  const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const total = (await db.one(`SELECT COUNT(*) n FROM media ${w}`, params)).n;
  const rows = await db.q(`SELECT * FROM media ${w} ORDER BY id DESC LIMIT ? OFFSET ?`, params.concat([per, (page - 1) * per]));
  res.json({ ok: true, total, page, pages: Math.max(1, Math.ceil(total / per)), items: rows.map(r => ({ id: r.id, url: '/uploads/' + r.file, name: r.original, mime: r.mime, size: r.size, alt: r.alt, date: r.created_at })) });
}));
router.post('/media/upload', (req, res, next) => {
  mediaUpload.array('files', 30)(req, res, err => { if (err) return res.status(400).json({ ok: false, error: err.code === 'LIMIT_FILE_SIZE' ? 'size' : 'upload' }); next(); });
}, ah(async (req, res) => {
  const out = [];
  for (const f of req.files || []) {
    const file = rel(f.path, PUBLIC_DIR);
    const r = await db.q('INSERT INTO media (file, original, mime, size, uploaded_by) VALUES (?,?,?,?,?)', [file, path.basename(f.originalname).slice(0, 250), f.mimetype, f.size, req.session.user.id]);
    out.push({ id: r.insertId, url: '/uploads/' + file, name: f.originalname, mime: f.mimetype, size: f.size, alt: '' });
  }
  res.json({ ok: true, items: out, rejected: Math.max(0, (+req.get('x-file-count') || 0) - out.length) });
}));
router.post('/media/:id', ah(async (req, res) => {
  await db.q('UPDATE media SET alt=? WHERE id=?', [String(req.body.alt || '').slice(0, 250), +req.params.id]);
  res.json({ ok: true });
}));
router.post('/media/:id/delete', ah(async (req, res) => {
  const m = await db.one('SELECT * FROM media WHERE id=?', [+req.params.id]);
  if (m) {
    const abs = path.join(PUBLIC_DIR, m.file);
    if (abs.startsWith(PUBLIC_DIR)) fs.unlink(abs, () => {});
    await db.q('DELETE FROM media WHERE id=?', [m.id]);
  }
  res.json({ ok: true });
}));

/* ---------------- inbox ---------------- */
/* "All requests": every form on the site in one list — applications (website / landing visit / fee info), Open Day, contact, job, newsletter */
const REQ_KINDS = ['application', 'landing', 'price', 'openday', 'contact', 'job', 'newsletter'];
const OD_STATUS_MAP = { new: ['new'], in_progress: ['confirmed'], done: ['attended', 'noshow'], archived: ['cancelled'] };
const SRC = "JSON_UNQUOTE(JSON_EXTRACT(data,'$.source'))", REQ = "JSON_UNQUOTE(JSON_EXTRACT(data,'$.request'))";
function reqKinds(req) {
  const types = allowedTypes(req);
  const k = REQ_KINDS.filter(x => (x === 'landing' || x === 'price') ? types.includes('application') : x === 'openday' ? req.can('openday') : types.includes(x));
  return { types, kinds: k };
}
async function requestRows(req, { kind = '', status = '', q = '', limit = 30, offset = 0 } = {}) {
  const { types, kinds } = reqKinds(req);
  const parts = [], params = [];
  const like = '%' + q + '%';
  const subKinds = kind ? (['application', 'landing', 'price', 'contact', 'job', 'newsletter'].includes(kind) ? [kind] : []) : kinds.filter(k => k !== 'openday');
  if (subKinds.length && types.length) {
    const W = [], P = [];
    const ors = [];
    subKinds.forEach(k => {
      if (k === 'application') ors.push(`(type='application' AND COALESCE(${SRC},'')<>'landing')`);
      else if (k === 'landing') ors.push(`(type='application' AND ${SRC}='landing' AND COALESCE(${REQ},'')<>'price')`);
      else if (k === 'price') ors.push(`(type='application' AND ${SRC}='landing' AND ${REQ}='price')`);
      else { ors.push('type=?'); P.push(k); }
    });
    W.push('(' + ors.join(' OR ') + ')');
    if (status) { W.push('status=?'); P.push(status); } else W.push("status<>'archived'");
    if (q) { W.push('(name LIKE ? OR email LIKE ? OR phone LIKE ? OR subject LIKE ? OR ref LIKE ?)'); P.push(like, like, like, like, like); }
    parts.push(`SELECT id, type, ref, name, email, phone, subject, status, created_at, file, data, 'sub' src FROM submissions WHERE ${W.join(' AND ')}`); params.push(...P);
  }
  if ((!kind || kind === 'openday') && kinds.includes('openday')) {
    const W = [], P = [];
    if (status) { const m = OD_STATUS_MAP[status] || []; W.push(`status IN (${m.map(() => '?').join(',') || "''"})`); P.push(...m); } else W.push("status<>'cancelled'");
    if (q) { W.push('(parent_name LIKE ? OR child_name LIKE ? OR email LIKE ? OR phone LIKE ? OR ref LIKE ?)'); P.push(like, like, like, like, like); }
    parts.push(`SELECT id, 'openday' type, ref, parent_name name, email, phone, CONCAT('Open Day · ', event_date, ' · ', child_name, IF(grade<>'', CONCAT(' (', grade, ')'), '')) subject, status, created_at, NULL file, NULL data, 'od' src FROM openday_regs WHERE ${W.join(' AND ')}`); params.push(...P);
  }
  if (!parts.length) return { rows: [], total: 0 };
  const u = parts.map(x => `(${x})`).join(' UNION ALL ');
  const total = (await db.one(`SELECT COUNT(*) n FROM (${u}) x`, params)).n;
  const rows = await db.q(`SELECT * FROM (${u}) x ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`, params.concat([limit, offset]));
  rows.forEach(r => {
    const d = r.data ? store.parse(r.data, {}) : {};
    r.kind = r.src === 'od' ? 'openday' : r.type !== 'application' ? r.type : d.source === 'landing' ? (d.request === 'price' ? 'price' : 'landing') : 'application';
    r.href = r.src === 'od' ? '/admin/openday/' + r.id : r.type === 'application' ? '/admin/crm/' + r.id : '/admin/inbox/' + r.id;
    r.extra = r.kind === 'landing' ? [d.visit_date ? d.visit_date.split('-').reverse().join('.') : '', d.visit_time, d.child_age ? d.child_age + ' yaş' : '', '/' + (d.landing || '')].filter(Boolean).join(' · ')
      : r.kind === 'price' ? [d.child_age ? d.child_age + ' yaş' : '', '/' + (d.landing || '')].filter(Boolean).join(' · ')
      : r.kind === 'application' ? [d.student, d.grade || d.level].filter(Boolean).join(' · ')
      : r.kind === 'openday' ? String(r.subject || '').replace(/^Open Day · /, '').replace(/^(\d{4})-(\d{2})-(\d{2})/, '$3.$2.$1') : '';
    r.stage = d.stage || '';
    r.utm = d.utm_source || '';
  });
  return { rows, total };
}
async function requestStats(req) {
  const { types, kinds } = reqKinds(req);
  const out = {}; kinds.forEach(k => { out[k] = { total: 0, n: 0, week: 0 }; });
  if (types.length) {
    const r = await db.q(`SELECT type, ${SRC} s, ${REQ} rq, COUNT(*) total, SUM(status='new') n, SUM(created_at > NOW() - INTERVAL 7 DAY) week FROM submissions WHERE type IN (${types.map(() => '?').join(',')}) GROUP BY type, s, rq`, types);
    r.forEach(x => { const k = x.type !== 'application' ? x.type : x.s === 'landing' ? (x.rq === 'price' ? 'price' : 'landing') : 'application'; if (!out[k]) return; out[k].total += +x.total; out[k].n += +x.n || 0; out[k].week += +x.week || 0; });
  }
  if (kinds.includes('openday')) {
    try { const o = await db.one("SELECT COUNT(*) total, SUM(status='new') n, SUM(created_at > NOW() - INTERVAL 7 DAY) week FROM openday_regs"); out.openday = { total: +o.total, n: +o.n || 0, week: +o.week || 0 }; } catch (e) { /* table missing */ }
  }
  return out;
}
/* ---------- Digital marketing reports ---------- */
router.get('/marketing', ah(async (req, res) => {
  const days = [7, 30, 90, 365].includes(+req.query.d) ? +req.query.d : 30;
  const tab = ['o', 'c', 's', 'e'].includes(req.query.tab) ? req.query.tab : 'o';
  const RP = require('../lib/mk-report');
  const r = await RP.build(days, { force: !!req.query.refresh && res.locals.A.isAdmin });
  res.render('admin/marketing', { r, days, tab, CH: RP.CH, pct: RP.pct });
}));
router.post('/marketing/test', sec.requireAdmin, ah(async (req, res) => {
  const MKT = require('../lib/marketing'); const out = [];
  const M = await MKT.settings(); const R = MKT.rangeOf(7);
  if (!M.googleSa) out.push({ k: 'Google', ok: false, m: 'Servis hesabı anahtarı girilmemiş.' });
  else {
    try { await MKT.googleToken(M.googleSa); out.push({ k: 'Google giriş', ok: true, m: MKT.saEmail(M.googleSa) }); } catch (e) { out.push({ k: 'Google giriş', ok: false, m: e.message }); }
  }
  const ext = await MKT.external(7, true);
  out.push({ k: 'Google Analytics 4', ok: !!ext.ga4, m: ext.ga4 ? 'Bağlı — son 7 gün ' + ext.ga4.totals.cur[1] + ' oturum' : (ext.errors.ga4 || (M.data.ga4_property ? '—' : 'GA4 mülk kimliği girilmemiş.')) });
  out.push({ k: 'Search Console', ok: !!ext.gsc, m: ext.gsc ? 'Bağlı — son 7 gün ' + Math.round(ext.gsc.cur.clicks) + ' tıklama' : (ext.errors.gsc || (M.data.gsc_site ? '—' : 'Search Console mülkü girilmemiş.')) });
  out.push({ k: 'Meta reklam hesabı', ok: !!ext.meta, m: ext.meta ? 'Bağlı — ' + ext.meta.length + ' kampanya' : (ext.errors.meta || 'Bağlı değil (isteğe bağlı).') });
  await require('../lib/db').q("DELETE FROM mk_cache WHERE k LIKE 'ext:%'");
  res.json({ ok: true, out, R });
}));

router.get('/inbox', ah(async (req, res) => {
  const { kinds } = reqKinds(req);
  if (!kinds.length) return denied(req, res);
  const kind = kinds.includes(req.query.type) ? req.query.type : '';
  const status = SUB_STATUS.includes(req.query.status) ? req.query.status : '';
  const q = String(req.query.q || '').trim().slice(0, 80);
  const page = Math.max(1, +req.query.page || 1), per = 30;
  const { rows, total } = await requestRows(req, { kind, status, q, limit: per, offset: (page - 1) * per });
  const stats = await requestStats(req);
  /* the careers form is not on the site: show "job application" only if there are old ones */
  const shown = kinds.filter(k => k !== 'job' || (stats.job && stats.job.total));
  res.render('admin/inbox', { rows, type: kind, status, q, page, pages: Math.max(1, Math.ceil(total / per)), total, KINDS: shown, SUB_STATUS, stats, smtp: !!(await mailer.transport()), copyTo: (await store.getSetting('email')).notify_all || '' });
}));
router.get('/inbox/export.csv', ah(async (req, res) => {
  const types = allowedTypes(req).filter(t => t !== 'application' || req.can('crm_export'));
  if (req.query.type && !types.includes(req.query.type)) return denied(req, res);
  const type = types.includes(req.query.type) ? req.query.type : '';
  if (!types.length) return denied(req, res);
  const rows = await db.q(`SELECT * FROM submissions WHERE ${type ? 'type=?' : `type IN (${types.map(() => '?').join(',')})`} ORDER BY id DESC`, type ? [type] : types);
  const keys = new Set();
  rows.forEach(r => Object.keys(store.parse(r.data, {})).forEach(k => keys.add(k)));
  const cols = ['ref', 'type', 'status', 'created_at', 'name', 'email', 'phone', 'subject'].concat([...keys].filter(k => !['name', 'email', 'phone'].includes(k))).concat(['note']);
  const cell = v => { let s = v == null ? '' : String(v); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const lines = [cols.join(';')].concat(rows.map(r => { const d = store.parse(r.data, {}); return cols.map(c => cell(c in r && !keys.has(c) ? r[c] : (d[c] != null ? d[c] : r[c]))).join(';'); }));
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', `attachment; filename="aisa-${type || 'submissions'}-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send('﻿' + lines.join('\r\n'));
}));
router.use('/inbox/:id', ah(async (req, res, next) => {
  if (!/^\d+$/.test(req.params.id)) return next();
  const r = await db.one('SELECT type FROM submissions WHERE id=?', [+req.params.id]);
  if (r && !req.can(perms.TYPE_PERM[r.type] || 'admin')) return denied(req, res);
  next();
}));
router.get('/inbox/:id', ah(async (req, res, next) => {
  const r = await db.one('SELECT * FROM submissions WHERE id=?', [+req.params.id]); if (!r) return next();
  if (r.type === 'application') return res.redirect('/admin/crm/' + r.id);
  if (r.status === 'new') { await db.q("UPDATE submissions SET status='in_progress' WHERE id=?", [r.id]); r.status = 'in_progress'; }
  res.render('admin/submission', { r, d: store.parse(r.data, {}), SUB_STATUS });
}));
router.post('/inbox/:id', ah(async (req, res) => {
  const st = SUB_STATUS.includes(req.body.status) ? req.body.status : 'in_progress';
  await db.q('UPDATE submissions SET status=?, note=? WHERE id=?', [st, String(req.body.note || '').slice(0, 5000), +req.params.id]);
  res.redirect('/admin/inbox/' + +req.params.id + '?saved=1');
}));
router.post('/inbox/:id/delete', ah(async (req, res) => {
  const r = await db.one('SELECT file FROM submissions WHERE id=?', [+req.params.id]);
  if (r && r.file) { const abs = path.join(PRIVATE_DIR, r.file); if (abs.startsWith(PRIVATE_DIR)) fs.unlink(abs, () => {}); }
  await db.q('DELETE FROM submissions WHERE id=?', [+req.params.id]);
  res.redirect('/admin/inbox?deleted=1');
}));
router.get('/inbox/:id/file', ah(async (req, res, next) => {
  const r = await db.one('SELECT file, file_name FROM submissions WHERE id=?', [+req.params.id]);
  if (!r || !r.file) return next();
  const abs = path.join(PRIVATE_DIR, r.file);
  if (!abs.startsWith(PRIVATE_DIR) || !fs.existsSync(abs)) return next();
  res.download(abs, r.file_name || path.basename(abs));
}));

/* ---------------- users & profile ---------------- */
router.get('/profile', (req, res) => res.render('admin/profile', { msg: req.query.saved ? res.locals.A.t('profile_saved') : '', error: '' }));
router.post('/profile', ah(async (req, res) => {
  const t = res.locals.A.t; const u = await db.one('SELECT * FROM users WHERE id=?', [req.session.user.id]);
  const name = String(req.body.name || '').trim() || u.name; const lang = req.body.lang === 'en' ? 'en' : 'tr';
  if (req.body.new_password) {
    if (!(await bcrypt.compare(String(req.body.current_password || ''), u.password_hash))) return res.render('admin/profile', { msg: '', error: t('wrong_password') });
    if (String(req.body.new_password).length < 8) return res.render('admin/profile', { msg: '', error: t('password_short') });
    await db.q('UPDATE users SET password_hash=? WHERE id=?', [await bcrypt.hash(String(req.body.new_password), 11), u.id]);
  }
  await db.q('UPDATE users SET name=?, lang=? WHERE id=?', [name, lang, u.id]);
  Object.assign(req.session.user, { name, lang });
  res.redirect('/admin/profile?saved=1');
}));
router.get('/users', sec.requireAdmin, ah(async (req, res) => {
  res.render('admin/users', { users: (await db.q('SELECT id,name,email,role,perms,lang,active,last_login FROM users ORDER BY id')).map(u => Object.assign(u, { plist: perms.list(u) })), CAT: perms.catalog() });
}));
const userView = (u, error) => ({ u, error, CAT: perms.catalog(), PRESETS: perms.PRESETS(), sel: perms.list(Object.assign({}, u, { role: 'editor' })) });
router.get('/users/:id', sec.requireAdmin, ah(async (req, res) => {
  const u = req.params.id === 'new' ? { id: 0, name: '', email: '', role: 'editor', perms: '[]', lang: 'tr', active: 1 } : await db.one('SELECT id,name,email,role,perms,lang,active FROM users WHERE id=?', [+req.params.id]);
  if (!u) return res.redirect('/admin/users');
  res.render('admin/user', userView(u, ''));
}));
router.post('/users/:id', sec.requireAdmin, ah(async (req, res) => {
  const t = res.locals.A.t; const isNew = req.params.id === 'new'; const id = isNew ? 0 : +req.params.id;
  const u = { id, name: String(req.body.name || '').trim(), email: String(req.body.email || '').trim().toLowerCase(), role: req.body.role === 'admin' ? 'admin' : 'editor', lang: req.body.lang === 'en' ? 'en' : 'tr', active: req.body.active ? 1 : 0 };
  if (id === req.session.user.id) { u.active = 1; u.role = 'admin'; }
  u.perms = u.role === 'admin' ? null : JSON.stringify(perms.fromForm(req.body.perms));
  const pw = String(req.body.password || '');
  if (!u.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u.email)) return res.render('admin/user', userView(u, t('required')));
  if ((isNew || pw) && pw.length < 8) return res.render('admin/user', userView(u, t('password_short')));
  const dup = await db.one('SELECT id FROM users WHERE email=? AND id<>?', [u.email, id]);
  if (dup) return res.render('admin/user', userView(u, t('email_taken')));
  if (isNew) await db.q('INSERT INTO users (name,email,password_hash,role,perms,lang,active) VALUES (?,?,?,?,?,?,?)', [u.name, u.email, await bcrypt.hash(pw, 11), u.role, u.perms, u.lang, u.active]);
  else {
    await db.q('UPDATE users SET name=?, email=?, role=?, perms=?, lang=?, active=? WHERE id=?', [u.name, u.email, u.role, u.perms, u.lang, u.active, id]);
    if (pw) await db.q('UPDATE users SET password_hash=? WHERE id=?', [await bcrypt.hash(pw, 11), id]);
    if (!u.active) await db.q('DELETE FROM sessions WHERE data LIKE ?', ['%"id":' + id + ',%']);
  }
  res.redirect('/admin/users?saved=1');
}));
router.post('/users/:id/delete', sec.requireAdmin, ah(async (req, res) => {
  if (+req.params.id === req.session.user.id) return res.status(400).send(res.locals.A.t('cannot_delete_self'));
  await db.q('DELETE FROM users WHERE id=?', [+req.params.id]);
  res.redirect('/admin/users');
}));

module.exports = router;
