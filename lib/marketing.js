'use strict';
/* Digital marketing (v1.24)
   1. tags: Google Tag Manager, GA4 (gtag), Google Ads, Meta Pixel, Microsoft Clarity, Yandex Metrica, TikTok, LinkedIn,
      Search Console / Bing verification — all from Settings → Digital marketing, with Google Consent Mode v2 (KVKK)
   2. first-party, cookieless, aggregated counting (mk_hits): page views, sessions by channel, events — so the
      reports work even before Google is connected (no IP, no personal data is stored)
   3. reading data back: GA4 Data API + Search Console API (Google service account) and Meta ad spend (Graph API),
      cached for 6 hours, merged with CRM requests and enrolments */
const crypto = require('crypto');
const db = require('./db');
const store = require('./store');

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = (v, re) => { const x = String(v || '').trim(); return re.test(x) ? x : ''; };

/* ---------------- settings ---------------- */
const CONSENT_TXT = {
  en: { title: 'Your cookie choices', text: 'We use cookies to understand how our site is used and to show relevant adverts. You can accept all, keep only the necessary ones, or choose.', accept: 'Accept all', reject: 'Necessary only', settings: 'Settings', save: 'Save my choice', necessary: 'Necessary (always on)', analytics: 'Analytics', marketing: 'Marketing', policy_label: 'Cookie policy' },
  tr: { title: 'Çerez tercihleriniz', text: 'Sitemizin nasıl kullanıldığını anlamak ve size uygun reklamlar göstermek için çerez kullanıyoruz. Tümünü kabul edebilir, yalnızca gerekli olanları bırakabilir ya da seçebilirsiniz.', accept: 'Tümünü kabul et', reject: 'Yalnızca gerekli', settings: 'Ayarlar', save: 'Seçimimi kaydet', necessary: 'Zorunlu (her zaman açık)', analytics: 'Analitik', marketing: 'Pazarlama', policy_label: 'Çerez politikası' },
  ru: { title: 'Настройки cookie', text: 'Мы используем cookie, чтобы понимать, как работает сайт, и показывать подходящую рекламу. Вы можете принять все, оставить только необходимые или выбрать сами.', accept: 'Принять все', reject: 'Только необходимые', settings: 'Настроить', save: 'Сохранить выбор', necessary: 'Необходимые (всегда включены)', analytics: 'Аналитика', marketing: 'Маркетинг', policy_label: 'Политика cookie' },
  uk: { title: 'Налаштування cookie', text: 'Ми використовуємо cookie, щоб розуміти, як працює сайт, і показувати доречну рекламу. Ви можете прийняти всі, залишити лише необхідні або обрати самі.', accept: 'Прийняти всі', reject: 'Лише необхідні', settings: 'Налаштувати', save: 'Зберегти вибір', necessary: 'Необхідні (завжди увімкнені)', analytics: 'Аналітика', marketing: 'Маркетинг', policy_label: 'Політика cookie' },
};
async function settings() {
  const s = await store.getSetting('marketing');
  const T = s.tags || {};
  return {
    raw: s,
    gtm: clean(T.gtm_id, /^GTM-[A-Z0-9]{4,12}$/i).toUpperCase(),
    ga4: clean(T.ga4_id, /^G-[A-Z0-9]{4,16}$/i).toUpperCase(),
    pixel: clean(T.meta_pixel, /^\d{6,20}$/),
    ads: clean(T.ads_id, /^AW-\d{5,15}$/i).toUpperCase(),
    adsLead: clean(T.ads_lead_label, /^[\w-]{3,40}$/), adsOd: clean(T.ads_od_label, /^[\w-]{3,40}$/),
    clarity: clean(T.clarity_id, /^[a-z0-9]{6,16}$/i), yandex: clean(T.yandex_id, /^\d{5,12}$/),
    tiktok: clean(T.tiktok_id, /^[A-Z0-9]{10,30}$/i), linkedin: clean(T.linkedin_id, /^\d{4,12}$/),
    gsc: clean(T.gsc_verification, /^[\w-]{10,80}$/), bing: clean(T.bing_verification, /^[A-F0-9]{16,40}$/i),
    consent: s.consent || {}, consentOn: (s.consent || {}).on !== false,
    data: s.data || {}, googleSa: s.google_sa || '', metaToken: s.meta_token || '',
  };
}
/* <head> code — consent defaults first, then GTM / gtag; everything else is loaded by /js/mk.js after consent */
function headHtml(M, o = {}) {
  const lang = CONSENT_TXT[o.lang] ? o.lang : 'en';
  const C = Object.assign({}, CONSENT_TXT[lang], lang === 'en' ? Object.fromEntries(Object.entries(M.consent).filter(([k, v]) => v && typeof v === 'string')) : {});
  const gtagIds = [M.ga4, M.ads, o.gtag].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i);
  const cfg = { gtm: M.gtm, ga4: M.ga4, ads: M.ads, adsLead: M.adsLead ? M.ads + '/' + M.adsLead : '', adsOd: M.adsOd ? M.ads + '/' + M.adsOd : '', conv: o.conv || '',
    pixels: [M.pixel, o.pixel].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i), clarity: M.clarity, yandex: M.yandex, tiktok: M.tiktok, linkedin: M.linkedin,
    consent: M.consentOn, gtag: gtagIds.length > 0, lang, txt: C, policy: M.consent.policy_url || o.policy || '/privacy', lp: o.lp || '' };
  let h = '';
  if (M.gsc) h += `<meta name="google-site-verification" content="${esc(M.gsc)}">\n`;
  if (M.bing) h += `<meta name="msvalidate.01" content="${esc(M.bing)}">\n`;
  const any = cfg.gtm || gtagIds.length || cfg.pixels.length || cfg.clarity || cfg.yandex || cfg.tiktok || cfg.linkedin;
  h += `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.AISA_MK=${JSON.stringify(cfg).replace(/</g, '\\u003c')};`;
  if (any) {
    h += M.consentOn
      ? "gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',functionality_storage:'granted',security_storage:'granted',wait_for_update:500});gtag('set','ads_data_redaction',true);gtag('set','url_passthrough',true);(function(){try{var c=JSON.parse(localStorage.getItem('aisa_consent')||'null');if(c){gtag('consent','update',{analytics_storage:c.a?'granted':'denied',ad_storage:c.m?'granted':'denied',ad_user_data:c.m?'granted':'denied',ad_personalization:c.m?'granted':'denied'});}}catch(e){}})();"
      : "gtag('consent','default',{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted',analytics_storage:'granted'});";
  }
  h += '</script>\n';
  if (cfg.gtm) h += `<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${cfg.gtm}');</script>\n`;
  if (gtagIds.length) h += `<script async src="https://www.googletagmanager.com/gtag/js?id=${gtagIds[0]}"></script>\n<script>gtag('js',new Date());${gtagIds.map(i => `gtag('config','${i}');`).join('')}</script>\n`;
  return h;
}
function bodyHtml(M) {
  return M.gtm ? `<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${M.gtm}" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>` : '';
}

