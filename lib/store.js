'use strict';
/* Content store: settings, pages and collection items with a small cache.
   A "content_version" row is bumped on every write so that several app processes
   (cPanel/Passenger may run more than one) notice changes within a couple of seconds. */
const db = require('./db');

let cache = { version: null, settings: null, pages: new Map(), items: new Map() };
let lastCheck = 0;

const parse = (s, fb) => { try { return s == null ? fb : JSON.parse(s); } catch (e) { return fb; } };

async function checkVersion() {
  const now = Date.now();
  if (now - lastCheck < 2000 && cache.version !== null) return;
  lastCheck = now;
  const row = await db.one("SELECT v FROM settings WHERE k='content_version'");
  const v = row ? row.v : '0';
  if (v !== cache.version) cache = { version: v, settings: null, pages: new Map(), items: new Map() };
}
async function bump() {
  const v = String(Date.now());
  await db.q("INSERT INTO settings (k,v) VALUES ('content_version',?) ON DUPLICATE KEY UPDATE v=VALUES(v)", [v]);
  cache = { version: v, settings: null, pages: new Map(), items: new Map() };
  lastCheck = Date.now();
}

/* ---------- settings ---------- */
async function getSettings() {
  await checkVersion();
  if (!cache.settings) {
    const rows = await db.q("SELECT k,v FROM settings WHERE k<>'content_version'");
    const s = {};
    rows.forEach(r => { s[r.k] = parse(r.v, {}); });
    cache.settings = s;
  }
  return cache.settings;
}
async function getSetting(k) { const s = await getSettings(); return s[k] || {}; }
async function saveSetting(k, v) {
  await db.q('INSERT INTO settings (k,v) VALUES (?,?) ON DUPLICATE KEY UPDATE v=VALUES(v)', [k, JSON.stringify(v)]);
  await bump();
}

/* ---------- pages ---------- */
async function getPage(slug) {
  await checkVersion();
  if (!cache.pages.has(slug)) {
    const row = await db.one('SELECT data FROM pages WHERE slug=?', [slug]);
    cache.pages.set(slug, row ? parse(row.data, {}) : {});
  }
  return cache.pages.get(slug);
}
async function savePage(slug, data, userId) {
  await db.q('INSERT INTO pages (slug,data,updated_by) VALUES (?,?,?) ON DUPLICATE KEY UPDATE data=VALUES(data), updated_by=VALUES(updated_by)', [slug, JSON.stringify(data), userId || null]);
  await bump();
}

/* ---------- items (collections) ---------- */
function rowToItem(r) {
  const d = parse(r.data, {});
  return Object.assign({}, d, { _id: r.id, _type: r.type, _slug: r.slug, _sort: r.sort, _status: r.status, _date: r.item_date, _updated: r.updated_at, _created: r.created_at });
}
/* published items of a type, ordered according to the collection definition */
async function list(type, opts = {}) {
  await checkVersion();
  const key = type + '|' + (opts.all ? 'all' : 'pub') + '|' + (opts.order || '');
  if (!cache.items.has(key)) {
    const order = opts.order === 'date_asc' ? 'item_date ASC, sort ASC, id ASC'
      : opts.order === 'date_desc' ? 'item_date DESC, sort ASC, id DESC'
      : 'sort ASC, id ASC';
    const rows = await db.q(`SELECT * FROM items WHERE type=? ${opts.all ? '' : "AND status='published'"} ORDER BY ${order}`, [type]);
    cache.items.set(key, rows.map(rowToItem));
  }
  return cache.items.get(key);
}
async function getItem(id) {
  const r = await db.one('SELECT * FROM items WHERE id=?', [id]);
  return r ? rowToItem(r) : null;
}
async function getBySlug(type, slug) {
  const items = await list(type);
  return items.find(i => i._slug === slug) || null;
}
async function saveItem(type, id, data, meta, userId) {
  const clean = Object.assign({}, data);
  Object.keys(clean).forEach(k => { if (k.startsWith('_')) delete clean[k]; });
  const json = JSON.stringify(clean);
  if (id) {
    await db.q('UPDATE items SET data=?, slug=?, status=?, item_date=?, updated_by=? WHERE id=? AND type=?',
      [json, meta.slug || null, meta.status || 'published', meta.date || null, userId || null, id, type]);
  } else {
    const mx = await db.one('SELECT COALESCE(MAX(sort),0)+1 AS s FROM items WHERE type=?', [type]);
    const r = await db.q('INSERT INTO items (type,slug,sort,status,item_date,data,updated_by) VALUES (?,?,?,?,?,?,?)',
      [type, meta.slug || null, meta.sort != null ? meta.sort : mx.s, meta.status || 'published', meta.date || null, json, userId || null]);
    id = r.insertId;
  }
  await bump();
  return id;
}
async function deleteItem(type, id) { await db.q('DELETE FROM items WHERE id=? AND type=?', [id, type]); await bump(); }
async function reorder(type, ids) {
  for (let i = 0; i < ids.length; i++) await db.q('UPDATE items SET sort=? WHERE id=? AND type=?', [i + 1, ids[i], type]);
  await bump();
}
async function slugTaken(type, slug, exceptId) {
  const r = await db.one('SELECT id FROM items WHERE type=? AND slug=? AND id<>?', [type, slug, exceptId || 0]);
  return !!r;
}

module.exports = { getSettings, getSetting, saveSetting, getPage, savePage, list, getItem, getBySlug, saveItem, deleteItem, reorder, slugTaken, bump, parse };
