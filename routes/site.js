'use strict';
const express = require('express');
const store = require('../lib/store');
const U = require('../lib/util');
const { locals } = require('../lib/view-helpers');
const B = require('../lib/page-data');
const BL = require('../lib/blog');

const router = express.Router();
const ah = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/* legacy static file names → clean URLs */
router.get(/^\/([a-z-]+)\.html$/, (req, res) => res.redirect(301, req.params[0] === 'index' ? '/' : '/' + req.params[0]));

router.use(locals);

router.get('/', ah(async (req, res) => {
  const P = await store.getPage('home');
  res.render('pages/home', { P, pd: await B.home(P, res.locals), title: (P.seo || {}).title });
}));

router.get('/our-school', ah(async (req, res) => {
  const P = await store.getPage('our-school');
  res.render('pages/our-school', { P, css: 'our-school', js: 'our-school', title: (P.seo || {}).title || 'Our School', description: (P.seo || {}).description, pd: B.ourSchool(P, res.locals) });
}));

router.get('/academics', ah(async (req, res) => {
  const P = await store.getPage('academics');
  res.render('pages/academics', { P, css: 'academics', js: 'academics', title: (P.seo || {}).title || 'Academics', description: (P.seo || {}).description, pd: B.academics(P, res.locals) });
}));

router.get('/news', ah(async (req, res) => {
  const P = await store.getPage('news');
  res.render('pages/news', { P, css: 'news', js: 'news', title: (P.seo || {}).title || 'News', description: (P.seo || {}).description, pd: await B.news(P, res.locals) });
}));

router.get('/news/:slug', ah(async (req, res, next) => {
  const n = await store.getBySlug('news', req.params.slug);
  if (!n) return next();
  const P = await store.getPage('news');
  const all = await store.list('news', { order: 'date_desc' });
  res.render('pages/news-detail', Object.assign({ P, css: 'news', js: 'news-detail', title: n.title, description: n.seo_description || n.excerpt, ogImage: n.image }, await B.newsDetail(n, all, P, res.locals)));
}));

router.get('/events', ah(async (req, res) => {
  const P = await store.getPage('events');
  res.render('pages/events', { P, css: 'events', js: 'events', title: (P.seo || {}).title || 'Events', description: (P.seo || {}).description, pd: await B.events(P, res.locals) });
}));

router.get('/events.ics', ah(async (req, res) => {
  res.set('Content-Type', 'text/calendar; charset=utf-8');
  res.set('Content-Disposition', 'inline; filename="aisa-events.ics"');
  res.send(await B.ics(res.locals));
}));

router.get('/admissions', ah(async (req, res) => {
  const P = await store.getPage('admissions');
  res.render('pages/admissions', { P, css: 'admissions', js: 'admissions', title: (P.seo || {}).title || 'Admissions', description: (P.seo || {}).description, pd: B.admissions(P, res.locals) });
}));

/* the Parents page was removed */
router.get('/parents', (req, res) => res.redirect(302, '/'));
router.get('/gallery', ah(async (req, res) => {
  const P = await store.getPage('gallery');
  res.render('pages/gallery', { P, css: 'gallery', js: 'gallery', title: (P.seo || {}).title || 'Gallery', description: (P.seo || {}).description, pd: await B.gallery(P, res.locals) });
}));

/* Open Day: registration page + calendar file with reminders */
router.get('/open-day', ah(async (req, res) => {
  const OD = require('../lib/openday');
  const P = await OD.config(); const w = OD.when(P); const base = await require('../lib/crm').baseUrl(req);
  res.render('pages/open-day', { P, w, css: 'open-day', js: 'open-day', title: (P.seo || {}).title || 'Open Day', description: (P.seo || {}).description,
    pd: { open: OD.isOpen(P), grades: OD.GRADES, gcal: OD.gcal(P, base), map: await OD.mapUrl(P), thanks: P.thanks, when: { date: w.date, date_short: w.date_short, time: w.time }, privacyUrl: res.locals.legalUrl } });
}));
router.get('/open-day.ics', ah(async (req, res) => {
  const OD = require('../lib/openday');
  const cal = OD.ics(await OD.config(), await require('../lib/crm').baseUrl(req));
  if (!cal) return res.status(404).send('Not found');
  res.set('Content-Type', 'text/calendar; charset=utf-8');
  res.set('Content-Disposition', 'attachment; filename="aisa-open-day.ics"');
  res.send(cal);
}));

router.get('/contact', ah(async (req, res) => {
  const P = await store.getPage('contact');
  res.render('pages/contact', { P, mapSrc: U.mapEmbed((P.map || {}).embed) || U.mapEmbed((res.locals.S.contact || {}).map_embed), css: 'contact', js: 'contact', title: (P.seo || {}).title || 'Contact', description: (P.seo || {}).description, pd: B.contact(P, res.locals) });
}));

