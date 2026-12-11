'use strict';
const nodemailer = require('nodemailer');
const store = require('./store');
const { esc } = require('./util');

async function transport() {
  const s = await store.getSetting('email');
  if (!s.smtp_host || !s.smtp_user) return null;
  /* common Google mix-ups: smtp.google.com / gmail.com / smtp-relay → the sending server is smtp.gmail.com;
     Google shows app passwords as "abcd efgh ijkl mnop" — the spaces are not part of it */
  let host = String(s.smtp_host).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (/^(smtp\.google\.com|google\.com|gmail\.com|smtp\.gmail|mail\.google\.com|smtp\.googlemail\.com)$/.test(host)) host = 'smtp.gmail.com';
  const gmail = host === 'smtp.gmail.com';
  const port = +(String(s.smtp_port || '').trim() || 465);
  const pass = gmail ? String(s.smtp_pass || '').replace(/\s+/g, '') : s.smtp_pass;
  return {
    t: nodemailer.createTransport({
      host, port, secure: port === 465,
      auth: { user: String(s.smtp_user).trim(), pass },
      connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 30000,
    }),
    s: Object.assign({}, s, { smtp_from: s.smtp_from || (gmail ? `AISA <${String(s.smtp_user).trim()}>` : s.smtp_from) }), gmail,
  };
}

/* every request (contact, application, landing, Open Day, job, newsletter) is also copied to these addresses */
const list = v => String(v || '').split(/[,;\s]+/).map(x => x.trim()).filter(x => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(x));
const withAll = (to, s) => { const seen = new Set(); return list([].concat(to || []).join(',')).concat(list(s && s.notify_all)).filter(x => { const k = x.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }); };

const LABELS = { name: 'Name', email: 'E-mail', phone: 'Phone', subject: 'Subject', message: 'Message', topic: 'Topic', position: 'Position', level: 'Level', grade: 'Grade', source: 'Source', page: 'Page' };
/* Send a notification about a new submission. Never throws — form submissions must not fail because of e-mail. */
async function notify(type, sub) {
  try {
    const tr = await transport();
    if (!tr) return false;
    const to = withAll(list(tr.s['notify_' + type] || tr.s.notify_default), tr.s);
    if (!to.length) return false;
    const titles = { application: 'New application', contact: 'New contact message', job: 'New job application', newsletter: 'New newsletter subscriber' };
    const rows = Object.entries(sub.data || {}).filter(([k, v]) => v !== '' && v != null && typeof v !== 'object')
      .map(([k, v]) => `<tr><td style="padding:8px 14px;color:#7D7062;border-bottom:1px solid #EDE6DC;white-space:nowrap;vertical-align:top">${esc(LABELS[k] || k)}</td><td style="padding:8px 14px;border-bottom:1px solid #EDE6DC;white-space:pre-wrap">${esc(v)}</td></tr>`).join('');
    await tr.t.sendMail({
      from: tr.s.smtp_from || tr.s.smtp_user,
      to,
      replyTo: sub.email || undefined,
      subject: `[AISA] ${titles[type] || 'New submission'} · ${sub.ref}`,
      html: `<div style="background:#EFEAE3;padding:24px 12px;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;color:#26211D"><div style="max-width:600px;margin:0 auto;background:#fff;border-radius:14px;overflow:hidden">
        <div style="height:5px;background:linear-gradient(90deg,#53B8EA 0 25%,#FDC821 25% 50%,#8A1531 50% 75%,#40A54A 75%)"></div><div style="padding:24px 26px">
        <p style="margin:0 0 4px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#8A1531;font-weight:600">AISA · ${esc(titles[type] || 'New submission')}</p>
        <h2 style="font-family:Georgia,serif;font-weight:normal;font-size:24px;margin:0 0 6px">${esc(sub.data && sub.data.name || sub.ref)}</h2><p style="margin:0 0 18px;color:#7D7062">Reference: <b>${esc(sub.ref)}</b></p>
        <table style="border-collapse:collapse;width:100%">${rows}</table>
        ${sub.link ? `<p style="margin:22px 0 0"><a href="${esc(sub.link)}" style="display:inline-block;background:#26211D;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:600">Open in the admin panel →</a></p>` : '<p style="margin-top:20px;color:#7D7062">Open the admin panel to see and manage this submission.</p>'}
        </div></div></div>`,
    });
    return true;
  } catch (e) {
    console.error('[mail]', e.message);
    return false;
  }
}