/* ---------------- first-party counting ---------------- */
const KINDS = ['page_view', 'session_start', 'form_start', 'generate_lead', 'whatsapp_click', 'phone_click', 'email_click', 'ai_question', 'video_play', 'add_to_calendar', 'file_download', 'scroll_75', 'consent_accept', 'consent_reject'];
const CHANNELS = ['direct', 'organic', 'paid_search', 'paid_social', 'social', 'ai', 'email', 'referral'];
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|whatsapp|telegram|curl|wget|python|axios|node-fetch/i;
async function hit(b, req) {
  const ua = String(req.get('user-agent') || '');
  if (!ua || BOT.test(ua)) return;
  const kind = KINDS.includes(b.k) ? b.k : null; if (!kind) return;
  const s = (v, n, re) => { const x = String(v == null ? '' : v).slice(0, n); return re ? (re.test(x) ? x : '') : x; };
  const path = s(String(b.p || '/').split('?')[0].split('#')[0], 190, /^\/[\w\-./%~]*$/) || '/';
  const row = [kind, path, CHANNELS.includes(b.c) ? b.c : 'direct', ['mobile', 'tablet', 'desktop'].includes(b.d) ? b.d : 'desktop',
    s(b.l, 8).toLowerCase().replace(/[^a-z-]/g, '').slice(0, 5), s(b.s, 80).toLowerCase().replace(/[^\w.\-:/ ]/g, ''), s(b.g, 80).replace(/[^\w.\-:/ ]/g, '')];
  await db.q('INSERT INTO mk_hits (day, kind, path, channel, device, lang, src, campaign, n) VALUES (CURDATE(),?,?,?,?,?,?,?,1) ON DUPLICATE KEY UPDATE n=n+1', row);
}

