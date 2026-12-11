'use strict';
/* CRM: application pipeline, activity log and the two designed e-mails
   (a confirmation to the parent and an info e-mail to the admissions team). */
const db = require('./db');
const store = require('./store');
const mailer = require('./mailer');
const { esc } = require('./util');

const STAGES = [
  { k: 'new', tr: 'Yeni', en: 'New', c: '#53B8EA' },
  { k: 'contacted', tr: 'İletişime geçildi', en: 'Contacted', c: '#8E7CC3' },
  { k: 'visit', tr: 'Ziyaret planlandı', en: 'Visit booked', c: '#FDC821' },
  { k: 'assessment', tr: 'Görüşme / değerlendirme', en: 'Assessment', c: '#F29A4A' },
  { k: 'offered', tr: 'Kabul edildi', en: 'Offered', c: '#7DBE6E' },
  { k: 'enrolled', tr: 'Kayıt oldu', en: 'Enrolled', c: '#40A54A' },
  { k: 'lost', tr: 'Vazgeçti', en: 'Not proceeding', c: '#B9AEA2' },
];
const STAGE_KEYS = STAGES.map(s => s.k);
const C = { ink: '#26211D', ink2: '#4A423B', mut: '#8A7F73', cream: '#F6F2EC', line: '#E8E1D8', bg: '#EFEAE3', foot: '#7D7062', blue: '#53B8EA', yellow: '#FDC821', red: '#D9465C', green: '#40A54A' };
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
const SERIF = "Georgia,'Times New Roman',serif";

async function settings() {
  const d = require('../seed/content').CRM_DEFAULTS;
  const s = await store.getSetting('crm');
  return Object.assign({}, d, s, { mail: Object.assign({}, d.mail, s.mail || {}) });
}
async function log(subId, kind, text, ok = true, user = '') {
  try { await db.q('INSERT INTO crm_log (sub_id, kind, text, ok, user_name) VALUES (?,?,?,?,?)', [subId, kind, String(text || '').slice(0, 5000), ok ? 1 : 0, String(user || '').slice(0, 120)]); } catch (e) { console.error('[crm log]', e.message); }
}
const emails = list => (Array.isArray(list) ? list : String(list || '').split(/[,;\s]+/)).map(x => String(x).trim()).filter(x => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(x));
const first = n => String(n || '').trim().split(/\s+/)[0] || '';
const ageOn = dob => { const m = String(dob || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return ''; const n = new Date(); let a = n.getFullYear() - +m[1]; if (n.getMonth() + 1 < +m[2] || (n.getMonth() + 1 === +m[2] && n.getDate() < +m[3])) a--; return a >= 0 && a < 30 ? a : ''; };
const fmtDob = v => { const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? `${m[3]}.${m[2]}.${m[1]}` : String(v || ''); };
const fmtDT = d => { const m = typeof d === 'string' && d.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/); if (m) return `${m[3]}.${m[2]}.${m[1]} ${m[4]}:${m[5]}`; const t = d instanceof Date ? d : new Date(d); if (isNaN(t)) return String(d || ''); const p = n => String(n).padStart(2, '0'); return `${p(t.getDate())}.${p(t.getMonth() + 1)}.${t.getFullYear()} ${p(t.getHours())}:${p(t.getMinutes())}`; };
const telHref = p => 'tel:' + String(p || '').replace(/[^\d+]/g, '').replace(/^0(?=5)/, '+90');
const abs = (base, u) => !u ? base : /^https?:\/\//i.test(u) ? u : base.replace(/\/$/, '') + (u.startsWith('/') ? u : '/' + u);

function vars(sub, d) {
  return { parent: d.parent || sub.name || '', parent_first: first(d.parent || sub.name) || 'there', student: d.student || '', student_first: first(d.student) || 'your child', grade: d.grade || '', level: d.level || '', ref: sub.ref || '' };
}
const fill = (s, v) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
const nl2br = s => esc(s).replace(/\r?\n/g, '<br>');

