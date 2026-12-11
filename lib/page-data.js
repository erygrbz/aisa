'use strict';
/* Builds the JSON each page's script receives (window.PD).
   All text is escaped here — the browser scripts insert these values as HTML. */
const store = require('./store');
const U = require('./util');
const { esc, em } = U;

const pad2 = n => String(n).padStart(2, '0');
function todayStr() {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  return p; // YYYY-MM-DD
}
const quote = s => { const t = String(s || '').trim().replace(/^[“"]+|[”"]+$/g, ''); return t ? '“' + t + '”' : ''; };
const img = s => s ? U.url(s) : '';
/* YouTube link → { id, short } (watch, youtu.be, shorts, embed, live, m.youtube) */
const ytInfo = u => {
  const s = String(u || '').trim();
  const m = s.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([\w-]{11})/i);
  return m ? { id: m[1], short: /\/shorts\//i.test(s) } : null;
};
const keysOf = (arr, LV) => { const ok = LV.map(l => l.key); const k = (arr || []).filter(x => ok.includes(x)); return k.length ? k : ok; };
const lvMini = LV => LV.map(l => ({ key: l.key, name: l.name, letter: l.letter, color: l.color, dark: l.color_dark, panel: l.panel, light: !!l.light_bg, age: l.age_label, grades: (l.grades || []).filter(Boolean), highlights: (l.apply_highlights || []).filter(Boolean), coord: [(l.coordinator || {}).name || '', (l.coordinator || {}).role || ''], assess: l.assessment || '', slug: l._slug }));

/* ---------------- home ---------------- */
async function home(P, L) {
  const LV = L.LV;
  const slides = (await store.list('slides')).map(s => ({
    t: s.tone || 't1', lc: s.accent || '#FBF9F6', ey: esc(s.eyebrow), h: em(s.title), p: esc(s.text), tab: esc(s.tab),
    v: esc(s.video_label), video: U.url(s.video, ''), go: U.url((s.button || {}).url), gt: esc((s.button || {}).label), img: img(s.image), alt: U.plain(s.title),
  }));
  const count = +(P.news || {}).count || 6;
  const news = (await store.list('news', { order: 'date_desc' })).slice(0, count).map(n => {
    const d = U.parseDate(n.date) || { y: 2026, m: 1, d: 1 };
    const k = keysOf(n.levels, LV);
    return { d: d.d, mo: U.MONTHS[d.m - 1], mi: d.m, y: d.y, c: esc(n.category), k, t: n.tone === 'lv' || !n.tone ? 'lt-' + k[0] : n.tone, h: esc(n.title), x: esc(n.excerpt), url: '/news/' + n._slug, img: img(n.image) };
  });
  const today = todayStr();
  const notices = (await store.list('notices', { order: 'date_asc' })).filter(a => (a.date || '') >= today).slice(0, 6).map(a => {
    const d = U.parseDate(a.date) || { m: 1, d: 1 };
    return { d: pad2(d.d), m: U.MON3[d.m - 1], t: esc(a.title), s: esc(a.sub), k: keysOf(a.levels, LV), url: esc(U.url(a.url, '')) };
  });
  const videos = (await store.list('testimonials')).map(v => {
    const yt = ytInfo(v.video);
    return { k: v.level || (LV[0] || {}).key, n: esc(v.name), r: esc(v.role), q: esc(quote(v.quote)), len: esc(v.length), t: 'lt-' + (v.level || 'oo'), img: img(v.image),
      yt: yt && !v.image ? yt.id : '', short: !!(yt && yt.short), video: U.url(v.video, '') };
  });
  return {
    slides, news, notices, videos, levels: lvMini(LV), duration: (P.slider || {}).duration || 7, watch: (P.slider || {}).watch_label || 'Watch the film',
    schoolYear: (L.S.general || {}).school_year || '', privacyUrl: L.legalUrl,
  };
}

/* ---------------- our school ---------------- */
function ourSchool(P, L) {
  const LV = L.LV; const col = k => { const l = LV.find(x => x.key === k); return l ? l.color : 'var(--taupe)'; };
  return {
    colors: LV.map(l => l.color),
  };
}