/* ---------------- Meta Conversions API (server-side Lead, deduplicated with the browser event id) ---------------- */
const sha = v => crypto.createHash('sha256').update(String(v || '').trim().toLowerCase()).digest('hex');
async function capi(req, mk, { event = 'Lead', email = '', phone = '', url = '' } = {}) {
  try {
    if (!mk || !mk.m || !mk.eid) return;
    const M = await settings(); if (!M.pixel || !M.metaToken) return;
    const ph = String(phone || '').replace(/\D/g, '').replace(/^0(?=5)/, '90');
    const user = { client_ip_address: String(req.ip || ''), client_user_agent: String(req.get('user-agent') || '').slice(0, 400) };
    if (email) user.em = [sha(email)]; if (ph) user.ph = [sha(ph)];
    if (/^fb\.\d\.\d+\.\S+$/.test(mk.fbp || '')) user.fbp = mk.fbp; if (/^fb\.\d\.\d+\.\S+$/.test(mk.fbc || '')) user.fbc = mk.fbc;
    const body = { data: [{ event_name: event, event_time: Math.floor(Date.now() / 1000), event_id: String(mk.eid).slice(0, 60), action_source: 'website', event_source_url: String(url || mk.u || '').slice(0, 500), user_data: user }] };
    const r = await fetch(`https://graph.facebook.com/v21.0/${M.pixel}/events?access_token=${encodeURIComponent(M.metaToken)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
    if (!r.ok) console.error('[capi]', r.status, (await r.text()).slice(0, 200));
  } catch (e) { console.error('[capi]', e.message); }
}
/* attribution captured by /js/mk.js is copied into the request's data (only fields the form did not set) */
function attribution(mk) {
  const o = {}; if (!mk || typeof mk !== 'object') return o;
  const s = (v, n) => String(v == null ? '' : v).replace(/[<>"']/g, '').slice(0, n);
  ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(k => { if (mk[k]) o[k] = s(mk[k], 120); });
  if (mk.gclid) o.gclid = s(mk.gclid, 120); if (mk.fbclid) o.fbclid = s(mk.fbclid, 120);
  if (CHANNELS.includes(mk.c)) o.channel = mk.c; if (mk.r) o.first_referrer = s(mk.r, 200); if (mk.lp) o.first_page = s(mk.lp, 190);
  return o;
}

/* ---------------- Google APIs (service account) ---------------- */
async function cacheGet(k, maxAge) { const r = await db.one('SELECT v, at FROM mk_cache WHERE k=?', [k]); if (!r) return null; if (Date.now() - new Date(r.at).getTime() > maxAge) return null; try { return JSON.parse(r.v); } catch (e) { return null; } }
async function cacheSet(k, v) { await db.q('INSERT INTO mk_cache (k, v, at) VALUES (?,?,NOW()) ON DUPLICATE KEY UPDATE v=VALUES(v), at=NOW()', [k, JSON.stringify(v)]); }
let tok = null;
/* network errors in plain words (e.g. the hosting blocks outgoing connections) */
async function fetchOrExplain(url, opt) {
  try { return await fetch(url, opt); } catch (e) { throw new Error('Sunucu Google\'a bağlanamadı (' + (e.cause && e.cause.code || e.message) + '). Hosting firmasından dışarıya HTTPS (443) bağlantısına izin vermesini isteyin.'); }
}
async function googleToken(saJson) {
  if (tok && tok.exp > Date.now() + 60000 && tok.key === saJson.slice(0, 80)) return tok.t;
  let sa; try { sa = JSON.parse(saJson); } catch (e) { throw new Error('Servis hesabı anahtarı geçerli bir JSON değil. Google Cloud\'dan indirdiğiniz .json dosyasının tüm içeriğini yapıştırın.'); }
  if (!sa.client_email || !sa.private_key) throw new Error('JSON anahtarında client_email / private_key yok.');
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: 'RS256', typ: 'JWT' }), claim = b64({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/analytics.readonly https://www.googleapis.com/auth/webmasters.readonly', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const sig = crypto.createSign('RSA-SHA256').update(head + '.' + claim).sign(sa.private_key.replace(/\\n/g, '\n'), 'base64url');
  const r = await fetchOrExplain('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + head + '.' + claim + '.' + sig, signal: AbortSignal.timeout(15000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error('Google giriş yapılamadı: ' + (j.error_description || j.error || r.status));
  tok = { t: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000, key: saJson.slice(0, 80), email: sa.client_email };
  return tok.t;
}
function saEmail(saJson) { try { return JSON.parse(saJson).client_email || ''; } catch (e) { return ''; } }
async function gapi(url, body, token) {
  const r = await fetchOrExplain(url, { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const m = (j.error && j.error.message) || r.status; throw new Error(String(m)); }
  return j;
}
const ymd = d => d.toISOString().slice(0, 10);
function rangeOf(days) { const end = new Date(); const start = new Date(Date.now() - (days - 1) * 864e5); const pend = new Date(start.getTime() - 864e5); const pstart = new Date(pend.getTime() - (days - 1) * 864e5); return { start: ymd(start), end: ymd(end), pstart: ymd(pstart), pend: ymd(pend), days }; }
const rows = rep => (rep && rep.rows || []).map(r => ({ d: (r.dimensionValues || []).map(x => x.value), m: (r.metricValues || []).map(x => +x.value || 0) }));

async function ga4(M, R) {
  const prop = String(M.data.ga4_property || '').replace(/\D/g, ''); if (!prop || !M.googleSa) return null;
  const token = await googleToken(M.googleSa);
  const dr = [{ startDate: R.start, endDate: R.end }], dr2 = [{ startDate: R.start, endDate: R.end, name: 'cur' }, { startDate: R.pstart, endDate: R.pend, name: 'prev' }];
  const rep = (dims, mets, o = {}) => Object.assign({ dateRanges: o.prev ? dr2 : dr, dimensions: dims.map(name => ({ name })), metrics: mets.map(name => ({ name })), limit: o.limit || 50 }, o.order ? { orderBys: [{ metric: { metricName: o.order }, desc: true }] } : {});
  const base = `https://analyticsdata.googleapis.com/v1beta/properties/${prop}:batchRunReports`;
  const a = await gapi(base, { requests: [
    rep([], ['activeUsers', 'sessions', 'averageSessionDuration', 'screenPageViews', 'engagementRate'], { prev: true }),
    rep(['date'], ['sessions', 'activeUsers'], { limit: 400 }),
    rep(['sessionDefaultChannelGroup'], ['sessions'], { order: 'sessions' }),
    rep(['pagePath'], ['screenPageViews', 'userEngagementDuration'], { order: 'screenPageViews', limit: 12 }),
    rep(['deviceCategory'], ['sessions'], { order: 'sessions' }),
  ] }, token);
  const b = await gapi(base, { requests: [
    rep(['language'], ['sessions'], { order: 'sessions', limit: 8 }),
    rep(['sessionSource'], ['sessions'], { order: 'sessions', limit: 100 }),
    rep(['sessionCampaignName'], ['sessions'], { order: 'sessions', limit: 50 }),
    rep(['eventName'], ['eventCount'], { order: 'eventCount', limit: 50 }),
  ] }, token);
  const [tot, daily, ch, pages, dev] = a.reports; const [lang, src, camp, ev] = b.reports;
  const T = { cur: [0, 0, 0, 0, 0], prev: [0, 0, 0, 0, 0] };
  rows(tot).forEach(r => { T[r.d[0] === 'prev' ? 'prev' : 'cur'] = r.m; });
  return { totals: T, daily: rows(daily).map(r => ({ day: r.d[0].replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3'), s: r.m[0], u: r.m[1] })).sort((x, y) => x.day.localeCompare(y.day)),
    channels: rows(ch).map(r => ({ k: r.d[0], n: r.m[0] })), pages: rows(pages).map(r => ({ p: r.d[0], v: r.m[0], t: r.m[0] ? r.m[1] / r.m[0] : 0 })),
    devices: rows(dev).map(r => ({ k: r.d[0], n: r.m[0] })), langs: rows(lang).map(r => ({ k: r.d[0], n: r.m[0] })), sources: rows(src).map(r => ({ k: r.d[0], n: r.m[0] })),
    campaigns: rows(camp).map(r => ({ k: r.d[0], n: r.m[0] })), events: rows(ev).map(r => ({ k: r.d[0], n: r.m[0] })) };
}
async function gsc(M, R) {
  const site = String(M.data.gsc_site || '').trim(); if (!site || !M.googleSa) return null;
  const token = await googleToken(M.googleSa);
  const url = `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`;
  /* Search Console data lags ~2 days */
  const q = (start, end, dims, n) => gapi(url, { startDate: start, endDate: end, dimensions: dims, rowLimit: n, dataState: 'all' }, token);
  const [tot, ptot, qs, pg] = await Promise.all([q(R.start, R.end, [], 1), q(R.pstart, R.pend, [], 1), q(R.start, R.end, ['query'], 200), q(R.start, R.end, ['page'], 20)]);
  const t = x => { const r = (x.rows || [])[0] || {}; return { clicks: r.clicks || 0, imp: r.impressions || 0, ctr: r.ctr || 0, pos: r.position || 0 }; };
  const m = x => (x.rows || []).map(r => ({ k: r.keys[0], clicks: r.clicks, imp: r.impressions, ctr: r.ctr, pos: r.position }));
  return { cur: t(tot), prev: t(ptot), queries: m(qs), pages: m(pg) };
}
async function meta(M, R) {
  const acc = String(M.data.meta_ad_account || '').trim().replace(/^(?!act_)/, 'act_'); if (!/^act_\d{5,25}$/.test(acc) || !M.metaToken) return null;
  const u = `https://graph.facebook.com/v21.0/${acc}/insights?level=campaign&fields=campaign_name,spend,clicks,impressions,actions&time_range=${encodeURIComponent(JSON.stringify({ since: R.start, until: R.end }))}&limit=100&access_token=${encodeURIComponent(M.metaToken)}`;
  const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('Meta: ' + ((j.error && j.error.message) || r.status));
  return (j.data || []).map(x => ({ name: x.campaign_name, spend: +x.spend || 0, clicks: +x.clicks || 0, imp: +x.impressions || 0, leads: ((x.actions || []).find(a => /lead/.test(a.action_type)) || {}).value | 0 }));
}
/* external data, cached 6 h per range; errors are returned, never thrown */
async function external(days, force) {
  const M = await settings(); const R = rangeOf(days); const key = 'ext:' + days;
  if (!force) { const c = await cacheGet(key, 6 * 3600e3); if (c) return c; }
  const out = { at: new Date().toISOString(), ga4: null, gsc: null, meta: null, errors: {} };
  await Promise.all([
    ga4(M, R).then(v => { out.ga4 = v; }).catch(e => { out.errors.ga4 = e.message; }),
    gsc(M, R).then(v => { out.gsc = v; }).catch(e => { out.errors.gsc = e.message; }),
    meta(M, R).then(v => { out.meta = v; }).catch(e => { out.errors.meta = e.message; }),
  ]);
  if (out.ga4 || out.gsc || out.meta || Object.keys(out.errors).length) await cacheSet(key, out);
  return out;
}

module.exports = { settings, headHtml, bodyHtml, hit, capi, attribution, external, rangeOf, saEmail, googleToken, KINDS, CHANNELS, CONSENT_TXT };