/* ---------- shared frame ---------- */
function frame({ base, preheader, body, footer }) {
  const stripe = [C.blue, C.yellow, C.red, C.green].map(c => `<td width="25%" height="5" style="background:${c};font-size:0;line-height:0">&nbsp;</td>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>AISA</title>
<style>@media (max-width:620px){.wrap{width:100%!important}.px{padding-left:24px!important;padding-right:24px!important}.h1{font-size:28px!important;line-height:34px!important}.stack{display:block!important;width:100%!important}.stack-gap{padding-top:0!important}.refc{border-right:0!important;padding-bottom:8px!important}.btn a{display:block!important}}a{color:${C.ink}}</style></head>
<body style="margin:0;padding:0;background:${C.bg};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.bg}">${esc(preheader || '')}&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.bg}"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;background:#ffffff;border-radius:18px;overflow:hidden">
<tr><td align="center" style="padding:30px 40px 26px"><a href="${esc(base)}" style="text-decoration:none"><img src="${esc(abs(base, '/img/logo.png'))}" width="200" height="40" alt="AISA — American International School of Alanya" style="display:block;border:0;width:200px;height:auto;font-family:${FONT};font-size:18px;color:${C.ink}"></a></td></tr>
<tr><td style="padding:0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${stripe}</tr></table></td></tr>
${body}
${footer}
</table>
</td></tr></table></body></html>`;
}
function footerHtml(base, ctx, note) {
  const ct = ctx.contact || {}, so = ctx.social || {};
  const phone = ct.admissions_phone || ct.phone || '', mail = ct.admissions_email || ct.email || '';
  const links = [['Instagram', so.instagram], ['Facebook', so.facebook], ['YouTube', so.youtube], ['LinkedIn', so.linkedin]].filter(l => l[1]);
  return `<tr><td class="px" style="background:${C.foot};padding:30px 40px 32px;font-family:${FONT};color:#ffffff">
  <div style="font-family:${SERIF};font-size:18px;line-height:24px;color:#ffffff">American International School of Alanya</div>
  ${ct.address ? `<div style="font-size:13px;line-height:20px;color:rgba(255,255,255,.78);margin-top:8px">${nl2br(ct.address)}</div>` : ''}
  <div style="font-size:13px;line-height:20px;margin-top:8px">${phone ? `<a href="${esc(telHref(phone))}" style="color:#ffffff;text-decoration:none">${esc(phone)}</a>` : ''}${phone && mail ? '<span style="color:rgba(255,255,255,.45)">&nbsp;&nbsp;·&nbsp;&nbsp;</span>' : ''}${mail ? `<a href="mailto:${esc(mail)}" style="color:#ffffff;text-decoration:none">${esc(mail)}</a>` : ''}</div>
  ${links.length ? `<div style="font-size:12.5px;line-height:20px;margin-top:14px">${links.map(l => `<a href="${esc(l[1])}" style="color:${C.yellow};text-decoration:none;font-weight:600">${l[0]}</a>`).join('<span style="color:rgba(255,255,255,.4)">&nbsp;&nbsp;/&nbsp;&nbsp;</span>')}</div>` : ''}
  ${note ? `<div style="font-size:11.5px;line-height:17px;color:rgba(255,255,255,.6);margin-top:18px;border-top:1px solid rgba(255,255,255,.18);padding-top:14px">${note}</div>` : ''}
  <div style="font-size:11.5px;line-height:17px;margin-top:${note ? 6 : 18}px"><a href="${esc(base)}" style="color:rgba(255,255,255,.75);text-decoration:none">${esc(base.replace(/^https?:\/\//, ''))}</a></div>
</td></tr>`;
}
const button = (href, label, bg, fg, border) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="btn" style="display:inline-table"><tr><td align="center" style="border-radius:30px;background:${bg};${border ? `border:1.5px solid ${border};` : ''}"><a href="${esc(href)}" style="display:inline-block;padding:14px 28px;font-family:${FONT};font-size:15px;font-weight:700;line-height:18px;color:${fg};text-decoration:none;border-radius:30px">${esc(label)}</a></td></tr></table>`;

/* ---------- 1. e-mail to the parent ---------- */
function renderApplicant({ sub, d, cfg, base, ctx }) {
  const v = vars(sub, d); const m = cfg.mail || {};
  const ct = ctx.contact || {}; const phone = ct.admissions_phone || ct.phone || '';
  const f = s => esc(fill(s, v));
  const summary = [['Student', d.student], ['Applying for', [d.grade, d.level].filter(Boolean).join(' · ')], ['Date of birth', fmtDob(d.dob)], ['Submitted', fmtDT(sub.created_at || new Date())]].filter(r => r[1]);
  const dots = [C.blue, C.yellow, C.green, C.red, C.blue, C.yellow];
  const steps = (m.steps || []).filter(s => s && (s.title || s.text));
  const body = `
<tr><td class="px" style="padding:44px 48px 8px;font-family:${FONT}">
  ${m.eyebrow ? `<div style="font-size:11.5px;letter-spacing:2.4px;text-transform:uppercase;font-weight:700;color:${C.foot}">${f(m.eyebrow)}</div>` : ''}
  <h1 class="h1" style="margin:12px 0 0;font-family:${SERIF};font-weight:normal;font-size:34px;line-height:40px;color:${C.ink}">${f(m.title)}</h1>
  ${m.text ? `<p style="margin:16px 0 0;font-size:16px;line-height:26px;color:${C.ink2}">${nl2br(fill(m.text, v))}</p>` : ''}
</td></tr>
<tr><td class="px" style="padding:28px 48px 0">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.cream};border-radius:16px"><tr>
    <td class="stack refc" valign="top" width="44%" style="padding:24px 22px 24px 26px;font-family:${FONT};border-right:1px solid ${C.line}">
      <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;font-weight:700;color:${C.mut}">Your reference</div>
      <div style="font-family:${SERIF};font-size:21px;line-height:28px;color:${C.ink};margin-top:6px;white-space:nowrap">${esc(sub.ref)}</div>
      <div style="font-size:12.5px;line-height:18px;color:${C.mut};margin-top:6px">Please quote it when you contact us.</div>
    </td>
    <td class="stack stack-gap" valign="top" style="padding:20px 26px;font-family:${FONT}">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${summary.map(r => `<tr><td style="padding:4px 0;font-size:12.5px;color:${C.mut};white-space:nowrap;vertical-align:top" width="96">${r[0]}</td><td style="padding:4px 0 4px 10px;font-size:14px;color:${C.ink};font-weight:600">${esc(r[1])}</td></tr>`).join('')}</table>
    </td>
  </tr></table>