/* ---------------- academics ---------------- */
function academics(P, L) {
  const LV = L.LV;
  return {
    levels: LV.map(l => ({ key: l.key, name: l.name, color: l.color, letter: l.letter, dark: l.light_bg ? l.color_dark : l.color, light: !!l.light_bg })),
    subjects: (P.subjects || []).map(s => ({
      name: esc(s.name), sub: esc(s.sub), title: s.title ? em(s.title) : '', intro: esc(s.intro), img: img(s.image),
      pl: Object.fromEntries(LV.map(l => { const x = (s.per_level || {})[l.key] || {}; return [l.key, { t: esc(x.title), x: esc(x.text), h: esc(x.hours) }]; })),
    })),
    clubs: ((P.clubs || {}).items || []).map(c => ({ n: esc(c.name), c: esc(c.category), k: keysOf(c.levels, LV) })),
  };
}

/* ---------------- news ---------------- */
async function newsCommon(P, L) {
  const LV = L.LV;
  const cats = (P.categories || []).map(c => ({ n: esc(c.name), c: c.color || '#7D7062' }));
  const today = todayStr();
  const notices = (await store.list('notices', { order: 'date_asc' })).filter(a => (a.date || '') >= today).slice(0, 6).map(a => {
    const d = U.parseDate(a.date) || { m: 1, d: 1 };
    return { d: d.d, m: U.MON3[d.m - 1], t: esc(a.title), s: esc(a.sub), k: keysOf(a.levels, LV), url: esc(U.url(a.url, '')) };
  });
  return { cats, notices, levels: LV.map(l => ({ key: l.key, name: l.name, color: l.color, light: !!l.light_bg })) };
}
const newsItem = (n, LV) => {
  const d = U.parseDate(n.date) || { y: 2026, m: 1, d: 1 };
  const k = keysOf(n.levels, LV);
  return { id: n._id, slug: n._slug, url: '/news/' + n._slug, d: d.d, m: d.m, y: d.y, c: esc(n.category), k, t: n.tone === 'lv' || !n.tone ? k[0] : n.tone, h: esc(n.title), x: esc(n.excerpt), feat: !!n.featured, img: img(n.image) };
};
async function news(P, L) {
  const base = await newsCommon(P, L);
  base.items = (await store.list('news', { order: 'date_desc' })).map(n => newsItem(n, L.LV));
  base.board = { eyebrow: esc((P.board || {}).eyebrow), title: em((P.board || {}).title), all: esc((P.board || {}).all_label) };
  return base;
}
async function newsDetail(n, all, P, L) {
  const LV = L.LV;
  const item = newsItem(n, LV);
  const rel = all.filter(x => x._id !== n._id && keysOf(x.levels, LV).some(k => item.k.includes(k))).concat(all.filter(x => x._id !== n._id))
    .filter((v, i, a) => a.indexOf(v) === i).slice(0, 3).map(x => newsItem(x, LV));
  const cat = (P.categories || []).find(c => c.name === n.category);
  const lvl = k => LV.find(l => l.key === k) || {};
  return { n, item, rel, catColor: cat ? cat.color : '#7D7062', kc: lvl(item.k[0]).color || 'var(--ink)', lvl, body: require('./sanitize').clean(n.body), pd: {} };
}

