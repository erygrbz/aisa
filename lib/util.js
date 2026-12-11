'use strict';
/* Helpers shared by views and routes */

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* Editors write headings as plain text:
   *word*  -> <em>word</em>   (italic accent in the design)
   new line -> <br>
   Everything else is escaped. */
function em(s, classes) {
  let i = 0;
  return esc(s).replace(/\*([^*]+)\*/g, (m, x) => {
    const c = classes ? classes[i++ % classes.length] : '';
    return `<em${c ? ` class="${c}"` : ''}>${x}</em>`;
  }).replace(/\r?\n/g, '<br>');
}
/* plain text with line breaks */
const br = s => esc(s).replace(/\r?\n/g, '<br>');
/* strip the *markers* for places that need plain text (titles, alt text) */
const plain = s => String(s == null ? '' : s).replace(/\*/g, '').replace(/\s*\n\s*/g, ' ');

const TR_MAP = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', Ç: 'c', Ğ: 'g', İ: 'i', I: 'i', Ö: 'o', Ş: 's', Ü: 'u' };
function slugify(s) {
  return String(s || '').replace(/[çğıöşüÇĞİIÖŞÜ]/g, c => TR_MAP[c] || c).toLowerCase()
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 120) || 'item';
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MON3 = MONTHS.map(m => m.slice(0, 3));
function parseDate(d) {
  if (!d) return null;
  const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return { y: +m[1], m: +m[2], d: +m[3] };
}
function fmtDate(d, style) {
  const p = parseDate(d); if (!p) return '';
  if (style === 'short') return `${p.d} ${MON3[p.m - 1]} ${p.y}`;
  return `${p.d} ${MONTHS[p.m - 1]} ${p.y}`;
}
/* tel: link from a display number */
const telHref = s => 'tel:' + String(s || '').replace(/[^\d+]/g, '');

/* JSON for <script type="application/json"> — safe against </script> injection */
const json = v => JSON.stringify(v == null ? null : v).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

/* safe URL for href/src attributes */
function url(u, fallback) {
  const s = String(u == null ? '' : u).trim();
  const fb = fallback !== undefined ? fallback : '#';
  if (!s) return fb;
  if (/^(javascript|data|vbscript):/i.test(s.replace(/\s/g, ''))) return fb;
  return s;
}

/* youtube / vimeo / mp4 → embeddable info */
function video(u) {
  const s = String(u || '').trim();
  if (!s) return null;
  let m = s.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/);
  if (m) return { kind: 'youtube', src: `https://www.youtube-nocookie.com/embed/${m[1]}?autoplay=1&rel=0` };
  m = s.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (m) return { kind: 'vimeo', src: `https://player.vimeo.com/video/${m[1]}?autoplay=1` };
  if (/\.(mp4|webm)(\?|$)/i.test(s) || s.startsWith('/uploads/')) return { kind: 'file', src: s };
  return null;
}

/* Telegram: "@user", "user" or "https://t.me/user" → { url, label } */
function telegramLink(v) {
  const s = String(v || '').trim();
  if (!s) return null;
  const m = s.match(/^(?:https?:\/\/)?(?:t\.me|telegram\.me)\/([\w+]+)\/?$/i) || s.match(/^@?([A-Za-z][\w]{3,})$/);
  if (!m) return null;
  return { url: 'https://t.me/' + m[1], label: m[1].startsWith('+') ? 't.me/' + m[1] : '@' + m[1] };
}
/* Google Maps → embeddable address.
   Accepts the whole <iframe> code, an embed URL, a normal Google Maps link (place / search / @lat,lng / ?q=),
   or just an address. Returns '' when nothing usable is found. */
function mapEmbed(code) {
  let s = String(code || '').trim();
  if (!s) return '';
  const m = s.match(/src\s*=\s*["']([^"']+)["']/i);
  if (m) s = m[1];
  s = s.replace(/&amp;/g, '&').trim();
  const q = x => 'https://maps.google.com/maps?q=' + encodeURIComponent(x) + '&z=16&output=embed';
  if (/^https:\/\/(www\.)?google\.[a-z.]+\/maps\/embed/i.test(s)) return s;
  if (/^https?:\/\/(www\.|maps\.)?google\.[a-z.]+\/maps/i.test(s) || /^https?:\/\/maps\.google\.[a-z.]+\//i.test(s)) {
    if (/[?&]output=embed/.test(s)) return s.replace(/^http:/, 'https:');
    const c = s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    const place = s.match(/\/maps\/(?:place|search)\/([^/@?]+)/);
    let query = '';
    try { const u = new URL(s); query = u.searchParams.get('q') || u.searchParams.get('query') || ''; } catch (e) { /* ignore */ }
    if (place) return q(decodeURIComponent(place[1]).replace(/\+/g, ' ') + (c ? '' : ''));
    if (query) return q(query);
    if (c) return q(c[1] + ',' + c[2]);
    return '';
  }
  if (!/^https?:/i.test(s) && !/[<>]/.test(s) && s.length <= 300) return q(s); // plain address
  return '';
}
const isShortMapLink = s => /^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\//i.test(String(s || '').trim());

function randomRef(prefix) {
  return `${prefix}-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
}

module.exports = { telegramLink, mapEmbed, isShortMapLink, esc, em, br, plain, slugify, MONTHS, MON3, parseDate, fmtDate, telHref, json, url, video, randomRef };