</td></tr>
${steps.length ? `<tr><td class="px" style="padding:36px 48px 0;font-family:${FONT}">
  ${m.steps_title ? `<div style="font-family:${SERIF};font-size:22px;line-height:28px;color:${C.ink};margin-bottom:6px">${f(m.steps_title)}</div>` : ''}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${steps.map((s, i) => `<tr>
    <td valign="top" width="44" style="padding:16px 0 0"><div style="width:34px;height:34px;border-radius:17px;background:${dots[i % dots.length]};color:${i % dots.length === 1 ? C.ink : '#ffffff'};font-size:15px;font-weight:700;line-height:34px;text-align:center;font-family:${FONT}">${i + 1}</div></td>
    <td valign="top" style="padding:16px 0 ${i === steps.length - 1 ? 0 : 16}px 8px;${i === steps.length - 1 ? '' : `border-bottom:1px solid ${C.line};`}">
      <div style="font-size:16px;line-height:22px;font-weight:700;color:${C.ink};padding-top:6px">${f(s.title)}</div>
      ${s.text ? `<div style="font-size:14.5px;line-height:22px;color:${C.ink2};margin-top:4px">${nl2br(fill(s.text, v))}</div>` : ''}
    </td></tr>`).join('')}</table>
</td></tr>` : ''}
${m.button ? `<tr><td class="px" style="padding:34px 48px 0;font-family:${FONT}">${button(abs(base, m.button_url || '/contact'), fill(m.button, v), C.yellow, C.ink)}
  ${phone ? `<div style="font-size:14px;line-height:22px;color:${C.ink2};margin-top:14px">Prefer to talk? Call us on <a href="${esc(telHref(phone))}" style="color:${C.ink};font-weight:700;text-decoration:none">${esc(phone)}</a></div>` : ''}
</td></tr>` : ''}
<tr><td class="px" style="padding:34px 48px 44px;font-family:${FONT}">${m.signoff ? `<div style="font-size:15px;line-height:24px;color:${C.ink2}">${nl2br(fill(m.signoff, v))}</div>` : ''}</td></tr>`;
  const html = frame({ base, preheader: fill(m.text || m.title, v).slice(0, 140), body, footer: footerHtml(base, ctx, m.note ? nl2br(fill(m.note, v)) : '') });
  const text = [fill(m.title, v), '', fill(m.text, v), '', `Your reference: ${sub.ref}`].concat(summary.map(r => `${r[0]}: ${r[1]}`))
    .concat(steps.length ? ['', fill(m.steps_title, v)].concat(steps.map((s, i) => `${i + 1}. ${fill(s.title, v)} — ${fill(s.text, v)}`)) : [])
    .concat(m.button ? ['', `${fill(m.button, v)}: ${abs(base, m.button_url || '/contact')}`] : []).concat(phone ? [`Phone: ${phone}`] : []).concat(['', fill(m.signoff, v), '', fill(m.note, v)]).join('\n');
  return { subject: fill(m.subject || 'Your application · {ref}', v), html, text };
}

/* ---------- 2. info e-mail to the admissions team ---------- */
const LABELS = [['student', 'Student'], ['dob', 'Date of birth'], ['grade', 'Grade'], ['level', 'Level'], ['school', 'Current school'], ['parent', 'Parent'], ['relation', 'Relationship'], ['phone', 'Phone'], ['email', 'E-mail'], ['visit', 'Visit preference'], ['heard', 'Heard about us'], ['coordinator', 'Coordinator'], ['visit_date', 'Visit date'], ['visit_time', 'Visit time'], ['child_age', 'Child age'], ['whatsapp', 'WhatsApp'], ['landing', 'Landing page'], ['lang', 'Language'], ['utm_source', 'Ad source'], ['utm_campaign', 'Ad campaign'], ['source', 'Form']];
function renderTeam({ sub, d, base }) {
  const age = ageOn(d.dob); const lp = d.source === 'landing';
  const SHOW = LABELS.filter(([k]) => d[k] && !(lp && (k === 'visit' || k === 'source')));
  const val = (k, x) => {
    if (k === 'dob') return esc(fmtDob(x)) + (age !== '' ? ` <span style="color:${C.mut}">· ${age} yrs</span>` : '');
    if (k === 'phone') return `<a href="${esc(telHref(x))}" style="color:${C.ink};font-weight:600;text-decoration:none">${esc(x)}</a>`;
    if (k === 'email') return `<a href="mailto:${esc(x)}" style="color:${C.ink};font-weight:600">${esc(x)}</a>`;
    if (k === 'visit_date') return esc(fmtDob(x));
    if (k === 'landing') return esc('/' + x);
    return esc(x);
  };
  const rows = SHOW.map(([k, l], i) => `<tr><td width="150" style="padding:11px 16px;font-size:13px;color:${C.mut};${i ? `border-top:1px solid ${C.line};` : ''}vertical-align:top">${l}</td><td style="padding:11px 16px;font-size:14.5px;color:${C.ink};${i ? `border-top:1px solid ${C.line};` : ''}">${val(k, d[k])}</td></tr>`).join('');
  const crm = abs(base, '/admin/crm/' + sub.id);
  const body = `
