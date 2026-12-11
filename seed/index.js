'use strict';
const db = require('../lib/db');
const { slugify } = require('../lib/util');
const schema = require('../schema');

/* Inserts the demo content when the database has no content yet. Safe to run more than once. */
async function seedIfEmpty(log = console.log) {
  const c = await db.one('SELECT COUNT(*) AS n FROM items');
  const p = await db.one('SELECT COUNT(*) AS n FROM pages');
  if (c.n > 0 || p.n > 0) return false;
  const data = require('./content');
  for (const [k, v] of Object.entries(data.settings)) {
    await db.q('INSERT INTO settings (k,v) VALUES (?,?) ON DUPLICATE KEY UPDATE v=v', [k, JSON.stringify(v)]);
  }
  for (const [slug, v] of Object.entries(data.pages)) {
    await db.q('INSERT INTO pages (slug,data) VALUES (?,?)', [slug, JSON.stringify(v)]);
  }
  for (const [type, list] of Object.entries(data.collections)) {
    const def = schema.collections[type];
    let sort = 1;
    const used = new Set();
    for (const it of list) {
      const d = Object.assign({}, it);
      let slug = d._slug || (def.slugFrom ? slugify(d[def.slugFrom]) : null);
      if (slug) { let s = slug, n = 2; while (used.has(s)) s = `${slug}-${n++}`; slug = s; used.add(s); }
      delete d._slug;
      const date = def.dateKey ? (d[def.dateKey] || null) : null;
      await db.q('INSERT INTO items (type,slug,sort,status,item_date,data) VALUES (?,?,?,?,?,?)', [type, slug, sort++, 'published', date, JSON.stringify(d)]);
    }
  }
  await db.q("INSERT INTO settings (k,v) VALUES ('content_version',?) ON DUPLICATE KEY UPDATE v=VALUES(v)", [String(Date.now())]);
  log('[seed] demo content inserted');
  return true;
}

