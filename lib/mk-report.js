'use strict';
/* Builds the data for Admin → Digital marketing: GA4 / Search Console / Meta when connected,
   otherwise the site's own anonymous counts (mk_hits) — always merged with CRM requests and enrolments. */
const db = require('./db');
const store = require('./store');
const MKT = require('./marketing');

const CH = {
  organic: ['Organik arama (Google vb.)', '#53B8EA'], paid_social: ['Ücretli sosyal (Instagram / Facebook)', '#8A1531'], social: ['Sosyal medya (organik)', '#D9465C'],
  paid_search: ['Ücretli arama (Google Ads)', '#FDC821'], direct: ['Doğrudan', '#26211D'], referral: ['Yönlendirme (diğer siteler)', '#40A54A'],
  ai: ['Yapay zeka asistanları', '#6d5fa6'], email: ['E-posta', '#A99D90'],
};
const GA_CH = { 'Organic Search': 'organic', 'Paid Social': 'paid_social', 'Organic Social': 'social', 'Paid Search': 'paid_search', 'Direct': 'direct', 'Referral': 'referral', 'Email': 'email', 'Organic Video': 'social', 'Paid Video': 'paid_social', 'Cross-network': 'paid_search', 'Paid Other': 'paid_social', 'Display': 'paid_search', 'Unassigned': 'direct', 'Organic Shopping': 'organic' };
const AI_RE = /chatgpt|openai|perplexity|gemini|bard|copilot|claude|you\.com|deepseek|poe\.com/i;
const EV = { generate_lead: 'Talep gönderildi (tüm formlar)', form_start: 'Form doldurmaya başladı', whatsapp_click: 'WhatsApp\'a tıklama', phone_click: 'Telefona tıklama', email_click: 'E-postaya tıklama', ai_question: 'Yapay zekaya soru', video_play: 'Video izleme', add_to_calendar: 'Takvime ekleme', file_download: 'Dosya indirme', scroll_75: 'Yazının %75\'ini okudu (blog / haber)', consent_accept: 'Çerezlere izin verdi', consent_reject: 'Çerezleri reddetti' };
const EV_TO = { generate_lead: 'GA4 · Meta Lead · Google Ads dönüşüm', whatsapp_click: 'GA4 · Meta Contact', phone_click: 'GA4 · Meta Contact', form_start: 'GA4', ai_question: 'GA4', video_play: 'GA4', add_to_calendar: 'GA4', file_download: 'GA4', scroll_75: 'GA4', email_click: 'GA4', consent_accept: 'Consent Mode', consent_reject: 'Consent Mode' };
const PLAT = s => { s = String(s || '').toLowerCase(); return /insta/.test(s) ? ['Instagram', '#8A1531'] : /face|fb|meta/.test(s) ? ['Facebook', '#53B8EA'] : /google|adwords|gads/.test(s) ? ['Google Ads', '#FDC821'] : /tiktok/.test(s) ? ['TikTok', '#26211D'] : /yandex/.test(s) ? ['Yandex', '#D9465C'] : /linkedin/.test(s) ? ['LinkedIn', '#0a66c2'] : /mail|newsletter/.test(s) ? ['E-posta', '#A99D90'] : s ? [s, '#A99D90'] : ['—', '#A99D90']; };
const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '');
const pct = (a, b) => b ? (a - b) / b * 100 : (a ? 100 : 0);
const parse = v => { try { return JSON.parse(v || '{}') || {}; } catch (e) { return {}; } };