router.get('/student-life', ah(async (req, res) => {
  const P = await store.getPage('student-life');
  res.render('pages/student-life', { P, css: 'student-life', js: 'student-life', title: (P.seo || {}).title || 'Student Life', description: (P.seo || {}).description });
}));
/* the old Careers page now lives on as Student Life */
router.get('/careers', (req, res) => res.redirect(302, '/student-life'));

router.get('/legal/:slug', ah(async (req, res, next) => {
  const it = await store.getBySlug('legal', req.params.slug);
  if (!it) return next();
  res.render('pages/legal', { it, body: require('../lib/sanitize').clean(it.body), css: 'level', title: it.title });
}));

/* ad landing pages: /invitetr, /inviteru … — not linked from the site, not indexed */
const BOT = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|telegram|preview|headless|lighthouse/i;
/* ---------- Blog: "Guides for AISA families" ---------- */
async function blogPosts() {
  return (await store.list('blog', { order: 'date_desc' })).map(p => {
    const x = BL.process(p.body);
    return Object.assign({}, p, { _x: x, excerpt: p.excerpt || x.firstText.slice(0, 220), minutes: x.minutes });
  }).sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || String(b.date || '').localeCompare(String(a.date || '')));
}
const fmtDate = d => { const m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return ''; return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); };
router.get('/blog', ah(async (req, res) => {
  const P = await store.getPage('blog');
  const all = await blogPosts();
  const topics = BL.topics(P, all);
  const q = String(req.query.q || '').trim().slice(0, 120);
  const topic = topics.find(t => t.slug === req.query.topic) || null;
  let posts = topic ? all.filter(p => p.category === topic.name) : all;
  if (q) posts = BL.search(posts, q);
  const per = 12, page = Math.max(1, +req.query.page || 1);
  res.render('pages/blog', { P, css: 'blog', js: 'blog', title: (P.seo || {}).title || 'Blog', description: (P.seo || {}).description,
    posts: posts.slice(0, per * page), more: posts.length > per * page, page, total: all.length, topics, topic, q, fmtDate, color: name => (topics.find(t => t.name === name) || {}).color || '#A99D90' });
}));
router.get('/blog/:slug', ah(async (req, res, next) => {
  const all = await blogPosts();
  const p = all.find(x => x._slug === req.params.slug);
  if (!p) return next();
  const P = await store.getPage('blog');
  const topics = BL.topics(P, all);
  const color = name => (topics.find(t => t.name === name) || {}).color || '#A99D90';
  const related = all.filter(x => x !== p && x.category === p.category).concat(all.filter(x => x !== p && x.category !== p.category)).slice(0, 3);
  const url = res.locals.absUrl('/blog/' + p._slug);
  const ld = [{ '@context': 'https://schema.org', '@type': 'Article', headline: p.title, description: p.excerpt, datePublished: p.date, dateModified: p.date, mainEntityOfPage: url,
    image: p.image ? [res.locals.absUrl(p.image)] : undefined, author: { '@type': p.author ? 'Person' : 'Organization', name: String(p.author || 'AISA').split(',')[0].trim() },
    publisher: { '@type': 'Organization', name: 'American International School of Alanya', logo: { '@type': 'ImageObject', url: res.locals.absUrl('/img/logo.png') } } }];
  if (p._x.faq.length) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: p._x.faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: BL.strip(f.a) } })) });
  const wa = String((await store.getSetting('ai')).whatsapp || '').replace(/\D/g, '').replace(/^0(?=5)/, '90');
  res.render('pages/blog-detail', { P, p, x: p._x, css: 'blog', js: 'blog', title: p.title, description: p.excerpt, ogImage: p.image, related, color, topics, fmtDate, pageUrl: url, wa, jsonLd: ld,
    topicSlug: name => (topics.find(t => t.name === name) || {}).slug || '' });
}));