<tr><td class="px" style="padding:40px 44px 0;font-family:${FONT}">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="background:${C.green};border-radius:20px;padding:6px 14px;font-size:11.5px;letter-spacing:1.6px;text-transform:uppercase;font-weight:700;color:#ffffff">${lp ? (d.request === 'price' ? 'Fee information request' : 'Campus visit request') : 'New application'}</td></tr></table>
  <h1 class="h1" style="margin:16px 0 0;font-family:${SERIF};font-weight:normal;font-size:32px;line-height:38px;color:${C.ink}">${esc(d.student || sub.name)}</h1>
  <div style="font-size:16px;line-height:24px;color:${C.ink2};margin-top:6px">${esc(lp ? (d.request === 'price' ? ['Send the fees via WhatsApp', d.child_age ? 'child ' + d.child_age + ' yrs' : '', '/' + d.landing] : [fmtDob(d.visit_date), d.visit_time, '/' + d.landing]).filter(Boolean).join(' · ') : [d.grade, d.level].filter(Boolean).join(' · '))}</div>
  <div style="font-size:13px;line-height:20px;color:${C.mut};margin-top:8px">${esc(sub.ref)} · received ${esc(fmtDT(sub.created_at || new Date()))}</div>
</td></tr>
<tr><td class="px" style="padding:26px 44px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.cream};border-radius:14px;font-family:${FONT}">${rows}</table></td></tr>
<tr><td class="px" style="padding:28px 44px 40px;font-family:${FONT}">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
    <td class="stack" style="padding:0 10px 10px 0">${button(crm, 'Open in CRM →', C.ink, '#ffffff')}</td>
    ${d.phone ? `<td class="stack" style="padding:0 10px 10px 0">${button(telHref(d.phone), 'Call ' + (first(d.parent) || 'parent'), '#ffffff', C.ink, C.ink)}</td>` : ''}
    ${d.email ? `<td class="stack" style="padding:0 0 10px 0">${button('mailto:' + d.email + '?subject=' + encodeURIComponent('AISA · ' + sub.ref), 'Reply by e-mail', '#ffffff', C.ink, C.ink)}</td>` : ''}
  </tr></table>
