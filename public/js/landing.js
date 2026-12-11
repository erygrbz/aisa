/* AISA ad landing — light design: ticket form (visit / fee info), videos, floating bar */
(function () {
'use strict';
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const C = JSON.parse(($('#lpCfg') || {}).textContent || '{}'); const T = C.t || {};
const lang = C.lang || 'tr';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fill = (s, v) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const fmt = (d, o) => { try { return new Intl.DateTimeFormat(lang, o).format(d); } catch (e) { return d.toDateString(); } };
const pretty = s => fmt(new Date(s + 'T12:00'), { weekday: 'long', day: 'numeric', month: 'long' });
const WAI = ($('#fbar .btn.w') || {}).innerHTML || '';

/* ---------- ad attribution: kept for the whole visit ---------- */
const KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid'];
let UTM = {};
try { UTM = JSON.parse(sessionStorage.getItem('lpUtm') || '{}'); } catch (e) { /* private mode */ }
const qs = new URLSearchParams(location.search);
if (KEYS.some(k => qs.get(k))) { UTM = {}; KEYS.forEach(k => { if (qs.get(k)) UTM[k] = qs.get(k).slice(0, 120); }); try { sessionStorage.setItem('lpUtm', JSON.stringify(UTM)); } catch (e) { /* ignore */ } }

/* Lead / WhatsApp / video events are sent by /js/mk.js (consent-aware, one place for every page) */
const track = () => {};
const post = async body => {
  const r = await fetch('/api/landing', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign(body, { slug: C.slug, referrer: document.referrer.slice(0, 300) }, UTM)) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j.error || 'send');
  return j;
};

/* ---------- tabs: visit / fee info ---------- */
const card = $('#card');
const mode = m => { $$('.seg button').forEach(b => { b.classList.toggle('on', b.dataset.mode === m); b.setAttribute('aria-selected', b.dataset.mode === m); }); $$('[data-pane]').forEach(p => { p.hidden = p.dataset.pane !== m; }); };
document.addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (b) mode(b.dataset.mode); });

/* ---------- helpers ---------- */
const shake = el => { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); };
const mark = (el, bad) => { const f = el.closest('.fld'); if (f) f.classList.toggle('err', bad); return !bad; };
const phoneOk = v => { const d = v.replace(/[^\d+]/g, ''); return /^(\+?90)?0?5\d{9}$/.test(d.replace(/^\+/, '')) || /^\+\d{10,15}$/.test(d) || /^00\d{10,15}$/.test(d); };
const twoWords = v => v.trim().split(/\s+/).filter(Boolean).length >= 2;
const unit = n => { const f = String(C.unit || '').split('|'); if (f.length < 3) return f[0] || ''; let r = 'other'; try { r = new Intl.PluralRules(lang).select(n); } catch (e) { /* old browser */ } return r === 'one' ? f[0] : r === 'few' ? f[1] : f[2]; };
$$('[data-age]').forEach(sel => { for (let i = 3; i <= 17; i++) sel.add(new Option(`${i} ${unit(i)}`, i)); if (C.multi) sel.add(new Option(C.multi, 'coklu')); });
const contactOk = f => {
  let ok = mark(f.name, !twoWords(f.name.value)); ok = mark(f.phone, !phoneOk(f.phone.value)) && ok;
  if (f.email) ok = mark(f.email, !!f.email.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.value.trim())) && ok;
  const kv = $('.kv', f); kv.classList.toggle('err', !f.kvkk.checked); ok = f.kvkk.checked && ok;
  if (!ok) { const x = $('.fld.err input, .fld.err select', f); if (x) x.focus(); }
  return ok;
};
const toCard = () => { if (innerWidth <= 760 && card) card.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

/* ---------- visit: step 1 (day, time, age) ---------- */
const st = {};
const days = $('#days');
if (days) {
  const list = []; const t = new Date(); t.setDate(t.getDate() + 1);
  while (list.length < (C.days || 5)) { if (t.getDay() > 0 && t.getDay() < 6) list.push(new Date(t)); t.setDate(t.getDate() + 1); }
  days.style.setProperty('--n', Math.min(5, list.length));
  days.innerHTML = list.map(d => `<button type="button" class="opt" data-v="${ymd(d)}" aria-label="${esc(pretty(ymd(d)))}"><small>${esc(fmt(d, { weekday: 'short' }))}</small><b>${d.getDate()}</b></button>`).join('');
  if (list.length > 5) days.style.gridTemplateColumns = 'repeat(5,minmax(0,1fr))';
}
const pick = (box, key) => box && box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !box.contains(b)) return; $$('button', box).forEach(x => { x.classList.toggle('sel', x === b); x.setAttribute('aria-pressed', x === b); }); st[key] = b.dataset.v; });
pick(days, 'visit_date'); pick($('#tod'), 'slot');
const age = $('#age');
const show = n => { $$('[data-pane="v"] .stp').forEach(s => s.classList.toggle('on', +s.dataset.s === n)); $$('[data-pane="v"] .prog i').forEach((i, k) => i.classList.toggle('on', k < n)); };
const slot = () => (C.slots || [])[+st.slot] || {};
const next = $('#next');
if (next) next.addEventListener('click', () => {
  if (!st.visit_date) { shake(days); return; }
  if (C.slots && C.slots.length && st.slot == null) { shake($('#tod')); return; }
  if (!mark(age, !age.value)) { age.focus(); return; }
  st.child_age = age.value;
  $('#sum').textContent = pretty(st.visit_date) + (slot().label ? ' · ' + slot().label : '');
  show(2); if (innerWidth > 760) $('#nm').focus();
});
const edit = $('#edit'); if (edit) edit.addEventListener('click', () => show(1));