/* Small content upgrades for sites installed with an earlier version. Safe to run on every start. */
async function upgrade(log = console.log) {
  const data = require('./content');
  let changed = false;
  const row = await db.one("SELECT data FROM pages WHERE slug='contact'");
  if (row) {
    const P = JSON.parse(row.data || '{}');
    if (!P.form || P.form.title === undefined) {
      const st = await db.one("SELECT v FROM settings WHERE k='contact'");
      const C = st ? JSON.parse(st.v || '{}') : {};
      P.form = Object.assign({}, data.CONTACT_FORM, { note: (P.form || {}).note || data.CONTACT_FORM.note, thanks: (P.form || {}).thanks || data.CONTACT_FORM.thanks });
      P.map = P.map || { embed: C.map_embed || '' };
      delete P.help; delete P.hours; delete P.departments;
      await db.q("UPDATE pages SET data=? WHERE slug='contact'", [JSON.stringify(P)]);
      changed = true;
    }
  }
  /* Telegram notifications were removed; Telegram now lives in Social media */
  const tg = await db.one("SELECT v FROM settings WHERE k='telegram'");
  if (tg) { await db.q("DELETE FROM settings WHERE k='telegram'"); changed = true; }
  const ct = await db.one("SELECT v FROM settings WHERE k='contact'");
  const ctv = ct ? JSON.parse(ct.v || '{}') : {};
  if (ctv.telegram) {
    const so = await db.one("SELECT v FROM settings WHERE k='social'"); const sov = so ? JSON.parse(so.v || '{}') : {};
    if (!sov.telegram) { sov.telegram = ctv.telegram; await db.q("INSERT INTO settings (k,v) VALUES ('social',?) ON DUPLICATE KEY UPDATE v=VALUES(v)", [JSON.stringify(sov)]); }
    delete ctv.telegram; await db.q("UPDATE settings SET v=? WHERE k='contact'", [JSON.stringify(ctv)]); changed = true;
  }
  /* v1.3 — "About us" → "Our School" in menus */
  for (const k of ['header', 'footer']) {
    const r = await db.one('SELECT v FROM settings WHERE k=?', [k]); if (!r) continue;
    const v = JSON.parse(r.v || '{}'); let hit = false;
    const walk = arr => (arr || []).forEach(n => { if (/^\s*about\s*us\s*$/i.test(n.label || '')) { n.label = 'Our School'; if (n.sub === 'Vision, mission and values') n.sub = 'A secure start to a global future'; hit = true; } walk(n.children); });
    walk(v.nav);
    if (hit) { await db.q('UPDATE settings SET v=? WHERE k=?', [JSON.stringify(v), k]); changed = true; }
  }
  /* v1.3 / v1.4 — Our School page: "A Secure Start to Global Future", Journey layout */
  const os = await db.one("SELECT data FROM pages WHERE slug='our-school'");
  if (os) {
    const P = JSON.parse(os.data || '{}');
    const N = JSON.parse(JSON.stringify(data.pages['our-school']));
    if (!P.promise || !Array.isArray(P.promise.pillars)) {
      const oldHero = P.hero || {};
      const keepHero = P.journey ? oldHero : {}; // v1.3 hero text is kept, older (1970) hero is replaced
      P.hero = Object.assign({}, N.hero);
      ['eyebrow', 'title', 'lead'].forEach(k => { if (keepHero[k]) P.hero[k] = keepHero[k]; });
      P.hero.image = oldHero.image || ((P.story || {}).chapters || []).map(c => c.image).find(Boolean) || '';
      if (!P.journey) {
        P.journey = N.journey;
        const vimg = ((P.mission || {}).values || []).map(v => v.image).filter(Boolean);
        P.journey.stages.forEach((st, i) => { if (vimg[i]) st.image = vimg[i]; });
      } else {
        if (P.journey.title === 'Every stage,\n*the right foundation.*') P.journey.title = N.journey.title;
        const st = P.journey.stages || [];
        st.forEach((x, i) => {
          const n = N.journey.stages[i] || {};
          if (!Array.isArray(x.chips)) x.chips = n.chips || [];
          if (n.text && x.text === n.text.replace(/\n\n/, ' ')) x.text = n.text; // split the default paragraph
        });
        if (st.length === 3) st.push(N.journey.stages[3]);
        P.journey.stages = st;
      }
      P.promise = N.promise;
      if (!P.end || P.end.title === 'The best way to know us is to *visit.*') P.end = N.end;
      delete P.story; delete P.mission;
      await db.q("UPDATE pages SET data=? WHERE slug='our-school'", [JSON.stringify(P)]);
      changed = true;
    }
  }
  /* v1.5 — Head of School, Leadership, Campus and closing band removed from Our School */
  const os5 = await db.one("SELECT data FROM pages WHERE slug='our-school'");
  if (os5) {
    const P = JSON.parse(os5.data || '{}');
    if (['head', 'leadership', 'campus', 'end'].some(k => k in P)) {
      ['head', 'leadership', 'campus', 'end'].forEach(k => delete P[k]);
      await db.q("UPDATE pages SET data=? WHERE slug='our-school'", [JSON.stringify(P)]);
      changed = true;
    }
  }
  const hd = await db.one("SELECT v FROM settings WHERE k='header'");
  if (hd) {
    const v = JSON.parse(hd.v || '{}'); let hit = false;
    const prune = arr => (arr || []).filter(n => { if (/^\/our-school#(leadership|campus)$/i.test(String(n.url || '').trim())) { hit = true; return false; } n.children && (n.children = prune(n.children)); return true; });
    v.nav = prune(v.nav);
    if (hit) { await db.q("UPDATE settings SET v=? WHERE k='header'", [JSON.stringify(v)]); changed = true; }
  }
  /* v1.6 — Careers page becomes Student Life */
  const sl = await db.one("SELECT slug FROM pages WHERE slug='student-life'");
  if (!sl) { await db.q('INSERT INTO pages (slug,data) VALUES (?,?)', ['student-life', JSON.stringify(data.STUDENT_LIFE)]); changed = true; }
  for (const k of ['header', 'footer']) {
    const r = await db.one('SELECT v FROM settings WHERE k=?', [k]); if (!r) continue;
    const v = JSON.parse(r.v || '{}'); let hit = false;
    const fix = arr => (arr || []).forEach(n => {
      if (/^\/careers\/?(#.*)?$/i.test(String(n.url || '').trim())) { n.url = '/student-life'; if (/^\s*careers\s*$/i.test(n.label || '')) n.label = 'Student Life'; if (n.sub === 'Join our team') n.sub = 'Clubs, sports, arts & service'; hit = true; }
      fix(n.children);
    });
    ['nav', 'mobile_extra', 'legal'].forEach(key => fix(v[key]));
    if (hit) { await db.q('UPDATE settings SET v=? WHERE k=?', [JSON.stringify(v), k]); changed = true; }
  }
  /* v1.7 — Parents page removed: drop its menu links */
  for (const k of ['header', 'footer']) {
    const r = await db.one('SELECT v FROM settings WHERE k=?', [k]); if (!r) continue;
    const v = JSON.parse(r.v || '{}'); let hit = false;
    const prune = arr => (arr || []).filter(n => {
      if (/^\/parents\/?([#?].*)?$/i.test(String(n.url || '').trim())) { hit = true; return false; }
      if (n.children) n.children = prune(n.children);
      return true;
    });
    ['nav', 'mobile_extra', 'legal'].forEach(key => { if (Array.isArray(v[key])) v[key] = prune(v[key]); });
    if (hit) { await db.q('UPDATE settings SET v=? WHERE k=?', [JSON.stringify(v), k]); changed = true; }
  }
  /* v1.7 — Teachers section removed from level pages: drop its mega-menu links */
  const lvRows = await db.q("SELECT id,data FROM items WHERE type='levels'");
  for (const r of lvRows) {
    const d = typeof r.data === 'string' ? JSON.parse(r.data || '{}') : (r.data || {});
    const ml = d.menu_links || [];
    if (ml.some(m => m.anchor === 'a-team' || m.anchor === 'a-prog')) {
      d.menu_links = ml.filter(m => m.anchor !== 'a-team' && m.anchor !== 'a-prog');
      await db.q('UPDATE items SET data=? WHERE id=?', [JSON.stringify(d), r.id]); changed = true;
    }
  }
  /* v1.8 — AI assistant settings */
  const aiRow = await db.one("SELECT k FROM settings WHERE k='ai'");
  if (!aiRow) { await db.q("INSERT INTO settings (k,v) VALUES ('ai',?)", [JSON.stringify(data.AI_DEFAULTS)]); changed = true; }
  /* v1.9 — CRM settings (copy the old application notification recipients) */
  const crmRow = await db.one("SELECT k FROM settings WHERE k='crm'");
  if (!crmRow) {
    const em = await db.one("SELECT v FROM settings WHERE k='email'"); const emv = em ? JSON.parse(em.v || '{}') : {};
    const to = String(emv.notify_application || emv.notify_default || '').split(/[,;\s]+/).filter(x => /@/.test(x));
    await db.q("INSERT INTO settings (k,v) VALUES ('crm',?)", [JSON.stringify(Object.assign({}, data.CRM_DEFAULTS, { team_to: to }))]); changed = true;
  }
  /* v1.12 — ad landing pages (campus invitation) in TR / RU / UK */
  const lp = await db.one("SELECT COUNT(*) n FROM items WHERE type='landings'");
  if (!+lp.n) {
    const { LANDINGS } = require('./landings');
    let sort = 1;
    for (const [slug, d] of LANDINGS) {
      await db.q('INSERT INTO items (type, slug, status, sort, data) VALUES (?,?,?,?,?)', ['landings', slug, 'published', sort++, JSON.stringify(d)]);
    }
    changed = true;
  }
  /* v1.17 — Open Day page + link it from the mega menu promo and the mobile menu (once) */
  if (!(await db.one("SELECT slug FROM pages WHERE slug='open-day'"))) {
    await db.q('INSERT INTO pages (slug,data) VALUES (?,?)', ['open-day', JSON.stringify(require('./openday').OPEN_DAY)]); changed = true;
  }
  if (!(await db.one("SELECT v FROM settings WHERE k='mig_openday_link'"))) {
    const hr = await db.one("SELECT v FROM settings WHERE k='header'");
    if (hr) {
      const H = JSON.parse(hr.v || '{}'); const od = H.openday || {};
      if (!od.link_url || od.link_url === '/events') {
        H.openday = Object.assign({}, od, { eyebrow: od.eyebrow || 'Open day', title: 'Join us on campus\nSaturday, 28 November.', text: od.text || 'Tour the classrooms, meet our teachers and ask your questions.', link_label: 'Reserve your place →', link_url: '/open-day', show: true });
      }
      const nv = Array.isArray(H.nav) ? H.nav : [];
      if (nv.length && !nv.some(x => x && x.url === '/open-day')) { const ci = nv.findIndex(x => x && /contact/i.test(x.url || '')); nv.splice(ci < 0 ? nv.length : ci, 0, { label: 'Open Day', url: '/open-day', children: [] }); H.nav = nv; }
      await db.q("UPDATE settings SET v=? WHERE k='header'", [JSON.stringify(H)]); changed = true;
    }
    await db.q("INSERT INTO settings (k,v) VALUES ('mig_openday_link','1') ON DUPLICATE KEY UPDATE v=v");
  }
  /* v1.18 — Open Day is not shown in the main menu (once); the page stays at /open-day */
  if (!(await db.one("SELECT v FROM settings WHERE k='mig_openday_nav_off'"))) {
    const hr = await db.one("SELECT v FROM settings WHERE k='header'");
    if (hr) {
      const H = JSON.parse(hr.v || '{}');
      if (Array.isArray(H.nav) && H.nav.some(x => x && x.url === '/open-day')) { H.nav = H.nav.filter(x => !(x && x.url === '/open-day')); await db.q("UPDATE settings SET v=? WHERE k='header'", [JSON.stringify(H)]); changed = true; }
    }
    await db.q("INSERT INTO settings (k,v) VALUES ('mig_openday_nav_off','1') ON DUPLICATE KEY UPDATE v=v");
  }
  /* v1.15 — news page newsletter box: the default heading and line removed (once) */
  const nf = await db.one("SELECT v FROM settings WHERE k='mig_nl_text'");
  if (!nf) {
    const nr = await db.one("SELECT data FROM pages WHERE slug='news'");
    if (nr) {
      const P = JSON.parse(nr.data || '{}'); const N = P.newsletter || {};
      let hit = false;
      if (N.title === 'Newsletter') { N.title = ''; hit = true; }
      if (N.text === 'News, events and open days — once a month.') { N.text = ''; hit = true; }
      if (hit) { P.newsletter = N; await db.q("UPDATE pages SET data=? WHERE slug='news'", [JSON.stringify(P)]); changed = true; }
    }
    await db.q("INSERT INTO settings (k,v) VALUES ('mig_nl_text','1') ON DUPLICATE KEY UPDATE v=v");
  }
  /* v1.14 — parent videos: keep 3 cards; remove the untouched sample cards 4–6 (once) */
  const vf = await db.one("SELECT v FROM settings WHERE k='mig_parent_videos3'");
  if (!vf) {
    const SAMPLE = { 'Elif S.': 'Truly a school that opens onto the world.', 'Can D.': 'This is where I learned to believe in myself.', 'Burak T.': "The robotics club changed my son's dreams." };
    const rows = await db.q("SELECT id, data FROM items WHERE type='testimonials'");
    for (const r of rows) {
      let d = {}; try { d = JSON.parse(r.data || '{}'); } catch (e) {}
      if (SAMPLE[d.name] === d.quote && !d.video && !d.image) { await db.q('DELETE FROM items WHERE id=?', [r.id]); changed = true; }
    }
    await db.q("INSERT INTO settings (k,v) VALUES ('mig_parent_videos3','1') ON DUPLICATE KEY UPDATE v=v");
  }
  /* v1.20 — landing pages: new light design (hero, ticket form, find / why / videos / FAQ / Open Day) — copy the new texts in once */
  if (!(await db.one("SELECT v FROM settings WHERE k='mig_landing_v2'"))) {
    const { V2 } = require('./landings');
    const rows = await db.q("SELECT id, data FROM items WHERE type='landings'");
    for (const r of rows) {
      let d = {}; try { d = JSON.parse(r.data || '{}'); } catch (e) {}
      const V = V2[d.lang];
      if (V) Object.assign(d, JSON.parse(JSON.stringify(V)));
      else Object.keys(V2.tr).forEach(k => { if (d[k] === undefined) d[k] = JSON.parse(JSON.stringify(V2.tr[k])); });
      await db.q('UPDATE items SET data=? WHERE id=?', [JSON.stringify(d), r.id]); changed = true;
    }
    await db.q("INSERT INTO settings (k,v) VALUES ('mig_landing_v2','1') ON DUPLICATE KEY UPDATE v=v");
  }
  /* v1.20 — English landing page (/inviteen), added once */
  if (!(await db.one("SELECT v FROM settings WHERE k='mig_landing_en'"))) {
    const { LANDING_EN } = require('./landings');
    if (!(await db.one("SELECT id FROM items WHERE type='landings' AND slug='inviteen'"))) {
      const mx = await db.one("SELECT COALESCE(MAX(sort),0) m FROM items WHERE type='landings'");
      await db.q('INSERT INTO items (type, slug, status, sort, data) VALUES (?,?,?,?,?)', ['landings', 'inviteen', 'published', (+mx.m || 0) + 1, JSON.stringify(LANDING_EN)]); changed = true;
    }
    await db.q("INSERT INTO settings (k,v) VALUES ('mig_landing_en','1') ON DUPLICATE KEY UPDATE v=v");
  }
  /* v1.21 — every request is also e-mailed to info@aisalanya.com (editable: Settings → E-mail → "Copy of every request") */
  if (!(await db.one("SELECT v FROM settings WHERE k='mig_notify_all'"))) {
    const row = await db.one("SELECT v FROM settings WHERE k='email'");
    let e = {}; try { e = JSON.parse((row && row.v) || '{}') || {}; } catch (x) { e = {}; }
    if (!String(e.notify_all || '').trim()) { e.notify_all = 'info@aisalanya.com'; await db.q("INSERT INTO settings (k,v) VALUES ('email',?) ON DUPLICATE KEY UPDATE v=VALUES(v)", [JSON.stringify(e)]); changed = true; }
    await db.q("INSERT INTO settings (k,v) VALUES ('mig_notify_all','1') ON DUPLICATE KEY UPDATE v=v");
  }
  /* v1.22 — optional e-mail on landing forms (confirmation e-mail) */
  if (!(await db.one("SELECT v FROM settings WHERE k='mig_landing_email'"))) {
    const { V2, LANDING_EN } = require('./landings'); const SRC = Object.assign({ en: LANDING_EN }, V2);
    for (const r of await db.q("SELECT id, data FROM items WHERE type='landings'")) {
      let d = {}; try { d = JSON.parse(r.data || '{}'); } catch (e) {}
      const V = SRC[d.lang] || SRC.en; let hit = false;
      ['email_label', 'email_placeholder', 'err_email'].forEach(k => { if (d[k] === undefined && V[k]) { d[k] = V[k]; hit = true; } });
      if (hit) { await db.q('UPDATE items SET data=? WHERE id=?', [JSON.stringify(d), r.id]); changed = true; }
    }
    await db.q("INSERT INTO settings (k,v) VALUES ('mig_landing_email','1') ON DUPLICATE KEY UPDATE v=v");
  }
  /* v1.23 — Blog: page texts, three starter guides, "Blog" link in the footer menu */
  if (!(await db.one("SELECT v FROM settings WHERE k='mig_blog'"))) {
    const B = require('./blog');
    if (!(await db.one("SELECT slug FROM pages WHERE slug='blog'"))) await db.q('INSERT INTO pages (slug,data) VALUES (?,?)', ['blog', JSON.stringify(B.PAGE)]);
    if (!(await db.one("SELECT id FROM items WHERE type='blog' LIMIT 1"))) {
      let sort = 1;
      for (const p of B.POSTS) { const d = Object.assign({}, p); delete d.slug; await db.q('INSERT INTO items (type,slug,sort,status,item_date,data) VALUES (?,?,?,?,?,?)', ['blog', p.slug, sort++, 'published', p.date, JSON.stringify(d)]); }
    }
    const fr = await db.one("SELECT v FROM settings WHERE k='footer'");
    let F = {}; try { F = JSON.parse((fr && fr.v) || '{}') || {}; } catch (e) { F = {}; }
    const nav = Array.isArray(F.nav) ? F.nav : [];
    if (!nav.some(n => n && /^\/blog\/?$/.test(n.url || ''))) {
      const i = nav.findIndex(n => n && /^\/news\/?$/.test(n.url || ''));
      nav.splice(i >= 0 ? i + 1 : nav.length, 0, { label: 'Blog', url: '/blog' }); F.nav = nav;
      await db.q("INSERT INTO settings (k,v) VALUES ('footer',?) ON DUPLICATE KEY UPDATE v=VALUES(v)", [JSON.stringify(F)]);
    }
    changed = true;
    await db.q("INSERT INTO settings (k,v) VALUES ('mig_blog','1') ON DUPLICATE KEY UPDATE v=v");
  }
  /* v1.24 — digital marketing: Google Tag Manager container + KVKK consent banner on by default */
  if (!(await db.one("SELECT v FROM settings WHERE k='mig_marketing'"))) {
    const row = await db.one("SELECT v FROM settings WHERE k='marketing'");
    let m = {}; try { m = JSON.parse((row && row.v) || '{}') || {}; } catch (e) { m = {}; }
    m.tags = Object.assign({ gtm_id: 'GTM-P52X56XB' }, m.tags || {});
    const C = require('../lib/marketing').CONSENT_TXT.en;
    m.consent = Object.assign({ on: true, title: C.title, text: C.text, accept: C.accept, reject: C.reject, settings: C.settings, save: C.save, necessary: C.necessary, analytics: C.analytics, marketing: C.marketing, policy_label: C.policy_label, policy_url: '/legal/cookie-policy' }, m.consent || {});
    m.data = Object.assign({ ga4_property: '', gsc_site: 'sc-domain:aisalanya.com', meta_ad_account: '' }, m.data || {});
    await db.q("INSERT INTO settings (k,v) VALUES ('marketing',?) ON DUPLICATE KEY UPDATE v=VALUES(v)", [JSON.stringify(m)]);
    /* the placeholder cookie policy said "only necessary cookies" — describe the new categories (only if never edited) */
    const cp = await db.one("SELECT id, data FROM items WHERE type='legal' AND slug='cookie-policy'");
    if (cp && /If analytics are added later/.test(cp.data || '')) {
      const d = JSON.parse(cp.data); d.updated = 'Last updated: 25 November 2026';
      d.body = '<p class="first">This page explains which cookies and similar technologies aisalanya.com uses and how you can choose. When you first visit, a banner asks for your choice; you can change it at any time with the <a href="#cookies">Cookie settings</a> link at the bottom of every page.</p>'
        + '<h3>Necessary cookies (always on)</h3><p>Needed for the website to work and to be secure — for example remembering your cookie choice or keeping staff signed in to the admin panel. Anonymous, cookie-free visit counts that help us run the site are also in this group; they contain no personal data.</p>'
        + '<h3>Analytics cookies (with your consent)</h3><p>Help us understand how visitors use the site so we can improve it: Google Analytics 4 (via Google Tag Manager), Microsoft Clarity and Yandex Metrica. Information is collected in aggregate.</p>'
        + '<h3>Marketing cookies (with your consent)</h3><p>Measure the results of our adverts and show relevant adverts on other platforms: Google Ads, Meta (Facebook / Instagram) Pixel, TikTok Pixel and LinkedIn Insight Tag. When you send a form, we may share a hashed (unreadable) e-mail or phone number with Meta to measure our adverts.</p>'
        + '<h3>Google Consent Mode</h3><p>If you decline, Google tags only send cookieless, anonymous signals; no advertising or analytics cookies are stored.</p>'
        + '<p><em>Placeholder text — to be confirmed by the school’s legal team.</em></p>';
      await db.q('UPDATE items SET data=? WHERE id=?', [JSON.stringify(d), cp.id]);
    }
    changed = true;
    await db.q("INSERT INTO settings (k,v) VALUES ('mig_marketing','1') ON DUPLICATE KEY UPDATE v=v");
  }
  if (changed) {
    await db.q("INSERT INTO settings (k,v) VALUES ('content_version',?) ON DUPLICATE KEY UPDATE v=VALUES(v)", [String(Date.now())]);
    log('[upgrade] content updated to the latest version');
  }
}

module.exports = { seedIfEmpty, upgrade };

if (require.main === module) {
  require('dotenv').config({ path: require('path').join(__dirname, '..', '.env'), quiet: true });
  db.migrate().then(() => seedIfEmpty()).then(() => upgrade()).then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
}
