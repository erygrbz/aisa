'use strict';
/* Open Day: page config, registrations, calendar file (.ics with reminders), e-mails and Excel export */
const db = require('./db');
const store = require('./store');
const mailer = require('./mailer');
const crm = require('./crm');
const { esc } = require('./util');

const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const STATUS = [
  { k: 'new', tr: 'Yeni', en: 'New', c: '#53B8EA' },
  { k: 'confirmed', tr: 'Arandı / teyit edildi', en: 'Confirmed', c: '#FDC821' },
  { k: 'attended', tr: 'Katıldı', en: 'Attended', c: '#40A54A' },
  { k: 'noshow', tr: 'Gelmedi', en: 'No-show', c: '#B9AEA2' },
  { k: 'cancelled', tr: 'İptal', en: 'Cancelled', c: '#8A1531' },
];
const STATUS_KEYS = STATUS.map(s => s.k);

/* grades offered on the form (key, label, level, age that usually joins) */
const GRADES = [['pk3', 'Pre-K (Age 3)', 'Early Years', 3], ['pk4', 'Pre-K (Age 4)', 'Early Years', 4], ['k5', 'Kindergarten (Age 5)', 'Early Years', 5]]
  .concat(Array.from({ length: 12 }, (_, i) => { const g = i + 1; return ['g' + g, 'Grade ' + g, g <= 4 ? 'Primary School' : g <= 8 ? 'Middle School' : 'High School', g + 5]; }));

async function config() {
  const D = require('../seed/openday').OPEN_DAY;
  const P = await store.getPage('open-day');
  const out = {};
  Object.keys(D).forEach(k => { out[k] = Object.assign({}, D[k], (P && P[k]) || {}); });
  return out;
}
const parseDate = s => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? { y: +m[1], m: +m[2], d: +m[3] } : null; };
const parseTime = s => { const m = String(s || '').match(/^(\d{1,2})[:.](\d{2})$/); return m ? { h: +m[1], mi: +m[2] } : null; };
function when(cfg) {
  const E = cfg.event || {}; const d = parseDate(E.date); const t = parseTime(E.time); const te = parseTime(E.end_time);
  if (!d) return { ok: false, date: '', date_short: '', time: E.time || '', day: '', dd: '', month: '' };
  const wd = DAY[new Date(Date.UTC(d.y, d.m - 1, d.d)).getUTCDay()];
  return { ok: true, iso: E.date, y: d.y, m: d.m, d: d.d, t, te, day: wd, dd: String(d.d), month: MON[d.m - 1],
    date: `${wd}, ${d.d} ${MON[d.m - 1]} ${d.y}`, date_short: `${wd}, ${d.d} ${MON[d.m - 1]}`, short: `${wd.slice(0, 3)}, ${d.d} ${MON[d.m - 1].slice(0, 3)}`,
    time: [E.time, E.end_time].filter(Boolean).join(' – ') };
}
/* registration is open when switched on and the day has not passed yet (Istanbul time) */
function isOpen(cfg) {
  const E = cfg.event || {}; if (E.open === false) return false;
  const d = parseDate(E.date); if (!d) return true;
  const today = new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10);
  return E.date >= today;
}