/* explain the usual SMTP errors in plain words (shown in the panel) */
function explain(e, gmail) {
  const m = String((e && (e.response || e.message)) || e || '');
  if ((e && e.code === 'EAUTH') || /\b535\b|Username and Password not accepted|BadCredentials|Invalid login/i.test(m))
    return gmail ? 'Gmail şifreyi kabul etmedi. Normal Gmail şifresi çalışmaz: Google Hesabı → Güvenlik → 2 Adımlı Doğrulama açık olmalı → "Uygulama şifreleri" ile 16 haneli bir şifre oluşturup Şifre alanına onu yazın. (' + m.slice(0, 120) + ')'
      : 'Kullanıcı adı veya şifre kabul edilmedi. (' + m.slice(0, 120) + ')';
  if (/ETIMEDOUT|ECONNREFUSED|ECONNECTION|ESOCKET|timeout|EHOSTUNREACH/i.test(m + (e && e.code)))
    return 'Sunucu mail sunucusuna bağlanamadı (port kapalı olabilir). Hosting firmasından (Veridyen) giden SMTP 465 ve 587 portlarının açılmasını isteyin; olmazsa Port alanında 587 deneyin. (' + m.slice(0, 120) + ')';
  if (/ENOTFOUND|EDNS|getaddrinfo/i.test(m)) return 'Mail sunucusu adresi bulunamadı. Gmail / Google Workspace için: smtp.gmail.com (' + m.slice(0, 80) + ')';
  if (/certificate|self.signed|TLS|SSL/i.test(m)) return 'Güvenli bağlantı kurulamadı. Port 465 ise 587, 587 ise 465 deneyin. (' + m.slice(0, 120) + ')';
  return m.slice(0, 300);
}
async function test(to) {
  const tr = await transport();
  if (!tr) throw new Error('SMTP ayarları eksik: sunucu ve kullanıcı adı girilmeli.');
  const rcpt = withAll([to], tr.s);
  try {
    await tr.t.sendMail({ from: tr.s.smtp_from || tr.s.smtp_user, to: rcpt, subject: 'AISA · test e-postası ✓',
      text: 'Mail ayarları çalışıyor. Sitedeki formlardan gelen talepler artık e-postayla bildirilecek.',
      html: `<div style="background:#EFEAE3;padding:24px 12px;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;color:#26211D"><div style="max-width:560px;margin:0 auto;background:#fff;border-radius:14px;overflow:hidden"><div style="height:5px;background:linear-gradient(90deg,#53B8EA 0 25%,#FDC821 25% 50%,#8A1531 50% 75%,#40A54A 75%)"></div><div style="padding:28px"><div style="font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#40A54A;font-weight:700">✓ Bağlantı başarılı</div><h2 style="font-family:Georgia,serif;font-weight:normal;font-size:26px;margin:8px 0 10px">Mail ayarları çalışıyor.</h2><p style="font-size:15px;line-height:24px;color:#4A423B;margin:0">Sitedeki formlardan gelen talepler (başvuru, landing, Open Day, iletişim, bülten) artık e-postayla bildirilecek; talep gönderenlere de otomatik bilgilendirme maili gidecek.</p><p style="font-size:13px;color:#7D7062;margin:18px 0 0">Alıcılar: ${rcpt.map(esc).join(', ')}</p></div></div></div>` });
  } catch (e) { throw new Error(explain(e, tr.gmail)); }
  return rcpt;
}

module.exports = { notify, test, transport, withAll, list, explain };