router.get('/:slug', ah(async (req, res, next) => {
  if (!/^[a-z0-9-]{2,100}$/.test(req.params.slug)) return next();
  const logged = !!(req.session && req.session.user);
  const all = await store.list('landings', { all: logged });
  const L = all.find(x => x._slug === req.params.slug);
  if (!L) return next();
  const db = require('../lib/db');
  if (!logged && !BOT.test(req.get('user-agent') || '')) {
    db.q('INSERT INTO landing_stats (slug, day, views) VALUES (?, CURDATE(), 1) ON DUPLICATE KEY UPDATE views=views+1', [L._slug]).catch(() => {});
  }
  const S = res.locals.S || {}; const ct = S.contact || {};
  const ai = await store.getSetting('ai');
  const digits = v => { let d = String(v || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (/^05\d{9}$/.test(d)) d = '9' + d; else if (/^5\d{9}$/.test(d)) d = '90' + d; return d.length >= 10 ? d : ''; };
  const legal = (await store.list('legal')).find(x => /kvkk|privacy|gizlilik/i.test(x._slug + ' ' + (x.title || '')));
  res.set('X-Robots-Tag', 'noindex, nofollow');
  /* parent videos = the home page "parent videos" */
  const tones = ['v1', 'v2', 'v3', 'v4'];
  const vids = (await store.list('testimonials')).filter(v => v.video || v.image).slice(0, 6).map((v, i) => {
    const yt = B.ytInfo(v.video);
    return { n: v.name || '', r: v.role || '', q: String(v.quote || '').trim().replace(/^[“"]+|[”"]+$/g, ''), len: v.length || '', img: v.image ? U.url(v.image) : '',
      yt: yt ? yt.id : '', short: !!(yt && yt.short), video: U.url(v.video, ''), tone: tones[i % 4] };
  });
  /* FAQ = extra questions + the chosen level page's FAQ */
  const lvKey = L.faq_level || 'oo';
  const lvs = lvKey === 'none' ? [] : res.locals.LV.filter(l => lvKey === 'all' || l.key === lvKey);
  const faq = (L.faq_items || []).filter(x => x && x.q && x.a).concat(...lvs.map(l => ((l.faq || {}).items || []).filter(x => x && x.q && x.a)))
    .filter((x, i, a) => a.findIndex(y => y.q === x.q) === i).slice(0, Math.max(1, +L.faq_max || 5) + (L.faq_items || []).length);
  /* Open Day card (only while registration is open) */
  let od = null;
  if (L.od_show) {
    try {
      const OD = require('../lib/openday'); const cfg = await OD.config();
      if (OD.isOpen(cfg)) {
        const w = OD.when(cfg);
        if (w.ok) {
          const d = new Date(Date.UTC(w.y, w.m - 1, w.d, 12)); const loc = L.lang || 'tr';
          const fmt = o => { try { return new Intl.DateTimeFormat(loc, Object.assign({ timeZone: 'UTC' }, o)).format(d); } catch (e) { return ''; } };
          od = { dd: w.d, mon: fmt({ month: 'short' }).replace('.', '').toUpperCase(), day: fmt({ weekday: 'long' }), date: fmt({ day: 'numeric', month: 'long' }), time: (cfg.event || {}).time || '', url: '/open-day' };
        }
      }
    } catch (e) { od = null; }
  }
  const heroYt = B.ytInfo(L.hero_video);
  res.render('landing', {
    vids, faq, od, heroImg: L.hero_image ? U.url(L.hero_image) : (heroYt ? `https://i.ytimg.com/vi/${heroYt.id}/hqdefault.jpg` : ''), heroVideo: heroYt ? U.url(L.hero_video, '') : '',
    L, slug: L._slug, status: L._status, preview: logged,
    phone: L.phone || ct.admissions_phone || ct.phone || '',
    wa: digits(L.whatsapp) || digits(ai.whatsapp),
    kvkkUrl: L.kvkk_url || (legal ? '/legal/' + legal._slug : ''),
    pixel: /^\d{6,20}$/.test(String(L.meta_pixel || '').trim()) ? String(L.meta_pixel).trim() : '',
    gtagId: /^(G|AW|GT)-[A-Z0-9]{4,20}$/i.test(String(L.gtag_id || '').trim()) ? String(L.gtag_id).trim() : '',
    gadsConv: /^AW-\d{5,15}\/[\w-]{3,40}$/.test(String(L.gads_conversion || '').trim()) ? String(L.gads_conversion).trim() : '',
  });
}));

/* level pages: /early-years, /primary-school … (slug of each level) */
router.get('/:slug', ah(async (req, res, next) => {
  const l = res.locals.LV.find(x => x._slug === req.params.slug);
  if (!l) return next();
  res.render('pages/level', { l, css: 'level', js: 'level', title: l.name, description: U.plain(l.hero && l.hero.lead), bodyClass: l.light_bg ? 'y' : '', ogImage: l.hero && l.hero.image, extraStyle: B.levelStyle(l), pd: B.level(l, res.locals, await store.list('testimonials')) });
}));

router.get('/robots.txt', (req, res) => res.type('text/plain').send(`User-agent: *\nDisallow: /admin\nDisallow: /api\nSitemap: ${res.locals.absUrl('/sitemap.xml')}\n`));
router.get('/sitemap.xml', ah(async (req, res) => {
  const urls = ['/', '/our-school', '/academics', '/news', '/events', '/admissions', '/gallery', '/contact', '/student-life']
    .concat(res.locals.LV.map(l => '/' + l._slug))
    .concat((await store.list('news')).map(n => '/news/' + n._slug))
    .concat(['/blog'], (await store.list('blog')).map(n => '/blog/' + n._slug))
    .concat((await store.list('legal')).map(n => '/legal/' + n._slug));
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u => `<url><loc>${U.esc(res.locals.absUrl(u))}</loc></url>`).join('')}</urlset>`);
}));

/* 404 */
router.use((req, res) => {
  res.status(404).render('pages/404', { css: 'level', title: 'Page not found' });
});

module.exports = router;