/* ---------- calendar (.ics) ---------- */
const pad = n => String(n).padStart(2, '0');
const icsText = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const fold = line => { const out = []; let s = line; while (Buffer.byteLength(s) > 74) { let n = 74; while (Buffer.byteLength(s.slice(0, n)) > 74) n--; out.push(s.slice(0, n)); s = ' ' + s.slice(n); } out.push(s); return out.join('\r\n'); };
function ics(cfg, base, ref) {
  const w = when(cfg); if (!w.ok) return '';
  const C = cfg.calendar || {}; const E = cfg.event || {};
  const st = w.t || { h: 10, mi: 0 };
  const dur = Math.max(0.5, +C.duration_hours || 3);
  const endMin = w.te ? w.te.h * 60 + w.te.mi : st.h * 60 + st.mi + Math.round(dur * 60);
  const f = (h, mi) => `${w.y}${pad(w.m)}${pad(w.d)}T${pad(h)}${pad(mi)}00`;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const url = base.replace(/\/$/, '') + '/open-day';
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AISA//Open Day//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VTIMEZONE', 'TZID:Europe/Istanbul', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0300', 'TZOFFSETTO:+0300', 'TZNAME:+03', 'END:STANDARD', 'END:VTIMEZONE',
    'BEGIN:VEVENT', `UID:openday-${w.iso}-${ref || 'aisa'}@aisa`, `DTSTAMP:${stamp}`,
    `DTSTART;TZID=Europe/Istanbul:${f(st.h, st.mi)}`, `DTEND;TZID=Europe/Istanbul:${f(Math.floor(endMin / 60) % 24, endMin % 60)}`,
    `SUMMARY:${icsText(C.title || 'AISA Open Day')}`, `DESCRIPTION:${icsText((C.text || '') + '\n\n' + url)}`, `LOCATION:${icsText(E.place || 'AISA')}`, `URL:${url}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText((C.title || 'AISA Open Day') + ' — tomorrow')}`, 'TRIGGER:-P1D', 'END:VALARM',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText((C.title || 'AISA Open Day') + ' — in 2 hours')}`, 'TRIGGER:-PT2H', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'];
  return lines.map(fold).join('\r\n') + '\r\n';
}
/* Google Calendar link (Google uses the account's default reminders) */
function gcal(cfg, base) {
  const w = when(cfg); if (!w.ok) return '';
  const C = cfg.calendar || {}; const E = cfg.event || {}; const st = w.t || { h: 10, mi: 0 };
  const endMin = w.te ? w.te.h * 60 + w.te.mi : st.h * 60 + st.mi + Math.round(Math.max(0.5, +C.duration_hours || 3) * 60);
  const f = (h, mi) => `${w.y}${pad(w.m)}${pad(w.d)}T${pad(h)}${pad(mi)}00`;
  const q = new URLSearchParams({ action: 'TEMPLATE', text: C.title || 'AISA Open Day', dates: `${f(st.h, st.mi)}/${f(Math.floor(endMin / 60) % 24, endMin % 60)}`, ctz: 'Europe/Istanbul',
    details: (C.text || '') + '\n\n' + base.replace(/\/$/, '') + '/open-day', location: E.place || '' });
  return 'https://calendar.google.com/calendar/render?' + q.toString();
}
async function mapUrl(cfg) {
  const E = cfg.event || {}; if (E.map_url) return E.map_url;
  const S = await store.getSettings(); const a = (S.contact || {}).address || E.place || 'American International School of Alanya';
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(String(a).replace(/\s+/g, ' '));
}

/* ---------- e-mails ---------- */
const first = n => String(n || '').trim().split(/\s+/)[0] || '';
const fill = (s, v) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
const nl2br = s => esc(s).replace(/\r?\n/g, '<br>');
function vars(r, cfg) { const w = when(cfg); return { parent: r.parent_name, parent_first: first(r.parent_name) || 'there', child: r.child_name, child_first: first(r.child_name) || 'your child', date: w.date, date_short: w.date_short, time: w.time, ref: r.ref }; }
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif", SERIF = "Georgia,'Times New Roman',serif";
const btn = (href, label, bg, fg, border) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="display:inline-table"><tr><td align="center" style="border-radius:30px;background:${bg};${border ? `border:1.5px solid ${border};` : ''}"><a href="${esc(href)}" style="display:inline-block;padding:13px 24px;font-family:${FONT};font-size:14.5px;font-weight:700;color:${fg};text-decoration:none;border-radius:30px">${esc(label)}</a></td></tr></table>`;

