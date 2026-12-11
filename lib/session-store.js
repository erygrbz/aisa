'use strict';
/* Minimal MySQL session store for express-session (no extra dependency). */
const session = require('express-session');
const db = require('./db');

class MySQLStore extends session.Store {
  constructor(opts = {}) {
    super();
    this.ttl = opts.ttl || 1000 * 60 * 60 * 8;
    setInterval(() => { db.q('DELETE FROM sessions WHERE expires < ?', [Date.now()]).catch(() => {}); }, 1000 * 60 * 30).unref();
  }
  get(sid, cb) {
    db.one('SELECT data, expires FROM sessions WHERE sid=?', [sid])
      .then(r => {
        if (!r || +r.expires < Date.now()) return cb(null, null);
        try { cb(null, JSON.parse(r.data)); } catch (e) { cb(null, null); }
      }).catch(cb);
  }
  set(sid, sess, cb) {
    const exp = sess.cookie && sess.cookie.expires ? new Date(sess.cookie.expires).getTime() : Date.now() + this.ttl;
    db.q('INSERT INTO sessions (sid, expires, data) VALUES (?,?,?) ON DUPLICATE KEY UPDATE expires=VALUES(expires), data=VALUES(data)', [sid, exp, JSON.stringify(sess)])
      .then(() => cb && cb(null)).catch(e => cb && cb(e));
  }
  destroy(sid, cb) { db.q('DELETE FROM sessions WHERE sid=?', [sid]).then(() => cb && cb(null)).catch(e => cb && cb(e)); }
  touch(sid, sess, cb) {
    const exp = sess.cookie && sess.cookie.expires ? new Date(sess.cookie.expires).getTime() : Date.now() + this.ttl;
    db.q('UPDATE sessions SET expires=? WHERE sid=?', [exp, sid]).then(() => cb && cb(null)).catch(e => cb && cb(e));
  }
}
module.exports = MySQLStore;
