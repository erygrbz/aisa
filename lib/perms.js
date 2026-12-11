'use strict';
/* User permissions. Administrators can do everything. Other users only see and use the areas ticked in their profile.
   users.perms = NULL means "every non-admin area" (the behaviour of editors before v1.9). */
const schema = require('../schema');

const L = (tr, en) => ({ tr, en });
function catalog() {
  return [
    { key: 'subs', label: L('Başvurular ve mesajlar', 'Applications & messages'), items: [
      { k: 'crm', label: L('Başvurular (CRM) — görme, aşama değiştirme, not ekleme', 'Applications (CRM) — view, change stage, add notes') },
      { k: 'crm_export', label: L('Başvuruları Excel olarak indirme', 'Download applications as Excel'), needs: 'crm' },
      { k: 'inbox', label: L('Tüm talepler: iletişim mesajları ve bülten aboneleri', 'Inbox: contact messages and newsletter') },
      { k: 'jobs', label: L('İş başvuruları ve CV\'ler', 'Job applications and CVs') },
    ] },
    { key: 'openday', label: L('Open Day', 'Open Day'), items: [
      { k: 'openday', label: L('Open Day kayıtları — görme, durum değiştirme, not', 'Open Day registrations — view, change status, notes') },
      { k: 'openday_export', label: L('Open Day kayıtlarını Excel olarak indirme', 'Download Open Day registrations as Excel'), needs: 'openday' },
    ] },
    { key: 'ai', label: L('Yapay zeka', 'AI assistant'), items: [
      { k: 'ai', label: L('Sohbetler, istatistikler ve asistanı öğretme', 'Conversations, statistics and teaching') },
    ] },
    { key: 'marketing', label: L('Dijital pazarlama', 'Digital marketing'), items: [
      { k: 'marketing', label: L('Pazarlama raporları (ziyaret, kampanya, Google arama)', 'Marketing reports (traffic, campaigns, search)') },
      { k: 'set:marketing', label: L('Takip kodları ve çerez izni ayarları', 'Tracking tags and consent settings') },
    ] },
    { key: 'landing', label: L('Landing sayfaları', 'Landing pages'), items: [
      { k: 'landing', label: L('Reklam landing sayfaları — düzenleme, kopyalama, istatistik', 'Ad landing pages — edit, duplicate, statistics') },
    ] },
    { key: 'pages', label: L('Sayfalar', 'Pages'), items: Object.entries(schema.pages).map(([k, d]) => ({ k: 'page:' + k, label: d.label })) },
    { key: 'content', label: L('İçerik', 'Content'), items: Object.entries(schema.collections).filter(([, d]) => !d.hidden).map(([k, d]) => ({ k: 'c:' + k, label: d.label }))
      .concat([{ k: 'media', label: L('Medya kütüphanesi (silme dahil)', 'Media library (incl. delete)') }]) },
    { key: 'settings', label: L('Ayarlar', 'Settings'), items: Object.entries(schema.settings).filter(([k, d]) => !d.adminOnly && k !== 'marketing').map(([k, d]) => ({ k: 'set:' + k, label: d.label })) },
  ];
}
const ALL = () => catalog().flatMap(g => g.items.map(i => i.k));
const PRESETS = () => {
  const all = ALL();
  return {
    all,
    admissions: ['crm', 'crm_export', 'openday', 'openday_export', 'inbox', 'ai', 'landing', 'marketing'],
    content: all.filter(k => k.startsWith('page:') || k.startsWith('c:') || k === 'media'),
    none: [],
  };
};

/* the permission list stored for a user row → array of keys (admins: null = everything) */
function list(u) {
  if (!u) return [];
  if (u.role === 'admin') return null;
  if (u.perms == null || u.perms === '') return ALL();
  let a = []; try { a = JSON.parse(u.perms); } catch (e) { a = []; }
  const ok = new Set(ALL());
  return (Array.isArray(a) ? a : []).filter(k => ok.has(k));
}
/* clean what the form sent */
function fromForm(v) {
  const ok = new Set(ALL());
  const a = (Array.isArray(v) ? v : v ? [v] : []).map(String).filter(k => ok.has(k));
  if (a.includes('crm_export') && !a.includes('crm')) a.splice(a.indexOf('crm_export'), 1);
  if (a.includes('openday_export') && !a.includes('openday')) a.splice(a.indexOf('openday_export'), 1);
  return [...new Set(a)];
}
function checker(u) {
  const l = list(u);
  if (l === null) return () => true;
  const s = new Set(l);
  return k => (Array.isArray(k) ? k.some(x => s.has(x)) : typeof k === 'function' ? l.some(k) : s.has(k));
}
const isContent = k => k.startsWith('page:') || k.startsWith('c:') || k.startsWith('set:') || k === 'media';

/* which permission a request inside /admin needs. Returns null (no check), 'admin', a key, or an array (any of). */
function required(method, p) {
  const seg = p.split('/').filter(Boolean);
  const a = seg[0] || '';
  if (!a || ['profile', 'logout', 'lang', 'login', 'setup'].includes(a)) return null;
  if (a === 'users' || a === 'email') return 'admin';
  if (a === 'crm') return seg[1] === 'export.xlsx' ? 'crm_export' : 'crm';
  if (a === 'ai') return 'ai';
  if (a === 'openday') return seg[1] === 'export.xlsx' ? 'openday_export' : 'openday';
  if (a === 'inbox') return ['inbox', 'jobs', 'crm', 'openday']; /* the route checks the message type */
  if (a === 'landing') return 'landing';
  if (a === 'marketing') return 'marketing';
  if (a === 'c') return seg[1] === 'ai_knowledge' ? 'ai' : seg[1] === 'landings' ? 'landing' : 'c:' + (seg[1] || '');
  if (a === 'pages') return seg[1] ? 'page:' + seg[1] : isContent;
  if (a === 'settings') { const d = schema.settings[seg[1]]; return !d || d.adminOnly ? 'admin' : 'set:' + seg[1]; }
  if (a === 'media.json') return isContent; /* media picker inside editors */
  if (a === 'media') return seg[1] === 'upload' ? isContent : 'media';
  return null;
}
/* message types in the inbox → permission */
const TYPE_PERM = { application: 'crm', contact: 'inbox', newsletter: 'inbox', job: 'jobs' };

module.exports = { catalog, ALL, PRESETS, list, fromForm, checker, required, TYPE_PERM };