</td></tr>`;
  const html = frame({ base, preheader: `${d.student || ''} · ${d.grade || ''} · ${d.parent || ''} ${d.phone || ''}`, body, footer: footerHtml(base, {}, 'You receive this because you are listed as an info recipient in AISA CMS → CRM settings.') });
  const text = [`${lp ? (d.request === 'price' ? 'Fee information request' : 'Campus visit request') : 'New application'} · ${sub.ref}`, ''].concat(SHOW.map(([k, l]) => `${l}: ${k === 'dob' ? fmtDob(d[k]) : d[k]}`)).concat(['', 'Open in CRM: ' + crm]).join('\n');
  return { subject: lp ? (d.request === 'price' ? `Fee information request · ${sub.name} · /${d.landing}` : `Campus visit request · ${sub.name} · ${fmtDob(d.visit_date)} · /${d.landing}`) : `New application · ${d.student || sub.name} · ${d.grade || ''}`.replace(/ · $/, ''), html, text };
}

async function context() { const S = await store.getSettings(); return { contact: S.contact || {}, social: S.social || {} }; }

/* send one of the e-mails for a submission and write the result to the activity log */
async function send(kind, subId, { base, user = '', onlyAll = false } = {}) {
  const sub = await db.one("SELECT * FROM submissions WHERE id=? AND type='application'", [subId]);
  if (!sub) return { ok: false, error: 'not found' };
  const d = store.parse(sub.data, {}); const cfg = await settings(); const ctx = await context();
  const tr = await mailer.transport();
  const logKind = kind === 'applicant' ? 'mail_applicant' : 'mail_team';
  if (!tr) { await log(subId, logKind, 'SMTP', false, user); return { ok: false, error: 'smtp' }; }
  let to, msg;
  if (kind === 'applicant') { to = emails([d.email || sub.email]); msg = renderApplicant({ sub, d, cfg, base, ctx }); }
  else { to = emails(cfg.team_to); if (!to.length) to = emails(tr.s.notify_application || tr.s.notify_default); if (onlyAll) to = []; to = mailer.withAll(to, tr.s); msg = renderTeam({ sub, d, base }); }
  if (!to.length) { await log(subId, logKind, 'no-recipient', false, user); return { ok: false, error: 'no-recipient' }; }
  const ct = ctx.contact; const replyTo = kind === 'applicant' ? (emails([cfg.reply_to])[0] || emails([ct.admissions_email, ct.email])[0]) : (emails([d.email])[0]);
  try {
    await tr.t.sendMail({ from: tr.s.smtp_from || tr.s.smtp_user, to, replyTo: replyTo || undefined, subject: msg.subject, html: msg.html, text: msg.text });
    await log(subId, logKind, to.join(', '), true, user);
    return { ok: true, to };
  } catch (e) {
    console.error('[crm mail]', e.message);
    await log(subId, logKind, to.join(', ') + ' — ' + e.message, false, user);
    return { ok: false, error: e.message };
  }
}


/* ---------- 3. automatic "we received it" e-mail to the person who sent the form ----------
   contact / newsletter / job (English site) and landing visit / fee requests (in the landing's language) */
const ACK = {
  en: { visit: { sub: 'Your campus visit request · {ref}', ey: 'Visit request received', t: 'Thank you, {first}.', x: 'We have your campus visit request. We will contact you within one working day to confirm the time.', btn: 'Message us on WhatsApp', alt: 'Visit our website' },
        price: { sub: 'Your fee information request · {ref}', ey: 'Request received', t: 'Thank you, {first}.', x: 'We have your request. We will send the current fees for your child\'s level and the payment options on WhatsApp shortly.', btn: 'Book a campus visit' },
        contact: { sub: 'We received your message · {ref}', ey: 'Message received', t: 'Thank you, {first}.', x: 'We have your message and will reply within one working day.', btn: 'Visit our website' },
        newsletter: { sub: 'Welcome to AISA news', ey: 'Subscription confirmed', t: 'You\'re on the list.', x: 'Thank you for subscribing. We will share school news, upcoming events and stories from our community.', btn: 'Read the latest news' },
        job: { sub: 'We received your application · {ref}', ey: 'Application received', t: 'Thank you, {first}.', x: 'We have your application and CV. Our team will review it and contact you if your profile matches the role.', btn: 'Visit our website' },
        L: { ref: 'Reference', date: 'Visit day', time: 'Time', age: 'Child\'s age', subject: 'Subject', message: 'Your message', position: 'Position', email: 'E-mail', yrs: 'years', call: 'Prefer to talk? Call us on', sign: 'Warm regards,\nAISA Admissions' } },
  tr: { visit: { sub: 'Kampüs ziyareti talebiniz · {ref}', ey: 'Ziyaret talebiniz alındı', t: 'Teşekkürler, {first}.', x: 'Kampüs ziyareti talebinizi aldık. Saati teyit etmek için 1 iş günü içinde sizinle iletişime geçeceğiz.', btn: 'WhatsApp\'tan yazın', alt: 'Web sitemizi ziyaret edin' },
        price: { sub: 'Ücret bilgisi talebiniz · {ref}', ey: 'Talebiniz alındı', t: 'Teşekkürler, {first}.', x: 'Talebinizi aldık. Çocuğunuzun kademesine göre güncel ücretleri ve ödeme seçeneklerini kısa süre içinde WhatsApp\'tan göndereceğiz.', btn: 'Kampüs ziyareti planlayın' },
        L: { ref: 'Referans no', date: 'Ziyaret günü', time: 'Saat', age: 'Çocuğun yaşı', yrs: 'yaş', call: 'Telefonla görüşmek isterseniz:', sign: 'Sevgilerimizle,\nAISA Kabul Ofisi' } },
  ru: { visit: { sub: 'Ваша заявка на визит · {ref}', ey: 'Заявка на визит получена', t: 'Спасибо, {first}!', x: 'Мы получили вашу заявку на визит в кампус и свяжемся с вами в течение одного рабочего дня, чтобы подтвердить время.', btn: 'Написать в WhatsApp', alt: 'Наш сайт' },
        price: { sub: 'Запрос стоимости обучения · {ref}', ey: 'Запрос получен', t: 'Спасибо, {first}!', x: 'Мы получили ваш запрос и скоро пришлём в WhatsApp актуальную стоимость для ступени вашего ребёнка и варианты оплаты.', btn: 'Записаться на визит' },
        L: { ref: 'Номер заявки', date: 'День визита', time: 'Время', age: 'Возраст ребёнка', yrs: 'лет', call: 'Хотите поговорить? Звоните:', sign: 'С уважением,\nприёмная комиссия AISA' } },
  uk: { visit: { sub: 'Ваша заявка на візит · {ref}', ey: 'Заявку на візит отримано', t: 'Дякуємо, {first}!', x: 'Ми отримали вашу заявку на візит до кампусу та зв\'яжемося з вами протягом одного робочого дня, щоб підтвердити час.', btn: 'Написати у WhatsApp', alt: 'Наш сайт' },
        price: { sub: 'Запит вартості навчання · {ref}', ey: 'Запит отримано', t: 'Дякуємо, {first}!', x: 'Ми отримали ваш запит і незабаром надішлемо у WhatsApp актуальну вартість для ступеня вашої дитини та варіанти оплати.', btn: 'Записатися на візит' },
        L: { ref: 'Номер заявки', date: 'День візиту', time: 'Час', age: 'Вік дитини', yrs: 'років', call: 'Бажаєте поговорити? Телефонуйте:', sign: 'З повагою,\nприймальна комісія AISA' } },
};
function renderAck({ kind, sub, d, base, ctx }) {
  const lang = kind === 'visit' || kind === 'price' ? (ACK[d.lang] ? d.lang : 'en') : 'en';
  const P = Object.assign({}, ACK.en[kind], (ACK[lang] || {})[kind]); const W = Object.assign({}, ACK.en.L, (ACK[lang] || {}).L);
  const ct = ctx.contact || {}; const phone = ct.admissions_phone || ct.phone || '';
  const v = { first: first(d.parent || d.name || sub.name) || '', ref: sub.ref };
  const fmtDay = s => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return s; try { return new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12))); } catch (e) { return fmtDob(s); } };
  const rows = (kind === 'visit' ? [[W.date, fmtDay(d.visit_date)], [W.time, d.visit_time], [W.age, d.child_age && /^\d+$/.test(d.child_age) ? d.child_age + ' ' + W.yrs : d.child_age]]
    : kind === 'price' ? [[W.age, d.child_age && /^\d+$/.test(d.child_age) ? d.child_age + ' ' + W.yrs : d.child_age]]
    : kind === 'contact' ? [[W.subject, d.subject], [W.message, String(d.message || '').slice(0, 400) + (String(d.message || '').length > 400 ? '…' : '')]]
    : kind === 'job' ? [[W.position, d.position]] : kind === 'newsletter' ? [[W.email, d.email || sub.email]] : []).filter(r => r[1]);
  const wa = String(ctx.wa || '').replace(/\D/g, '').replace(/^0(?=5)/, '90');
  const btn = kind === 'visit' ? (wa ? [`https://wa.me/${wa}`, P.btn] : [base, P.alt]) : kind === 'price' ? [abs(base, '/' + (d.landing || '')), P.btn] : kind === 'newsletter' ? [abs(base, '/news'), P.btn] : [base, P.btn];
  const body = `
<tr><td class="px" style="padding:44px 48px 8px;font-family:${FONT}">
  <div style="font-size:11.5px;letter-spacing:2.4px;text-transform:uppercase;font-weight:700;color:${C.green}">✓ ${esc(P.ey)}</div>
  <h1 class="h1" style="margin:12px 0 0;font-family:${SERIF};font-weight:normal;font-size:34px;line-height:40px;color:${C.ink}">${esc(fill(P.t, v))}</h1>
  <p style="margin:16px 0 0;font-size:16px;line-height:26px;color:${C.ink2}">${nl2br(fill(P.x, v))}</p>
</td></tr>
<tr><td class="px" style="padding:28px 48px 0">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.cream};border-radius:16px"><tr><td style="padding:20px 26px;font-family:${FONT}">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr><td style="padding:5px 0;font-size:12.5px;color:${C.mut};white-space:nowrap;vertical-align:top" width="130">${esc(W.ref)}</td><td style="padding:5px 0 5px 10px;font-family:${SERIF};font-size:18px;color:${C.ink}">${esc(sub.ref)}</td></tr>
      ${rows.map(r => `<tr><td style="padding:5px 0;font-size:12.5px;color:${C.mut};white-space:nowrap;vertical-align:top" width="130">${esc(r[0])}</td><td style="padding:5px 0 5px 10px;font-size:14.5px;line-height:21px;color:${C.ink};font-weight:600">${nl2br(r[1])}</td></tr>`).join('')}
    </table>
  </td></tr></table>
</td></tr>
<tr><td class="px" style="padding:30px 48px 0;font-family:${FONT}">${button(btn[0], btn[1], kind === 'visit' && wa ? '#25D366' : C.yellow, kind === 'visit' && wa ? '#ffffff' : C.ink)}
  ${phone ? `<div style="font-size:14px;line-height:22px;color:${C.ink2};margin-top:14px">${esc(W.call)} <a href="${esc(telHref(phone))}" style="color:${C.ink};font-weight:700;text-decoration:none">${esc(phone)}</a></div>` : ''}
</td></tr>
<tr><td class="px" style="padding:30px 48px 44px;font-family:${FONT}"><div style="font-size:15px;line-height:24px;color:${C.ink2}">${nl2br(W.sign)}</div></td></tr>`;
  const html = frame({ base, preheader: fill(P.x, v).slice(0, 140), body, footer: footerHtml(base, ctx, '') }).replace('<html lang="en">', `<html lang="${lang}">`);
  const text = [fill(P.t, v), '', fill(P.x, v), '', `${W.ref}: ${sub.ref}`].concat(rows.map(r => `${r[0]}: ${r[1]}`)).concat(['', `${btn[1]}: ${btn[0]}`]).concat(phone ? [`${W.call} ${phone}`] : []).concat(['', W.sign]).join('\n');
  return { subject: fill(P.sub, v), html, text };
}
/* send the acknowledgement for any submission that has an e-mail address — never throws */
async function ack(subId, base) {
  try {
    const cfg = await settings(); if (cfg.applicant_on === false) return;
    const sub = await db.one('SELECT * FROM submissions WHERE id=?', [subId]); if (!sub) return;
    const d = store.parse(sub.data, {});
    const to = emails([sub.email || d.email]); if (!to.length) return;
    const kind = sub.type === 'application' ? (d.source === 'landing' ? (d.request === 'price' ? 'price' : 'visit') : null) : sub.type;
    if (!kind || !ACK.en[kind]) return;
    const tr = await mailer.transport(); if (!tr) return;
    const ctx = await context(); const ct = ctx.contact || {};
    if (d.landing) { const LP = (await store.list('landings', { all: true })).find(x => x._slug === d.landing); ctx.wa = LP && LP.whatsapp; }
    if (!ctx.wa) ctx.wa = (await store.getSetting('ai')).whatsapp || '';
    const m = renderAck({ kind, sub, d, base, ctx });
    await tr.t.sendMail({ from: tr.s.smtp_from || tr.s.smtp_user, to, replyTo: emails([cfg.reply_to, ct.admissions_email, ct.email])[0] || undefined, subject: m.subject, html: m.html, text: m.text });
    if (sub.type === 'application') await log(subId, 'mail_applicant', to.join(', '));
  } catch (e) { console.error('[ack mail]', e.message); if (subId) await log(subId, 'mail_applicant', e.message, false); }
}