async function renderParent(r, cfg, base) {
  const v = vars(r, cfg); const M = cfg.mail || {}; const w = when(cfg); const E = cfg.event || {};
  const ctx = { contact: (await store.getSettings()).contact || {}, social: (await store.getSettings()).social || {} };
  const rows = [['Date', w.date], ['Time', w.time], ['Place', E.place], ['Child', [r.child_name, r.grade].filter(Boolean).join(' · ')], ['Pass', r.ref]].filter(x => x[1]);
  const icsUrl = base.replace(/\/$/, '') + '/open-day.ics';
  const body = `
<tr><td class="px" style="padding:44px 48px 6px;font-family:${FONT}">
  <div style="font-size:11.5px;letter-spacing:2.4px;text-transform:uppercase;font-weight:700;color:#7D7062">Open Day · Your pass</div>
  <h1 class="h1" style="margin:12px 0 0;font-family:${SERIF};font-weight:normal;font-size:34px;line-height:40px;color:#26211D">${esc(fill(M.title, v))}</h1>
  ${M.text ? `<p style="margin:16px 0 0;font-size:16px;line-height:26px;color:#4A423B">${nl2br(fill(M.text, v))}</p>` : ''}
</td></tr>
<tr><td class="px" style="padding:26px 48px 0">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-radius:16px;overflow:hidden"><tr>
    <td width="120" valign="middle" align="center" style="background:#26211D;padding:22px 10px;font-family:${SERIF};color:#ffffff"><div style="font-size:52px;line-height:52px">${esc(w.dd)}</div><div style="font-size:17px;line-height:22px;color:#FDC821;font-style:italic">${esc(w.month)}</div></td>
    <td valign="middle" style="background:#F6F2EC;padding:16px 22px;font-family:${FONT}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows.map(x => `<tr><td width="70" style="padding:4px 0;font-size:12.5px;color:#8A7F73">${x[0]}</td><td style="padding:4px 0;font-size:14.5px;color:#26211D;font-weight:600">${esc(x[1])}</td></tr>`).join('')}</table></td>
  </tr></table>
</td></tr>
<tr><td class="px" style="padding:28px 48px 0;font-family:${FONT}">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:0 10px 10px 0">${btn(icsUrl, '📅 Add to calendar', '#FDC821', '#26211D')}</td><td style="padding:0 0 10px 0">${btn(await mapUrl(cfg), 'Directions', '#ffffff', '#26211D', '#26211D')}</td></tr></table>
  <div style="font-size:13px;line-height:20px;color:#8A7F73;margin-top:6px">${esc(cfg.thanks.reminder_note || '')} The calendar file is also attached to this e-mail.</div>
</td></tr>
<tr><td class="px" style="padding:30px 48px 44px;font-family:${FONT}">${M.signoff ? `<div style="font-size:15px;line-height:24px;color:#4A423B">${nl2br(fill(M.signoff, v))}</div>` : ''}</td></tr>`;
  const html = crm.frame({ base, preheader: `${w.date} · ${w.time} · ${E.place || ''}`, body, footer: crm.footerHtml(base, ctx, '') });
  const text = [fill(M.title, v), '', fill(M.text, v), ''].concat(rows.map(x => `${x[0]}: ${x[1]}`)).concat(['', 'Add to calendar: ' + icsUrl, '', fill(M.signoff, v)]).join('\n');
  return { subject: fill(M.subject || 'Your Open Day pass · {date}', v), html, text };
}
function renderTeam(r, cfg, base) {
  const w = when(cfg); const meta = store.parse(r.meta, {});
  const rows = [['Parent', r.parent_name], ['Phone', r.phone], ['WhatsApp', r.whatsapp], ['E-mail', r.email], ['Child', r.child_name], ['Age', r.child_age != null ? r.child_age + ' years' : ''], ['Grade', [r.grade, r.level].filter(Boolean).join(' · ')], ['Open Day', [w.date, w.time].filter(Boolean).join(' · ')], ['Source', meta.utm_source || meta.referrer || '']].filter(x => x[1]);
  const link = base.replace(/\/$/, '') + '/admin/openday';
  const wa = String(r.whatsapp || r.phone || '').replace(/\D/g, '').replace(/^0(?=5)/, '90');
  const body = `
<tr><td class="px" style="padding:40px 44px 0;font-family:${FONT}">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="background:#FDC821;border-radius:20px;padding:6px 14px;font-size:11.5px;letter-spacing:1.6px;text-transform:uppercase;font-weight:700;color:#26211D">Open Day registration</td></tr></table>
  <h1 class="h1" style="margin:16px 0 0;font-family:${SERIF};font-weight:normal;font-size:30px;line-height:36px;color:#26211D">${esc(r.parent_name)}</h1>
  <div style="font-size:15px;line-height:22px;color:#4A423B;margin-top:6px">${esc([r.child_name, r.grade].filter(Boolean).join(' · '))}</div>
  <div style="font-size:13px;line-height:20px;color:#8A7F73;margin-top:8px">${esc(r.ref)}</div>
</td></tr>
<tr><td class="px" style="padding:24px 44px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F6F2EC;border-radius:14px;font-family:${FONT}">${rows.map((x, i) => `<tr><td width="120" style="padding:10px 16px;font-size:13px;color:#8A7F73;${i ? 'border-top:1px solid #E8E1D8;' : ''}">${x[0]}</td><td style="padding:10px 16px;font-size:14.5px;color:#26211D;${i ? 'border-top:1px solid #E8E1D8;' : ''}">${esc(x[1])}</td></tr>`).join('')}</table></td></tr>
<tr><td class="px" style="padding:26px 44px 40px;font-family:${FONT}"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
  <td style="padding:0 10px 10px 0">${btn(link, 'Open Day list →', '#26211D', '#ffffff')}</td>
  ${wa.length >= 10 ? `<td style="padding:0 0 10px 0">${btn('https://wa.me/' + wa, 'WhatsApp', '#25D366', '#ffffff')}</td>` : ''}
</tr></table></td></tr>`;
  const html = crm.frame({ base, preheader: `${r.parent_name} · ${r.child_name} · ${r.grade}`, body, footer: crm.footerHtml(base, {}, 'You receive this because you are listed as an Open Day recipient in AISA CMS.') });
  const text = ['Open Day registration · ' + r.ref, ''].concat(rows.map(x => `${x[0]}: ${x[1]}`)).concat(['', link]).join('\n');
  return { subject: `Open Day · ${r.parent_name} · ${r.child_name}${r.grade ? ' (' + r.grade + ')' : ''}`, html, text };
}
/* never throws: the form must succeed even if e-mail fails */
async function onRegistration(id, base) {
  try {
    const r = await db.one('SELECT * FROM openday_regs WHERE id=?', [id]); if (!r) return;
    const cfg = await config(); const tr = await mailer.transport(); if (!tr) return;
    const from = tr.s.smtp_from || tr.s.smtp_user; const ct = (await store.getSettings()).contact || {};
    const M = cfg.mail || {};
    if (M.on !== false && crm.emails([r.email]).length) {
      const m = await renderParent(r, cfg, base); const cal = ics(cfg, base, r.ref);
      await tr.t.sendMail({ from, to: r.email, replyTo: crm.emails([ct.admissions_email, ct.email])[0] || undefined, subject: m.subject, html: m.html, text: m.text,
        icalEvent: cal ? { filename: 'aisa-open-day.ics', method: 'PUBLISH', content: cal } : undefined });
    }
    {
      let to = [];
      if (M.team_on !== false) { to = crm.emails(M.team_to); if (!to.length) to = crm.emails((await crm.settings()).team_to); if (!to.length) to = crm.emails(tr.s.notify_application || tr.s.notify_default); }
      to = mailer.withAll(to, tr.s);
      if (to.length) { const m = renderTeam(r, cfg, base); await tr.t.sendMail({ from, to, replyTo: crm.emails([r.email])[0] || undefined, subject: m.subject, html: m.html, text: m.text }); }
    }
  } catch (e) { console.error('[openday mail]', e.message); }
}

/* ---------- admin list ---------- */
function where(q) {
  const f = { d: /^\d{4}-\d{2}-\d{2}$/.test(q.d || '') ? q.d : '', st: STATUS_KEYS.includes(q.st) ? q.st : '', s: String(q.s || '').trim().slice(0, 80) };
  const W = [], args = [];
  if (f.d) { W.push('event_date=?'); args.push(f.d); }
  if (f.st) { W.push('status=?'); args.push(f.st); }
  if (f.s) { W.push('(parent_name LIKE ? OR child_name LIKE ? OR phone LIKE ? OR email LIKE ? OR ref LIKE ?)'); const l = '%' + f.s.replace(/[%_]/g, '') + '%'; args.push(l, l, l, l, l); }
  return { f, W: W.length ? 'WHERE ' + W.join(' AND ') : '', args };
}
module.exports = { config, when, isOpen, ics, gcal, mapUrl, onRegistration, renderParent, renderTeam, where, STATUS, STATUS_KEYS, GRADES };
