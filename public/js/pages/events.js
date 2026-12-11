/* Events agenda: filters, next-up countdown, detail drawer, .ics download */
(function () {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const D = window.PD, esc = AISA.esc;
const LVS = D.levels, LV = Object.fromEntries(LVS.map(l => [l.key, l])), ALL = LVS.map(l => l.key);
const CAT = Object.fromEntries(D.cats.map(c => [c.n, c.c]));
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const E = D.events.filter(e => /^\d{4}-\d{2}-\d{2}$/.test(e.d));
E.forEach(e => { const [y, m, d] = e.d.split('-').map(Number); e.y = y; e.m = m - 1; e.dd = d; e.date = new Date(y, m - 1, d); });
const _n = new Date(); const TODAY = new Date(_n.getFullYear(), _n.getMonth(), _n.getDate());
const allLv = e => e.k.length === ALL.length;
const kcol = e => e.hol ? 'var(--taupe-l)' : allLv(e) ? 'var(--ink)' : LV[e.k[0]].color;
const isY = e => !e.hol && !allLv(e) && LV[e.k[0]].light;
const lvTxt = e => allLv(e) ? 'All levels' : e.k.map(k => esc(LV[k].name)).join(', ');
const dots = e => `<span class="lvd">${e.k.map(k => `<i style="--k:${LV[k].color}"></i>`).join('')}</span>`;
const fmtD = e => `${e.date.toLocaleDateString('en-GB', { weekday: 'long' })}, ${e.dd} ${MON[e.m]} ${e.y}`;
const F = { lv: 'all', c: 'all' };
const pass = e => (F.lv === 'all' || e.k.includes(F.lv)) && (F.c === 'all' || e.c === F.c);
const drawChips = () => {
  const el = $('[data-chips="2"]');
  el.innerHTML = [['all', 'All levels', 'var(--ink)', false], ...LVS.map(l => [l.key, l.name, l.color, l.light])].map(([k, n, c, y]) => `<button type="button" class="${F.lv === k ? 'on' : ''} ${y ? 'y' : ''}" data-k="${k}" style="--k:${c}">${k !== 'all' ? '<i></i>' : ''}${esc(n)}</button>`).join('');
  el.onclick = e => { const b = e.target.closest('button'); if (b) { F.lv = b.dataset.k; drawChips(); render(); } };
};
const drawCats = () => {
  const el = $('[data-cats="2"]');
  el.innerHTML = ['all', ...D.cats.map(c => c.n)].map(c => `<button type="button" class="${F.c === c ? 'on' : ''}" data-c="${c}">${c === 'all' ? 'All' : c}</button>`).join('');
  el.onclick = e => { const b = e.target.closest('button'); if (b) { F.c = b.dataset.c; drawCats(); render(); } };
};
const ics = e => {
  const p = n => String(n).padStart(2, '0'); const ds = `${e.y}${p(e.m + 1)}${p(e.dd)}`; const nx = new Date(e.y, e.m, e.dd + 1); const de = `${nx.getFullYear()}${p(nx.getMonth() + 1)}${p(nx.getDate())}`;
  const un = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  const ie = s => un(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,');
  const txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AISA//Events//EN', 'BEGIN:VEVENT', `UID:aisa-${e.d}-${e.id}@${D.host}`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')}`, `DTSTART;VALUE=DATE:${ds}`, `DTEND;VALUE=DATE:${de}`, `SUMMARY:${ie(e.t)}`, `DESCRIPTION:${ie(e.x)}${e.tm ? ' (' + ie(e.tm) + ')' : ''}`, `LOCATION:${ie(e.loc)}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/calendar' })); a.download = `aisa-${e.d}.ics`; document.body.appendChild(a); a.click(); a.remove(); toast('Calendar file downloaded ✓');
};
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 2200); };
const openE = id => {
  const e = E.find(x => x.id === id); if (!e) return;
  $('#drP').innerHTML = `<div class="top ${isY(e) ? 'y' : ''}" style="--k:${e.hol ? '#A99D90' : kcol(e)}"><button class="x" data-x aria-label="Close">✕</button><small>${e.c}</small><h3>${e.t}</h3><div class="big">${e.dd}</div></div>
   <div class="bd"><dl><div><dt>Date</dt><dd>${fmtD(e)}</dd></div>${e.tm ? `<div><dt>Time</dt><dd>${e.tm}</dd></div>` : ''}${e.loc ? `<div><dt>Location</dt><dd>${e.loc}</dd></div>` : ''}<div><dt>For</dt><dd>${lvTxt(e)} ${dots(e)}</dd></div></dl><p>${e.x}</p></div>
   <div class="ft"><button type="button" class="btn d" data-ics="${e.id}">Add to my calendar</button><button type="button" class="btn o" data-share="${e.id}">Share with family</button></div>`;
  $('#dr').classList.add('open');
};
document.addEventListener('click', ev => {
  const o = ev.target.closest('[data-ev]'); if (o && !ev.target.closest('[data-ics]')) { ev.preventDefault(); openE(+o.dataset.ev); return; }
  if (ev.target.closest('[data-x]')) { $('#dr').classList.remove('open'); return; }
  const i = ev.target.closest('[data-ics]'); if (i) { ev.preventDefault(); ev.stopPropagation(); ics(E.find(x => x.id === +i.dataset.ics)); return; }
  const s = ev.target.closest('[data-share]');
  if (s) {
    const e = E.find(x => x.id === +s.dataset.share); const text = `${e.t.replace(/&amp;/g, '&')} — ${fmtD(e)}${e.tm ? ', ' + e.tm : ''}`;
    if (navigator.share) navigator.share({ title: e.t, text, url: location.href }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(text + ' · ' + location.href).then(() => toast('Event details copied ✓'));
  }
});
addEventListener('keydown', e => { if (e.key === 'Escape') $('#dr').classList.remove('open'); });
function render() {
  const L = E.filter(pass); const g = {}; L.forEach(e => { const key = e.y * 12 + e.m; (g[key] = g[key] || []).push(e); });
  $('#a2L').innerHTML = Object.keys(g).sort((a, b) => a - b).map(k => { const es = g[k]; const m = es[0].m, y = es[0].y; return `<div class="a2-mo"><div class="mh"><b>${MON[m]}</b><small>${y} · ${es.length} event${es.length > 1 ? 's' : ''}</small></div><div>${es.map(e => `<a href="#" class="a2-ev ${e.date < TODAY ? 'past' : ''}" data-ev="${e.id}" style="--k:${kcol(e)}"><div class="dt"><b>${e.dd}</b><small>${e.date.toLocaleDateString('en-GB', { weekday: 'short' })}</small></div><div><span class="cat" style="--cc:${CAT[e.c] || 'var(--taupe)'}">${e.c}</span><h4>${e.t}</h4><p>${[e.tm, e.loc, lvTxt(e)].filter(Boolean).join(' · ')}</p></div><button type="button" class="add" data-ics="${e.id}">+ Add to calendar</button></a>`).join('')}</div></div>`; }).join('') || `<p style="color:var(--taupe);padding:30px 0">No events match these filters.</p>`;
  const nx = L.find(e => e.date >= TODAY); const el = $('#a2Next');
  if (!nx) { el.innerHTML = ''; el.style.display = 'none'; return; }
  el.style.display = '';
  el.className = 'a2-next ' + (isY(nx) ? 'y' : ''); el.style.setProperty('--k', nx.hol ? '#A99D90' : kcol(nx)); el.dataset.ev = nx.id;
  const diff = Math.max(0, Math.round((nx.date - TODAY) / 864e5));
  el.innerHTML = `<div class="big">${nx.dd}</div><small>Next up · ${fmtD(nx)}</small><h3>${nx.t}</h3><div class="a2-cd"><div><b>${diff}</b><span>${diff === 1 ? 'day' : 'days'}</span></div>${nx.tm ? `<div><b>${nx.tm.split('–')[0]}</b><span>starts</span></div>` : ''}<div style="flex:1;text-align:left"><b style="font-size:16px;font-family:var(--sans);font-weight:500;line-height:1.3">${nx.loc}</b><span>location</span></div></div>`;
}
drawChips(); drawCats(); render();
})();