async function crm(R) {
  const rows = await db.q("SELECT id, type, ref, created_at, data FROM submissions WHERE type IN ('application','contact') AND created_at >= ? AND created_at < ? + INTERVAL 1 DAY", [R.pstart, R.end]);
  let od = []; try { od = await db.q('SELECT id, created_at, status, meta FROM openday_regs WHERE created_at >= ? AND created_at < ? + INTERVAL 1 DAY', [R.pstart, R.end]); } catch (e) { od = []; }
  const list = rows.map(r => { const d = parse(r.data); return { day: ymd(r.created_at), kind: r.type === 'contact' ? 'contact' : d.source === 'landing' ? (d.request === 'price' ? 'price' : 'landing') : 'application', stage: d.stage || 'new', a: d }; })
    .concat(od.map(r => ({ day: ymd(r.created_at), kind: 'openday', stage: r.status === 'attended' ? 'visit' : 'new', a: parse(r.meta) })));
  return list;
}
const ymd = d => { const x = d instanceof Date ? d : new Date(d); return new Date(x.getTime() - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const VISITED = ['visit', 'assessment', 'offered', 'enrolled'];
function srcLabel(a) {
  const ch = a.channel || (a.utm_medium && /cpc|ppc/.test(a.utm_medium) ? 'paid_search' : a.utm_source ? 'paid_social' : '');
  if (a.utm_campaign) return [PLAT(a.utm_source)[0] + ' · ' + a.utm_campaign, PLAT(a.utm_source)[1]];
  if (a.landing && a.utm_source) return [PLAT(a.utm_source)[0] + ' · /' + a.landing, PLAT(a.utm_source)[1]];
  if (ch && CH[ch]) return [CH[ch][0].replace(/ \(.*\)/, '') + (a.landing ? ' · /' + a.landing : ''), CH[ch][1]];
  if (a.landing) return ['Landing · /' + a.landing, '#A99D90'];
  return ['Bilinmiyor (eski kayıt / doğrudan)', '#B9AEA2'];
}

async function hits(R) {
  const q = (sql, a = []) => db.q(sql, a);
  const cur = [R.start, R.end], prev = [R.pstart, R.pend];
  const sum = async (kind, r) => +((await db.one('SELECT COALESCE(SUM(n),0) n FROM mk_hits WHERE kind=? AND day BETWEEN ? AND ?', [kind].concat(r))).n);
  return {
    sessions: await sum('session_start', cur), sessionsPrev: await sum('session_start', prev), views: await sum('page_view', cur),
    daily: await q("SELECT day, SUM(n) n FROM mk_hits WHERE kind='session_start' AND day BETWEEN ? AND ? GROUP BY day", cur),
    channels: await q("SELECT channel k, SUM(n) n FROM mk_hits WHERE kind='session_start' AND day BETWEEN ? AND ? GROUP BY channel ORDER BY n DESC", cur),
    pages: await q("SELECT path p, SUM(n) v FROM mk_hits WHERE kind='page_view' AND day BETWEEN ? AND ? GROUP BY path ORDER BY v DESC LIMIT 12", cur),
    devices: await q("SELECT device k, SUM(n) n FROM mk_hits WHERE kind='session_start' AND day BETWEEN ? AND ? GROUP BY device ORDER BY n DESC", cur),
    langs: await q("SELECT lang k, SUM(n) n FROM mk_hits WHERE kind='session_start' AND day BETWEEN ? AND ? AND lang<>'' GROUP BY lang ORDER BY n DESC LIMIT 8", cur),
    events: await q("SELECT kind k, SUM(n) n FROM mk_hits WHERE kind NOT IN ('page_view','session_start') AND day BETWEEN ? AND ? GROUP BY kind ORDER BY n DESC", cur),
    campaigns: await q("SELECT campaign k, MAX(src) s, SUM(n) n FROM mk_hits WHERE kind='session_start' AND campaign<>'' AND day BETWEEN ? AND ? GROUP BY campaign ORDER BY n DESC LIMIT 50", cur),
    ai: await q("SELECT src k, SUM(n) n FROM mk_hits WHERE kind='session_start' AND channel='ai' AND day BETWEEN ? AND ? GROUP BY src ORDER BY n DESC LIMIT 10", cur),
    keyViews: +((await db.one("SELECT COALESCE(SUM(n),0) n FROM mk_hits WHERE kind='page_view' AND (path LIKE '/invite%' OR path LIKE '/admissions%' OR path LIKE '/open-day%' OR path LIKE '/apply%' OR path LIKE '/contact%') AND day BETWEEN ? AND ?", cur)).n),
    formStart: await sum('form_start', cur),
  };
}

async function build(days, opt = {}) {
  const R = MKT.rangeOf(days);
  const M = await MKT.settings();
  const [ext, H, list] = await Promise.all([opt.noExternal ? { errors: {} } : MKT.external(days, opt.force), hits(R), crm(R)]);
  const G = ext.ga4, SC = ext.gsc, META = ext.meta;
  const inCur = x => x.day >= R.start && x.day <= R.end;
  const cur = list.filter(inCur), prev = list.filter(x => !inCur(x));
  const leads = cur.length, leadsPrev = prev.length;
  const enrolled = cur.filter(x => x.stage === 'enrolled').length, enrolledPrev = prev.filter(x => x.stage === 'enrolled').length;
  const visited = cur.filter(x => VISITED.includes(x.stage)).length;

  /* traffic: GA4 when connected, otherwise first-party */
  const src = G ? 'ga4' : 'site';
  const sessions = G ? G.totals.cur[1] : H.sessions, sessionsPrev = G ? G.totals.prev[1] : H.sessionsPrev;
  const visitors = G ? G.totals.cur[0] : H.sessions, visitorsPrev = G ? G.totals.prev[0] : H.sessionsPrev;
  const dur = G ? G.totals.cur[2] : null, durPrev = G ? G.totals.prev[2] : null;
  const dayKeys = []; for (let t = new Date(R.start + 'T12:00:00Z'); ymd(t) <= R.end; t = new Date(t.getTime() + 864e5)) dayKeys.push(t.toISOString().slice(0, 10));
  const sMap = {}; (G ? G.daily.map(x => [x.day, x.s]) : H.daily.map(x => [ymd(x.day), +x.n])).forEach(([d, n]) => { sMap[d] = (sMap[d] || 0) + n; });
  const lMap = {}; cur.forEach(x => { lMap[x.day] = (lMap[x.day] || 0) + 1; });
  const daily = dayKeys.map(d => ({ day: d, s: sMap[d] || 0, l: lMap[d] || 0 }));

  let channels;
  if (G) {
    const m = {}; G.channels.forEach(c => { const k = GA_CH[c.k] || 'referral'; m[k] = (m[k] || 0) + c.n; });
    const aiN = G.sources.filter(s => AI_RE.test(s.k)).reduce((a, s) => a + s.n, 0);
    if (aiN) { m.ai = aiN; m.referral = Math.max(0, (m.referral || 0) - aiN); }
    channels = Object.entries(m).map(([k, n]) => ({ k, n }));
  } else channels = H.channels.map(c => ({ k: c.k, n: +c.n }));
  channels = channels.filter(c => c.n > 0).sort((a, b) => b.n - a.n).map(c => ({ k: c.k, n: c.n, label: (CH[c.k] || [c.k])[0], color: (CH[c.k] || [0, '#A99D90'])[1] }));

  const pages = G ? G.pages.map(p => ({ p: p.p, v: p.v, t: p.t })) : H.pages.map(p => ({ p: p.p, v: +p.v, t: null }));
  const devices = (G ? G.devices : H.devices.map(x => ({ k: x.k, n: +x.n }))).map(d => ({ k: { mobile: 'Mobil', desktop: 'Masaüstü', tablet: 'Tablet' }[String(d.k).toLowerCase()] || d.k, n: d.n }));
  const LN = { tr: 'Türkçe', en: 'English', ru: 'Русский', uk: 'Українська', de: 'Deutsch', fa: 'فارسی', ar: 'العربية', nl: 'Nederlands', fr: 'Français', pl: 'Polski', kk: 'Қазақ', az: 'Azərbaycan' };
  const langs = (G ? G.langs.map(l => ({ k: l.k, n: l.n })) : H.langs.map(x => ({ k: LN[x.k] || x.k, n: +x.n })));
  const evRows = H.events.map(e => ({ k: e.k, n: +e.n, label: EV[e.k] || e.k, to: EV_TO[e.k] || 'GA4' }));

  /* funnel */
  const funnel = [
    ['Siteye gelen (oturum)', sessions, '#53B8EA'],
    ['Başvuru / landing / iletişim sayfası görüntülemesi', G ? G.pages.filter(p => /^\/(invite|admissions|open-day|apply|contact)/.test(p.p)).reduce((a, p) => a + p.v, 0) : H.keyViews, '#53B8EA'],
    ['Formu doldurmaya başlayan', H.formStart, '#FDC821'],
    ['Talep gönderen', leads, '#FDC821'],
    ['Ziyaret / görüşme aşamasına gelen', visited, '#40A54A'],
    ['Kayıt olan', enrolled, '#8A1531'],
  ].map(([label, n, color], i, a) => { const ref = i === 1 ? null : i === 2 ? a[0][1] : i ? a[i - 1][1] : null; return { label, n, color, rate: ref ? Math.round(n / ref * 100) : null }; });

  /* where requests came from */
  const sm = {}; cur.forEach(x => { const [l, c] = srcLabel(x.a); const o = sm[l] || (sm[l] = { label: l, color: c, leads: 0, visit: 0, enrolled: 0 }); o.leads++; if (VISITED.includes(x.stage)) o.visit++; if (x.stage === 'enrolled') o.enrolled++; });
  const sources = Object.values(sm).sort((a, b) => b.leads - a.leads).slice(0, 10);

  /* campaigns: CRM + sessions + Meta spend */
  const cm = {};
  const C = (name, plat) => { const k = norm(name); return cm[k] || (cm[k] = { name, plat: PLAT(plat), sessions: 0, leads: 0, enrolled: 0, spend: null, clicks: null }); };
  cur.forEach(x => { if (x.a.utm_campaign) { const c = C(x.a.utm_campaign, x.a.utm_source); c.leads++; if (x.stage === 'enrolled') c.enrolled++; } });
  (G ? G.campaigns.filter(c => c.k && !/^\((not set|direct|organic|referral)\)$/.test(c.k)).map(c => ({ k: c.k, s: '', n: c.n })) : H.campaigns).forEach(c => { C(c.k, c.s).sessions += +c.n; });
  (META || []).forEach(m => { const c = C(m.name, 'facebook'); c.spend = (c.spend || 0) + m.spend; c.clicks = (c.clicks || 0) + m.clicks; if (c.plat[0] === '—') c.plat = PLAT('facebook'); });
  const campaigns = Object.values(cm).map(c => Object.assign(c, { cpl: c.spend != null && c.leads ? c.spend / c.leads : null })).sort((a, b) => (b.leads - a.leads) || ((b.spend || 0) - (a.spend || 0)) || (b.sessions - a.sessions)).slice(0, 30);
  const spend = META ? META.reduce((a, m) => a + m.spend, 0) : null;
  const paid = cur.filter(x => /^paid_/.test(x.a.channel || '') || x.a.gclid || (x.a.utm_medium && /cpc|ppc|paid/.test(x.a.utm_medium))).length;
  const paidEnrolled = cur.filter(x => x.stage === 'enrolled' && (/^paid_/.test(x.a.channel || '') || x.a.gclid)).length;

  /* landing pages */
  const lst = await db.q('SELECT slug, SUM(views) v, SUM(leads) l FROM landing_stats WHERE day BETWEEN ? AND ? GROUP BY slug ORDER BY v DESC', [R.start, R.end]);
  const landings = lst.map(r => ({ slug: r.slug, v: +r.v, l: +r.l, conv: +r.v ? +r.l / +r.v * 100 : 0 }));

  /* search */
  let search = null;
  if (SC) {
    const opp = SC.queries.filter(q => q.imp >= 30 && q.pos >= 7 && q.pos <= 30).sort((a, b) => b.imp - a.imp).slice(0, 4);
    search = { cur: SC.cur, prev: SC.prev, queries: SC.queries.slice(0, 15), pages: SC.pages.slice(0, 10), opp };
  }
  const ai = G ? G.sources.filter(s => AI_RE.test(s.k)).slice(0, 8).map(s => ({ k: s.k, n: s.n })) : H.ai.map(x => ({ k: x.k || 'diğer', n: +x.n }));

  /* highlights (plain-language notes) */
  const hl = [];
  if (sessions || sessionsPrev) { const p = pct(sessions, sessionsPrev); hl.push(`Ziyaret önceki ${days} güne göre <b>${p >= 0 ? '%' + Math.round(p) + ' arttı' : '%' + Math.round(-p) + ' azaldı'}</b> (${fmt(sessions)} oturum).`); }
  const top = sources.find(x => !/^Bilinmiyor/.test(x.label));
  if (top && top.leads) hl.push(`En çok talep getiren kaynak <b>${esc(top.label)}</b>: ${top.leads} talep${top.enrolled ? ', ' + top.enrolled + ' kayıt' : ''}.`);
  const lv = landings.filter(l => l.v >= 30);
  if (lv.length >= 2) { const b = lv.reduce((a, x) => x.conv > a.conv ? x : a), w = lv.reduce((a, x) => x.conv < a.conv ? x : a); if (b !== w) hl.push(`Landing sayfalarında en iyi dönüşüm <b>/${esc(b.slug)}</b> (%${b.conv.toFixed(1)}), en düşük <b>/${esc(w.slug)}</b> (%${w.conv.toFixed(1)}).`); }
  const aiN = ai.reduce((a, x) => a + x.n, 0); if (aiN) hl.push(`ChatGPT, Perplexity gibi <b>yapay zeka asistanlarından ${fmt(aiN)} ziyaret</b> geldi.`);
  if (search && search.opp[0]) hl.push(`Google'da <b>"${esc(search.opp[0].k)}"</b> aramasında ${fmt(search.opp[0].imp)} kez göründünüz ama ${search.opp[0].pos.toFixed(1)}. sıradasınız — bu konuda bir blog yazısı sizi ilk sayfaya taşıyabilir.`);
  if (spend && paid) hl.push(`Reklamdan gelen talep başına maliyet <b>₺${fmt(Math.round(spend / paid))}</b>.`);
  if (!G) hl.push('Google Analytics henüz panele bağlı değil: ziyaret, kanal ve sayfa rakamları sitenin kendi anonim sayımlarından geliyor. Bağlandığında GA4 verileri kullanılır.');

  return { R, days, src, at: ext.at, errors: ext.errors || {}, connected: { ga4: !!G, gsc: !!SC, meta: !!META },
    kpi: { visitors, visitorsPrev, sessions, sessionsPrev, leads, leadsPrev, conv: sessions ? leads / sessions * 100 : 0, convPrev: sessionsPrev ? leadsPrev / sessionsPrev * 100 : 0, enrolled, enrolledPrev, dur, durPrev },
    daily, channels, funnel, sources, pages, devices, langs, events: evRows, campaigns, spend, paid, paidEnrolled, landings, search, ai, highlights: hl,
    M: { gtm: M.gtm, ga4: M.ga4, pixel: M.pixel, ads: M.ads, adsLead: M.adsLead, adsOd: M.adsOd, clarity: M.clarity, yandex: M.yandex, tiktok: M.tiktok, linkedin: M.linkedin, gsc: M.gsc, bing: M.bing, consentOn: M.consentOn,
      ga4Property: M.data.ga4_property || '', gscSite: M.data.gsc_site || '', metaAccount: M.data.meta_ad_account || '', sa: MKT.saEmail(M.googleSa), hasSa: !!M.googleSa, hasMetaToken: !!M.metaToken } };
}
const fmt = n => Math.round(+n || 0).toLocaleString('tr-TR');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

module.exports = { build, CH, pct };