/* ---------------- events ---------------- */
async function events(P, L) {
  const LV = L.LV;
  const ev = (await store.list('events', { order: 'date_asc' })).map((e, i) => ({
    id: i, d: e.date || '', t: esc(e.title), c: esc(e.category), k: keysOf(e.levels, LV), tm: esc(e.time || ''), loc: esc(e.location || ''), x: esc(e.text), hol: !!e.holiday,
  }));
  return {
    events: ev,
    cats: (P.categories || []).map(c => ({ n: esc(c.name), c: c.color || '#7D7062' })),
    levels: LV.map(l => ({ key: l.key, name: l.name, color: l.color, letter: l.letter, light: !!l.light_bg })),
    host: (L.absUrl('/').replace(/^https?:\/\//, '').replace(/\/$/, '')),
  };
}
async function ics(L) {
  const list = await store.list('events', { order: 'date_asc' });
  const S = L.S.general || {};
  const icsEsc = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AISA//Events//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${icsEsc(S.site_short || 'AISA')} events`, 'X-WR-TIMEZONE:Europe/Istanbul'];
  list.forEach(e => {
    const d = U.parseDate(e.date); if (!d) return;
    const start = `${d.y}${pad2(d.m)}${pad2(d.d)}`;
    const nx = new Date(Date.UTC(d.y, d.m - 1, d.d + 1));
    const end = `${nx.getUTCFullYear()}${pad2(nx.getUTCMonth() + 1)}${pad2(nx.getUTCDate())}`;
    lines.push('BEGIN:VEVENT', `UID:aisa-event-${e._id}@${L.absUrl('/').replace(/^https?:\/\//, '').replace(/\/.*/, '')}`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${start}`, `DTEND;VALUE=DATE:${end}`,
      `SUMMARY:${icsEsc(e.title)}`, `DESCRIPTION:${icsEsc((e.text || '') + (e.time ? ` (${e.time})` : ''))}`, `LOCATION:${icsEsc(e.location || '')}`, 'END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

/* ---------------- admissions ---------------- */
function admissions(P, L) {
  const f = P.form || {};
  return {
    levels: lvMini(L.LV), relations: (f.relations || []).filter(Boolean), visits: (f.visit_options || []).filter(Boolean), heard: (f.heard_options || []).filter(Boolean),
    thanks: f.thanks || '', faq: ((P.faq || {}).items || []).map(x => ({ q: esc(x.q), a: esc(x.a) })),
  };
}

/* ---------------- parents ---------------- */
async function parents(P, L) {
  const today = todayStr();
  const next = (await store.list('events', { order: 'date_asc' })).find(e => (e.date || '') >= today && !e.holiday);
  let nextEv = null;
  if (next) {
    const d = U.parseDate(next.date);
    const wd = new Date(Date.UTC(d.y, d.m - 1, d.d)).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });
    nextEv = { d: d.d, t: esc(next.title), s: esc(wd + (next.time ? ' · ' + next.time : '')) };
  }
  return {
    menu: ((P.lunch || {}).days || []).map(d => ({ day: esc(d.day), dishes: (d.dishes || []).map(x => ({ n: esc(x.name), t: esc(x.type), v: !!x.veg })) })),
    routes: ((P.bus || {}).routes || []).map(r => ({ n: esc(r.name), stops: (r.stops || []).map(s => ({ s: esc(s.stop), m: esc(s.morning), a: esc(s.afternoon) })) })),
    forms: ((P.forms || {}).items || []).map(x => ({ t: esc(x.title), s: esc(x.sub), b: esc(x.badge || 'PDF'), u: esc(U.url(x.file || x.url, '')) })),
    tiles: Object.fromEntries(Object.entries(P.tiles || {}).map(([k, v]) => [k, esc(v)])),
    greet: esc((P.hero || {}).greeting_name || ''),
    nextEv,
    levels: L.LV.map(l => ({ key: l.key, color: l.color })),
  };
}

/* ---------------- gallery ---------------- */
async function gallery(P, L) {
  const LV = L.LV;
  const lvInfo = Object.fromEntries(LV.map(l => [l.key, [l.name, l.color]]));
  lvInfo.all = ['Whole school', 'var(--ink)'];
  const tones = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6'];
  const albums = (await store.list('albums', { order: 'date_desc' })).map((a, i) => ({
    id: a._id, slug: a._slug, t: esc(a.title), d: esc(U.fmtDate(a.date, 'short')), y: a.year || '', k: lvInfo[a.level] ? a.level : 'all',
    tone: tones[i % 6], cover: img(a.cover || ((a.photos || []).find(p => p.image) || {}).image), dl: U.url(a.download, ''),
    photos: (a.photos || []).map((p, j) => ({ t: esc(p.caption || a.title), img: img(p.image), v: U.url(p.video, ''), tone: tones[(j * 7 + i) % 6] })),
  }));
  return { albums, lv: lvInfo, years: (P.years || []).filter(Boolean), empty: esc(P.empty || '') };
}

/* ---------------- contact ---------------- */
function contact(P, L) {
  const C = L.S.contact || {};
  const days = (C.office_weekdays || '1-5') === '1-6' ? 6 : 5;
  return {
    note: esc((P.form || {}).note), thanks: esc((P.form || {}).thanks),
    open: C.office_open || '08:00', close: C.office_close || '17:00', days,
    mark: U.url((L.S.general || {}).logo_mark || '/img/mark.png'), mapLabel: esc((P.hero || {}).map_label), mapSub: esc((P.hero || {}).map_sub),
    privacyUrl: '',
  };
}

/* ---------------- careers ---------------- */
function careers(P, jobs, L) {
  const LV = L.LV;
  const lvMap = { all: ['All levels', 'var(--ink)', ''] };
  LV.forEach(l => { lvMap[l.key] = [l.name, l.color, l.letter, !!l.light_bg]; });
  lvMap.sch = ['Whole school', 'var(--taupe)', '✦'];
  return {
    lv: lvMap,
    jobs: jobs.map(j => ({ id: j._slug, t: esc(j.title), d: esc(j.department), lv: lvMap[j.level] ? j.level : 'sch', c: j.category || 'teach', ty: esc(j.type), st: esc(j.start), nw: !!j.is_new, s: esc(j.summary), r: (j.responsibilities || []).filter(Boolean).map(esc), q: (j.requirements || []).filter(Boolean).map(esc) })),
    why: ((P.why || {}).items || []).map(w => ({ i: esc(w.icon), t: esc(w.title), x: esc(w.text), c: w.color || '#7D7062', y: !!w.light })),
    pr: ((P.process || {}).steps || []).map(p => ({ t: esc(p.title), x: esc(p.text), w: esc(p.when) })),
    vo: ((P.voices || {}).items || []).map(v => ({ q: esc(quote(v.quote)), n: esc(v.name), r: esc(v.role), c: v.color || '#7D7062', img: img(v.image) })),
    pcolors: LV.map(l => l.light_bg ? l.color_dark : l.color),
    privacyUrl: '',
  };
}

/* ---------------- level page ---------------- */
function levelStyle(l) {
  return `:root{--lc:${l.color};--lc-d:${l.color_dark};--lc-dd:${l.color_deep};--lc-t:${l.color_tint};--lc-l:${l.color_soft};--p1:${l.ph1};--p2:${l.ph2}}`;
}
function level(l, L, tv) {
  /* homepage "Parent videos" with a video link; this level's cards first */
  const hv = (tv || []).filter(v => String(v.video || '').trim())
    .sort((a, b) => (a.level === l.key ? 0 : 1) - (b.level === l.key ? 0 : 1))
    .map(v => { const yt = ytInfo(v.video); const lv = L.LV.find(x => x.key === v.level);
      return { n: esc(v.name), r: esc(v.role), q: esc(quote(v.quote)), len: esc(v.length), video: U.url(v.video, ''), img: img(v.image),
        yt: yt && !v.image ? yt.id : '', short: !!(yt && yt.short), lc: lv ? lv.color : '' }; });
  return {
    day: ((l.day || {}).items || []).map(d => ({ tm: esc(d.time), t: esc(d.title), x: esc(d.text) })),
    pil: ((l.programme || {}).items || []).map(p => ({ t: esc(p.title), x: esc(p.text), tone: p.tone || 't3', img: img(p.image) })),
    ages: ((l.groups || {}).items || []).map(a => ({ tab: esc(a.tab), t: esc(a.title), x: esc(a.text), b: (a.bullets || []).filter(Boolean).map(esc) })),
    pv: hv.length ? hv : ((l.parents || {}).videos || []).map(v => ({ n: esc(v.name), r: esc(v.role), q: esc(quote(v.quote)), len: esc(v.length), video: U.url(v.video, ''), img: img(v.image) })),
    faq: ((l.faq || {}).items || []).map(f => ({ q: esc(f.q), a: esc(f.a) })),
    others: L.LV.filter(x => x.key !== l.key).map(x => ({ letter: esc(x.letter), name: esc(x.name), age: esc(x.age_label), color: x.color, y: !!x.light_bg, url: '/' + x._slug })),
  };
}

module.exports = { ytInfo, home, ourSchool, academics, news, newsDetail, events, ics, admissions, parents, gallery, contact, careers, level, levelStyle, todayStr };