/* base URL for links/images in e-mails: CRM setting → SITE_URL in .env → the current request */
async function baseUrl(req) {
  const cfg = await settings();
  const u = String(cfg.site_url || process.env.SITE_URL || '').trim();
  if (/^https?:\/\/[^\s/]+/i.test(u)) return u.replace(/\/+$/, '');
  return `${req.protocol}://${req.get('host')}`;
}

/* called by the public form after an application is saved — never throws */
async function onApplication(subId, base) {
  try {
    const cfg = await settings();
    if (cfg.team_on !== false) await send('team', subId, { base });
    else { const tr = await mailer.transport(); if (tr && mailer.list(tr.s.notify_all).length) await send('team', subId, { base, onlyAll: true }); }
    const row = await db.one('SELECT email, data FROM submissions WHERE id=?', [subId]);
    if (cfg.applicant_on !== false && row && emails([row.email]).length) {
      if (store.parse(row.data, {}).source === 'landing') await ack(subId, base); else await send('applicant', subId, { base });
    }
  } catch (e) { console.error('[crm]', e.message); }
}

/* preview with the latest application, or with sample data */
async function preview(kind, base) {
  const last = await db.one("SELECT * FROM submissions WHERE type='application' ORDER BY id DESC LIMIT 1");
  const sub = last || { id: 0, ref: 'AISA-7K2Q9M', name: 'Ayşe Yılmaz', created_at: new Date() };
  const d = last ? store.parse(last.data, {}) : { student: 'Deniz Yılmaz', dob: '2019-05-14', grade: 'Grade 1', level: 'Primary School', school: 'Little Stars Kindergarten', parent: 'Ayşe Yılmaz', relation: 'Mother', phone: '0532 123 45 67', email: 'ayse@example.com', visit: 'Weekday morning', heard: 'A friend', coordinator: 'Primary coordinator', source: 'admissions' };
  return kind === 'team' ? renderTeam({ sub, d, base }) : renderApplicant({ sub, d, cfg: await settings(), base, ctx: await context() });
}
async function sendTest(kind, to, base) {
  const tr = await mailer.transport(); if (!tr) throw new Error('SMTP settings are missing');
  const m = await preview(kind, base);
  await tr.t.sendMail({ from: tr.s.smtp_from || tr.s.smtp_user, to, subject: '[TEST] ' + m.subject, html: m.html, text: m.text });
}

module.exports = { ack, renderAck, baseUrl, STAGES, STAGE_KEYS, settings, log, send, onApplication, preview, sendTest, fmtDob, ageOn, emails, frame, footerHtml };