/* ---------- visit: step 2 (contact) ---------- */
const f = $('#f');
if (f) f.addEventListener('submit', async e => {
  e.preventDefault();
  if (!contactOk(f)) return;
  const btn = $('#send'); const er = $('.ferr', f); btn.disabled = true; er.hidden = true;
  const wa = !!(f.whatsapp && f.whatsapp.checked);
  const body = { kind: 'visit', visit_date: st.visit_date, slot: st.slot, child_age: st.child_age, name: f.name.value.trim(), phone: f.phone.value.trim(), email: f.email ? f.email.value.trim() : '', whatsapp: wa, kvkk: true, website: f.website.value };
  try {
    await post(body); track('visit');
    const first = body.name.split(/\s+/)[0]; const dt = pretty(st.visit_date);
    const v = { name: esc(first), date: esc(dt), time: esc(slot().word || slot().label || ''), contact: esc(wa ? T.done_contact_wa : T.done_contact_call) };
    $('#done').innerHTML = `<div class="ck">✓</div><h3>${fill(esc(T.done_title), v)}</h3><p>${fill(esc(T.done_text), v).replace(/\s+,/g, ',').replace(/, ,/g, ',')}</p>` +
      (C.wa ? `<a class="btn w" target="_blank" rel="noopener" href="https://wa.me/${C.wa}?text=${encodeURIComponent(fill(T.done_wa_message, { date: dt }))}">${WAI} ${esc(T.done_wa_btn)}</a>` : '');
    show(3); $('#done').focus({ preventScroll: true }); toCard();
  } catch (err) { er.textContent = T.err_send || 'Error'; er.hidden = false; btn.disabled = false; }
});

/* ---------- fee info ---------- */
const pf = $('#pf');
if (pf) pf.addEventListener('submit', async e => {
  e.preventDefault();
  const pa = $('#page'); let ok = mark(pa, !pa.value);
  ok = contactOk(pf) && ok; if (!ok) { if (!pa.value) pa.focus(); return; }
  const btn = $('#psend'); const er = $('.ferr', pf); btn.disabled = true; er.hidden = true;
  const body = { kind: 'price', child_age: pa.value, name: pf.name.value.trim(), phone: pf.phone.value.trim(), email: pf.email ? pf.email.value.trim() : '', whatsapp: true, kvkk: true, website: pf.website.value };
  try {
    await post(body); track('price');
    const v = { name: esc(body.name.split(/\s+/)[0]) };
    const d = $('#pdone'); const vb = $('.seg [data-mode="v"]');
    d.innerHTML = `<div class="ck">✓</div><h3>${fill(esc(T.price_done_title), v)}</h3><p>${fill(esc(T.price_done_text), v)}</p>` + (vb && T.price_done_btn ? `<button type="button" class="btn g" data-mode="v">${esc(T.price_done_btn)}</button>` : '');
    pf.hidden = true; d.hidden = false; d.focus({ preventScroll: true }); toCard();
  } catch (err) { er.textContent = T.err_send || 'Error'; er.hidden = false; btn.disabled = false; }
});

/* ---------- videos (YouTube in a modal) ---------- */
const md = $('#md'), box = $('#mbox');
const yt = u => { const m = String(u || '').match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([\w-]{11})/i); return m ? { id: m[1], short: /\/shorts\//i.test(u) } : null; };
const open = (url, short) => {
  const y = yt(url);
  if (y) box.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${y.id}?autoplay=1&rel=0&playsinline=1" title="YouTube" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
  else if (/\.(mp4|webm|mov)(\?|$)/i.test(url)) box.innerHTML = `<video src="${esc(url)}" controls autoplay playsinline></video>`;
  else { window.open(url, '_blank', 'noopener'); return; }
  box.classList.toggle('s', !!(short || (y && y.short)));
  md.hidden = false; document.body.style.overflow = 'hidden';
};
const close = () => { md.hidden = true; box.innerHTML = ''; document.body.style.overflow = ''; };
document.addEventListener('click', e => {
  const v = e.target.closest('[data-vid]'); if (v) { const x = (C.vids || [])[+v.dataset.vid]; if (x && x.video) open(x.video, x.short); return; }
  if (e.target.closest('[data-hero]') && C.hero) open(C.hero);
});
if (md) { $('#mx').addEventListener('click', close); md.addEventListener('click', e => { if (e.target === md) close(); }); addEventListener('keydown', e => { if (e.key === 'Escape' && !md.hidden) close(); }); }

/* ---------- WhatsApp clicks count as a lead signal ---------- */


/* ---------- jump to the form; floating bar once the form is out of view ---------- */
$$('[data-top]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); mode('v'); card.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
const bar = $('#fbar');
if (bar && card && 'IntersectionObserver' in window) new IntersectionObserver(es => es.forEach(x => bar.classList.toggle('on', !x.isIntersecting && x.boundingClientRect.top < 0))).observe(card);
})();
