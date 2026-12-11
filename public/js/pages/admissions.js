/* Admissions: single-page application form (posts to /api/apply) + FAQ */
(function () {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const D = window.PD, esc = AISA.esc;
const LV = D.levels.map(l => ({ id: l.key, n: l.name, l: l.letter, c: l.color, age: l.age, gr: l.grades, who: l.coord, y: l.light }));
$$('[data-faq]').forEach(e => e.innerHTML = D.faq.map(f => `<details><summary>${f.q}<i>+</i></summary><p>${f.a}</p></details>`).join(''));

const F = { lv: '', gr: '', ad: '', dob: '', sch: '', veli: '', rel: D.relations[0] || '', tel: '', mail: '', visit: '', heard: '', kvkk: false, busy: false, err: '' };
const fmt = v => { let d = v.replace(/\D/g, ''); if (d && d[0] !== '0') d = '0' + d; d = d.slice(0, 11); return [d.slice(0, 4), d.slice(4, 7), d.slice(7, 9), d.slice(9, 11)].filter(Boolean).join(' '); };
const okMail = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
const needVisit = D.visits.length > 0;
const f3prog = () => { const req = ['lv', 'gr', 'ad', 'dob', 'veli', 'tel', 'mail'].concat(needVisit ? ['visit'] : []); const n = req.filter(k => F[k]).length + (F.kvkk ? 1 : 0); const p = Math.round(n / (req.length + 1) * 100); $('#f3bar').style.width = p + '%'; $('#f3pc').textContent = p + '% complete'; };
const small = t => `<small style="text-transform:none;letter-spacing:0;color:var(--taupe-l)">${t}</small>`;
const f3 = () => {
  const L = LV.find(x => x.id === F.lv);
  $('#f3').innerHTML = `<div class="f3-pr"><div class="bar"><i id="f3bar"></i></div><span id="f3pc"></span></div>
 <div class="f3-sec"><div class="h">01<b>Level</b><p>Which level and grade are you applying for?</p></div><div class="grp" id="gLv"><div class="f3-lv">${LV.map(x => `<button type="button" class="${F.lv === x.id ? 'on' : ''}" data-lv="${x.id}" style="--k:${x.c}"><i style="${x.y ? 'color:var(--ink)' : ''}">${esc(x.l)}</i><span><b>${esc(x.n)}</b><small>${esc(x.age)}</small></span></button>`).join('')}</div>
   ${L ? `<div class="f3-gr" id="gGr">${L.gr.map(g => `<button type="button" class="${F.gr === g ? 'on' : ''}" data-gr="${esc(g)}">${esc(g)}</button>`).join('')}</div>` : ''}</div></div>
 <div class="f3-sec"><div class="h">02<b>Student</b></div><div class="f3-g2">
   <div class="f w" id="fAd"><label class="l">Student's full name</label><input type="text" data-k="ad" value="${esc(F.ad)}" placeholder="e.g. Emma Smith"><span class="em">Please enter a full name.</span></div>
   <div class="f" id="fDob"><label class="l">Date of birth</label><input type="date" data-k="dob" value="${esc(F.dob)}"><span class="em">Please select a date.</span></div>
   <div class="f"><label class="l">Current school ${small('(optional)')}</label><input type="text" data-k="sch" value="${esc(F.sch)}" placeholder="—"></div></div></div>
 <div class="f3-sec"><div class="h">03<b>Parent</b></div><div class="f3-g2">
   <div class="f" id="fVe"><label class="l">Parent's full name</label><input type="text" data-k="veli" value="${esc(F.veli)}" placeholder="e.g. Sarah Smith" autocomplete="name"><span class="em">Please enter a full name.</span></div>
   ${D.relations.length ? `<div class="f"><label class="l">Relationship</label><select data-k="rel">${D.relations.map(r => `<option ${F.rel === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select></div>` : ''}
   <div class="f" id="fTel"><label class="l">Phone</label><input type="tel" data-k="tel" value="${esc(F.tel)}" placeholder="05XX XXX XX XX" autocomplete="tel"><span class="em">An 11-digit number starting with 05.</span></div>
   <div class="f" id="fMail"><label class="l">Email</label><input type="email" data-k="mail" value="${esc(F.mail)}" placeholder="name@example.com" autocomplete="email"><span class="em">Please enter a valid email.</span></div></div></div>
 ${needVisit || D.heard.length ? `<div class="f3-sec"><div class="h">04<b>Visit</b><p>When would you like to visit?</p></div><div class="grp" id="gVi">${needVisit ? `<div class="opt">${D.visits.map(v => `<label><input type="radio" name="visit" value="${esc(v)}" ${F.visit === v ? 'checked' : ''}>${esc(v)}</label>`).join('')}</div>` : ''}
   ${D.heard.length ? `<div class="f" style="margin-top:20px;max-width:360px"><label class="l">How did you hear about us? ${small('(optional)')}</label><select data-k="heard"><option value="">Choose…</option>${D.heard.map(h => `<option ${F.heard === h ? 'selected' : ''}>${esc(h)}</option>`).join('')}</select></div>` : ''}</div></div>` : ''}
 <input class="hp-field" data-k="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
 ${F.err ? `<div class="form-msg">${esc(F.err)}</div>` : ''}
 <div class="sub"><label class="chk" id="fK"><input type="checkbox" data-k="kvkk" ${F.kvkk ? 'checked' : ''}><span>I have read and accept the <a href="${esc(D.privacyUrl)}" target="_blank" style="text-decoration:underline">privacy notice (KVKK)</a>.</span></label><button type="button" class="btn d" id="f3go" ${F.busy ? 'disabled' : ''}>${F.busy ? 'Sending…' : 'Submit application →'}</button></div>`;
  f3prog();
};
f3();
async function submit() {
  F.busy = true; F.err = ''; f3();
  const hp = $('[data-k="hp"]') ? $('[data-k="hp"]').value : '';
  const res = await AISA.post('/api/apply', { source: 'admissions', level: F.lv, grade: F.gr, student: F.ad, dob: F.dob, school: F.sch, parent: F.veli, relation: F.rel, phone: F.tel, email: F.mail, visit: F.visit, heard: F.heard, kvkk: F.kvkk, website: hp });
  F.busy = false;
  if (!res.ok) { F.err = AISA.formError(res); f3(); return; }
  const L = LV.find(x => x.id === F.lv);
  $('#f3').innerHTML = `<div class="f3-ok"><i>✓</i><h3>Thank you, ${esc(F.veli.split(' ')[0])}.</h3><p>Your application for ${esc(F.ad)} (<b>${esc(L.n)} · ${esc(F.gr)}</b>) has been received.<br>${esc(L.who[0])}${L.who[1] ? ', ' + esc(L.who[1]) + ',' : ''} will call you within one working day.${D.thanks ? '<br>' + esc(D.thanks) : ''}</p><b class="no">${esc(res.ref)}</b></div>`;
  $('#f3').scrollIntoView({ behavior: 'smooth' });
}
$('#f3').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.lv) { if (F.lv !== b.dataset.lv) { F.lv = b.dataset.lv; F.gr = ''; } f3(); return; }
  if (b.dataset.gr) { F.gr = b.dataset.gr; $$('#gGr button').forEach(x => x.classList.toggle('on', x === b)); $('#gLv').classList.remove('err'); f3prog(); return; }
  if (b.id === 'f3go' && !F.busy) {
    let ok = true; const bad = (id, c) => { const el = $('#' + id); if (el) { el.classList.remove('err'); void el.offsetWidth; el.classList.toggle('err', c); } if (c) ok = false; };
    bad('gLv', !F.lv || !F.gr); bad('fAd', F.ad.trim().split(/\s+/).length < 2); bad('fDob', !F.dob); bad('fVe', F.veli.trim().split(/\s+/).length < 2); bad('fTel', !/^05\d{9}$/.test(F.tel.replace(/\D/g, ''))); bad('fMail', !okMail(F.mail)); if (needVisit) bad('gVi', !F.visit); bad('fK', !F.kvkk);
    if (!ok) { $('#f3 .err').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    submit();
  }
});
$('#f3').addEventListener('input', e => {
  const k = e.target.dataset.k; if (e.target.name === 'visit') { F.visit = e.target.value; $('#gVi').classList.remove('err'); f3prog(); return; } if (!k || k === 'hp') return;
  if (k === 'kvkk') { F.kvkk = e.target.checked; $('#fK').classList.remove('err'); f3prog(); return; }
  if (k === 'tel') e.target.value = fmt(e.target.value); F[k] = e.target.value; e.target.closest('.f') && e.target.closest('.f').classList.remove('err'); f3prog();
});
$('#f3').addEventListener('change', e => { if (e.target.name === 'visit') { F.visit = e.target.value; $('#gVi').classList.remove('err'); f3prog(); } });
/* ?lv=key preselects a level (links from level pages) */
const p = new URLSearchParams(location.search).get('lv');
if (p && LV.some(x => x.id === p)) { F.lv = p; F.gr = ''; f3(); }
const rio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); } }), { threshold: .12 });
$$('.rv').forEach(el => rio.observe(el));
})();
