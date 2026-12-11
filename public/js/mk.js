/* AISA digital marketing (v1.24): KVKK cookie consent + Google Consent Mode v2, consent-aware loading of
   Meta / Clarity / Yandex / TikTok / LinkedIn, automatic event tracking (leads, WhatsApp, phone, video, AI, …)
   to dataLayer (GTM) / GA4 / Google Ads / Meta, and first-party anonymous counts for the admin reports. */
(function () {
  'use strict';
  var C = window.AISA_MK || {}; var T = C.txt || {};
  var W = window, D = document, LS = W.localStorage, SS = W.sessionStorage;
  var get = function (s, k) { try { return JSON.parse(s.getItem(k) || 'null'); } catch (e) { return null; } };
  var put = function (s, k, v) { try { s.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var rnd = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 9); };

  /* ---------------- consent ---------------- */
  var choice = C.consent ? get(LS, 'aisa_consent') : { a: 1, m: 1 };
  var can = function (k) { return !!(choice && choice[k]); };
  function setConsent(a, m) {
    choice = { a: a ? 1 : 0, m: m ? 1 : 0, t: Date.now() }; put(LS, 'aisa_consent', choice);
    W.gtag && gtag('consent', 'update', { analytics_storage: a ? 'granted' : 'denied', ad_storage: m ? 'granted' : 'denied', ad_user_data: m ? 'granted' : 'denied', ad_personalization: m ? 'granted' : 'denied' });
    W.dataLayer.push({ event: 'consent_update', consent_analytics: !!a, consent_marketing: !!m });
    hit(a || m ? 'consent_accept' : 'consent_reject', { s: (a ? 'a' : '') + (m ? 'm' : '') });
    load();
  }
  function script(src, attrs) { var s = D.createElement('script'); s.async = true; s.src = src; if (attrs) for (var k in attrs) s.setAttribute(k, attrs[k]); D.head.appendChild(s); return s; }
  var loaded = {};
  function load() {
    if (can('a')) {
      if (C.clarity && !loaded.cl) { loaded.cl = 1; (function (c, l, a, r, i) { c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); }; script('https://www.clarity.ms/tag/' + i); })(W, D, 'clarity', 'script', C.clarity); }
      if (C.yandex && !loaded.ya) { loaded.ya = 1; W.ym = W.ym || function () { (W.ym.a = W.ym.a || []).push(arguments); }; W.ym.l = +new Date(); script('https://mc.yandex.ru/metrika/tag.js'); W.ym(+C.yandex, 'init', { clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: false }); }
    }
    if (can('m')) {
      if (C.pixels && C.pixels.length && !loaded.fb) {
        loaded.fb = 1;
        !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(W, D, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
        C.pixels.forEach(function (id) { fbq('init', id); }); fbq('track', 'PageView');
      }
      if (C.tiktok && !loaded.tt) {
        loaded.tt = 1;
        !function (w, d, t) { w.TiktokAnalyticsObject = t; var ttq = w[t] = w[t] || []; ttq.methods = ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie']; ttq.setAndDefer = function (t, e) { t[e] = function () { t.push([e].concat(Array.prototype.slice.call(arguments, 0))); }; }; for (var i = 0; i < ttq.methods.length; i++) ttq.setAndDefer(ttq, ttq.methods[i]); ttq.load = function (e) { var s = d.createElement('script'); s.async = !0; s.src = 'https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=' + e + '&lib=' + t; d.head.appendChild(s); }; ttq.load(C.tiktok); ttq.page(); }(W, D, 'ttq');
      }
      if (C.linkedin && !loaded.li) { loaded.li = 1; W._linkedin_partner_id = C.linkedin; W._linkedin_data_partner_ids = W._linkedin_data_partner_ids || []; W._linkedin_data_partner_ids.push(C.linkedin); W.lintrk = W.lintrk || function (a, b) { (W.lintrk.q = W.lintrk.q || []).push([a, b]); }; script('https://snap.licdn.com/li.lms-analytics/insight.min.js'); }
    }
  }

  /* ---------------- banner ---------------- */
  var css = '.mkc{position:fixed;z-index:9990;left:20px;bottom:20px;width:min(420px,calc(100% - 24px));background:#26211D;color:#fff;border-radius:20px;padding:20px 20px 18px;box-shadow:0 24px 60px rgba(0,0,0,.35);font:14px/1.5 Jost,system-ui,-apple-system,"Segoe UI",sans-serif;transform:translateY(20px);opacity:0;transition:transform .35s,opacity .35s}' +
    '.mkc.on{transform:none;opacity:1}.mkc b{display:block;font-size:16px;font-weight:600;margin-bottom:4px}.mkc p{margin:0;color:#e6ded4;font-size:13.5px}.mkc p a{color:#fff;text-decoration:underline}' +
    '.mkc .bt{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}.mkc button{font:inherit;cursor:pointer;border:0;border-radius:999px;padding:10px 16px;font-size:13.5px;font-weight:600}' +
    '.mkc .y{background:#FDC821;color:#26211D}.mkc .w{background:#fff;color:#26211D}.mkc .l{background:none;color:#fff;text-decoration:underline;padding:10px 6px}' +
    '.mkc .pr{display:none;margin-top:12px;border-top:1px solid rgba(255,255,255,.15)}.mkc.pref .pr{display:block}.mkc label{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.1);font-size:13.5px;cursor:pointer}' +
    '.mkc input{appearance:none;-webkit-appearance:none;width:40px;height:22px;border-radius:22px;background:#6b625a;position:relative;cursor:pointer;flex:none;transition:background .2s}.mkc input::after{content:"";position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:left .2s}.mkc input:checked{background:#40A54A}.mkc input:checked::after{left:21px}.mkc input:disabled{opacity:.55}' +
    '@media (max-width:760px){.mkc{left:12px;right:12px;width:auto;bottom:calc(var(--mkb,0px) + 12px)}}';
  function banner(pref) {
    var old = D.getElementById('mkc'); if (old) old.remove();
    var st = D.getElementById('mkcs'); if (!st) { st = D.createElement('style'); st.id = 'mkcs'; st.textContent = css; D.head.appendChild(st); }
    var el = D.createElement('div'); el.className = 'mkc'; el.id = 'mkc'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', T.title || 'Cookies');
    el.innerHTML = '<b>' + esc(T.title) + '</b><p>' + esc(T.text) + (C.policy ? ' <a href="' + esc(C.policy) + '" target="_blank" rel="noopener">' + esc(T.policy_label || 'Cookie policy') + '</a>' : '') + '</p>' +
      '<div class="pr"><label>' + esc(T.necessary) + '<input type="checkbox" checked disabled></label><label>' + esc(T.analytics) + '<input type="checkbox" id="mkA"' + (choice ? (choice.a ? ' checked' : '') : ' checked') + '></label><label>' + esc(T.marketing) + '<input type="checkbox" id="mkM"' + (choice ? (choice.m ? ' checked' : '') : ' checked') + '></label></div>' +
      '<div class="bt"><button class="y" data-k="all">' + esc(T.accept) + '</button><button class="w" data-k="none">' + esc(T.reject) + '</button><button class="l" data-k="pref">' + esc(T.settings) + '</button></div>';
    D.body.appendChild(el);
    var nav = D.querySelector('.mbn'); if (nav && getComputedStyle(nav).display !== 'none') el.style.setProperty('--mkb', nav.offsetHeight + 'px');
    if (pref) el.classList.add('pref');
    requestAnimationFrame(function () { el.classList.add('on'); });
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; var k = b.getAttribute('data-k');
      if (k === 'pref') { if (!el.classList.contains('pref')) { el.classList.add('pref'); b.textContent = T.save; b.setAttribute('data-k', 'save'); b.className = 'w'; } return; }
      if (k === 'all') setConsent(1, 1); else if (k === 'none') setConsent(0, 0); else setConsent(D.getElementById('mkA').checked, D.getElementById('mkM').checked);
      el.classList.remove('on'); setTimeout(function () { el.remove(); }, 400);
    });
  }
  W.aisaConsent = { open: function () { banner(true); }, get: function () { return choice; } };
  D.addEventListener('click', function (e) { var a = e.target.closest('[data-cookie-settings],a[href="#cookies"],a[href$="#cookie-settings"]'); if (a && C.consent) { e.preventDefault(); banner(true); } });

  /* ---------------- attribution (session + last paid/organic touch, 30 days) ---------------- */
  var qs = new URLSearchParams(location.search);
  var ref = D.referrer && D.referrer.indexOf(location.host) < 0 ? D.referrer : '';
  var rh = ''; try { rh = ref ? new URL(ref).hostname.replace(/^www\./, '') : ''; } catch (e) { rh = ''; }
  function channel() {
    var med = (qs.get('utm_medium') || '').toLowerCase(), src = (qs.get('utm_source') || '').toLowerCase();
    if (qs.get('gclid') || qs.get('gbraid') || qs.get('wbraid') || /^(cpc|ppc|paid_?search|sem)$/.test(med)) return 'paid_search';
    if (/^(paid_?social|paid|cpm|social_?paid|ads?)$/.test(med) || (qs.get('fbclid') && med)) return 'paid_social';
    if (/^(e-?mail|newsletter)$/.test(med)) return 'email';
    if (/chatgpt|openai|perplexity|gemini\.google|bard\.google|copilot|claude\.ai|you\.com|deepseek|poe\.com/.test(rh + ' ' + src)) return 'ai';
    if (/(^|\.)(google|bing|yandex|duckduckgo|yahoo|ecosia|baidu|naver)\./.test(rh)) return 'organic';
    if (/facebook|instagram|fb\.|t\.co$|twitter|x\.com|tiktok|linkedin|youtube|pinterest|vk\.com|telegram|whatsapp/.test(rh + ' ' + src) || qs.get('fbclid')) return 'social';
    if (src) return 'referral';
    return rh ? 'referral' : 'direct';
  }
  var S = get(SS, 'aisa_mk_s'), fresh = false;
  if (!S) {
    fresh = true;
    S = { c: channel(), r: rh, lp: location.pathname, sid: rnd() };
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid'].forEach(function (k) { if (qs.get(k)) S[k] = qs.get(k).slice(0, 120); });
    put(SS, 'aisa_mk_s', S);
    if (S.c !== 'direct') put(LS, 'aisa_attr', Object.assign({ t: Date.now() }, S));
  }
  function attr() { var A = get(LS, 'aisa_attr'); return S.c === 'direct' && A && Date.now() - A.t < 30 * 864e5 ? A : S; }
  var dev = /tablet|ipad/i.test(navigator.userAgent) ? 'tablet' : /mobi|android|iphone/i.test(navigator.userAgent) ? 'mobile' : 'desktop';
  var lang = (D.documentElement.lang || navigator.language || '').slice(0, 2).toLowerCase();

  /* ---------------- first-party anonymous counts ---------------- */
  function hit(k, o) {
    o = o || {};
    var A = attr();
    var body = JSON.stringify({ k: k, p: location.pathname, c: A.c, d: dev, l: lang, s: o.s != null ? o.s : (A.utm_source || A.r || ''), g: o.g != null ? o.g : (A.utm_campaign || '') });
    try { if (navigator.sendBeacon && navigator.sendBeacon('/api/ev', new Blob([body], { type: 'application/json' }))) return; } catch (e) { /* fall back */ }
    try { fetch('/api/ev', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: body }); } catch (e) { /* ignore */ }
  }

  /* ---------------- events → GTM / GA4 / Ads / Meta / TikTok ---------------- */
  var META = { generate_lead: 'Lead', open_day_register: 'CompleteRegistration', whatsapp_click: 'Contact', phone_click: 'Contact', sign_up: 'Subscribe' };
  function track(name, p, o) {
    p = p || {}; o = o || {};
    W.dataLayer.push(Object.assign({ event: name }, p));
    if (C.gtag && W.gtag) {
      gtag('event', name, p);
      if (name === 'generate_lead' && (C.adsLead || C.conv)) gtag('event', 'conversion', { send_to: C.adsLead || C.conv, transaction_id: o.eid || '' });
      if (name === 'open_day_register' && C.adsOd) gtag('event', 'conversion', { send_to: C.adsOd, transaction_id: o.eid || '' });
    }
    if (can('m')) {
      if (W.fbq && META[name]) fbq('track', META[name], { content_name: p.lead_type || p.form || name }, o.eid ? { eventID: o.eid } : undefined);
      if (W.ttq && (name === 'generate_lead' || name === 'open_day_register')) ttq.track('SubmitForm');
    }
    if (!o.noHit) hit(name, o.hit);
  }
  W.aisaTrack = track;

  /* ---------------- forms: every POST to /api/... is measured here (no change needed in the forms) ---------------- */
  var FORMS = { apply: 'application', contact: 'contact', openday: 'open_day', landing: 'landing', newsletter: 'newsletter' };
  function cookie(n) { var m = D.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; }
  if (W.fetch) {
    var of = W.fetch;
    W.fetch = function (url, opt) {
      var u = typeof url === 'string' ? url : (url && url.url) || '';
      var m = u.match(/^\/api\/(apply|contact|openday|landing|newsletter|ai\/chat)(\?|$)/);
      if (!m || !opt || String(opt.method || '').toUpperCase() !== 'POST' || typeof opt.body !== 'string') return of.apply(this, arguments);
      var kind = m[1], eid = 'L' + rnd(), body = null;
      if (kind === 'ai/chat') { var pr = of.apply(this, arguments); pr.then(function (r) { if (r.ok) track('ai_question', { page: location.pathname }); }).catch(function () {}); return pr; }
      try { body = JSON.parse(opt.body); } catch (e) { return of.apply(this, arguments); }
      var A = attr();
      body._mk = Object.assign({}, A, { m: can('m') ? 1 : 0, eid: eid, fbp: cookie('_fbp'), fbc: cookie('_fbc') || (A.fbclid ? 'fb.1.' + Date.now() + '.' + A.fbclid : ''), u: location.href.slice(0, 400) });
      var o2 = Object.assign({}, opt, { body: JSON.stringify(body) });
      var p = of.call(this, url, o2);
      p.then(function (r) { return r.clone().json().then(function (j) {
        if (!r.ok || !j || j.ok === false) return;
        var type = kind === 'landing' ? (body.kind === 'price' ? 'landing_price' : 'landing_visit') : FORMS[kind];
        var meta = { lead_type: type, form: type, page: location.pathname, language: lang, value: 1, currency: 'TRY' };
        if (body.slug) meta.landing = body.slug;
        if (kind === 'newsletter') { track('sign_up', { method: 'newsletter' }, { eid: eid, hit: { s: 'newsletter' }, noHit: true }); hit('generate_lead', { s: 'newsletter' }); return; }
        if (kind === 'openday') track('open_day_register', meta, { eid: eid + 'o', noHit: true });
        track('generate_lead', meta, { eid: eid, hit: { s: type } });
      }); }).catch(function () {});
      return p;
    };
  }
  /* form_start: first interaction with a form */
  var started = {};
  D.addEventListener('focusin', function (e) {
    var f = e.target.closest && e.target.closest('form, .fcard, #abCard'); if (!f || !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || f.closest('.mkc,[role=search]') || f.matches('[role=search]')) return;
    var id = f.id || f.className || 'form'; if (started[id]) return; started[id] = 1;
    track('form_start', { form: id.split(' ')[0], page: location.pathname }, { hit: { s: id.split(' ')[0].slice(0, 40) } });
  });

  /* ---------------- clicks ---------------- */
  D.addEventListener('click', function (e) {
    var a = e.target.closest('a,button,[data-vid],[data-video],[data-hero],.vg'); if (!a) return;
    var h = (a.getAttribute && a.getAttribute('href')) || '';
    if (/wa\.me|api\.whatsapp|^whatsapp:/i.test(h) || a.hasAttribute('data-wa')) return track('whatsapp_click', { page: location.pathname });
    if (/^tel:/i.test(h)) return track('phone_click', { page: location.pathname });
    if (/^mailto:/i.test(h)) return track('email_click', { page: location.pathname });
    if (/\.ics(\?|$)|calendar\.google\.com|outlook\.(live|office)\.com\/calendar/i.test(h)) return track('add_to_calendar', { page: location.pathname });
    if (/\.(pdf|docx?|xlsx?|pptx?|zip)(\?|$)/i.test(h) || a.hasAttribute('download')) return track('file_download', { file_name: h.split('/').pop().slice(0, 80) }, { hit: { s: h.split('/').pop().slice(0, 60) } });
    if (a.matches('[data-vid],[data-video],[data-hero],.vg,.hs-watch,.vplay')) return track('video_play', { page: location.pathname });
  }, true);

  /* ---------------- reading depth on blog / news articles ---------------- */
  if (/^\/(blog|news)\/./.test(location.pathname)) {
    var sent75 = false;
    W.addEventListener('scroll', function () { if (sent75) return; var h = D.documentElement; if ((h.scrollTop + innerHeight) / h.scrollHeight >= 0.75) { sent75 = true; track('scroll_75', { page: location.pathname }); } }, { passive: true });
  }

  /* ---------------- start ---------------- */
  load();
  if (fresh) hit('session_start', { s: S.utm_source || S.r || '', g: S.utm_campaign || '' });
  hit('page_view');
  if (C.consent && !choice) { if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', function () { banner(false); }); else setTimeout(function () { banner(false); }, 600); }
})();
