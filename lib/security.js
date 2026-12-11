'use strict';
const crypto = require('crypto');

/* Basic security headers (no extra dependency) */
function headers(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.removeHeader('X-Powered-By');
  next();
}

/* CSRF: one token per session, required on every state-changing admin request
   (form field _csrf or header x-csrf-token). */
function csrfToken(req) {
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(24).toString('hex');
  return req.session.csrf;
}
function csrfCheck(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const t = (req.body && req.body._csrf) || req.get('x-csrf-token') || (req.query && req.query._csrf);
  const s = req.session && req.session.csrf;
  if (s && t && t.length === s.length && crypto.timingSafeEqual(Buffer.from(t), Buffer.from(s))) return next();
  res.status(403);
  if (req.xhr || (req.get('accept') || '').includes('json')) return res.json({ ok: false, error: 'csrf' });
  return res.send('Security token expired. Please go back and reload the page.');
}

/* In-memory rate limiter (per process) */
function rateLimit({ windowMs, max, key }) {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (v.reset < now) hits.delete(k); }, windowMs).unref();
  return (req, res, next) => {
    const k = (key ? key(req) : '') + '|' + (req.ip || '');
    const now = Date.now();
    let h = hits.get(k);
    if (!h || h.reset < now) { h = { n: 0, reset: now + windowMs }; hits.set(k, h); }
    h.n++;
    if (h.n > max) {
      res.status(429);
      if ((req.get('accept') || '').includes('json') || req.path.startsWith('/api/')) return res.json({ ok: false, error: 'rate' });
      return res.send('Too many requests. Please wait a few minutes and try again.');
    }
    next();
  };
}

/* Admin guards */
function requireUser(req, res, next) {
  if (req.session && req.session.user) return next();
  if (req.method === 'GET') req.session.returnTo = req.originalUrl;
  return res.redirect('/admin/login');
}
function requireAdmin(req, res, next) {
  if (req.session.user && req.session.user.role === 'admin') return next();
  res.status(403).send('Forbidden');
}

module.exports = { headers, csrfToken, csrfCheck, rateLimit, requireUser, requireAdmin };
