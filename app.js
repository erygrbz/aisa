'use strict';
/* AISA website + admin panel
   Start file for cPanel "Setup Node.js App" (Application startup file: app.js) */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

const express = require('express');
const session = require('express-session');
const db = require('./lib/db');
const MySQLStore = require('./lib/session-store');
const security = require('./lib/security');
const { seedIfEmpty, upgrade } = require('./seed');

const app = express();
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(security.headers);
app.use('/fonts', express.static(path.join(__dirname, 'public/fonts'), { maxAge: '365d', immutable: true }));
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '7d', redirect: false }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), { maxAge: '30d', fallthrough: false }));

app.use(express.urlencoded({ extended: false, limit: '2mb' }));
app.use(express.json({ limit: '4mb' }));

app.use(session({
  name: 'aisa.sid',
  secret: process.env.SESSION_SECRET || 'change-me-in-.env',
  store: new MySQLStore(),
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: { httpOnly: true, sameSite: 'lax', secure: 'auto', maxAge: 1000 * 60 * 60 * 8 },
}));

app.use('/admin', require('./routes/admin'));
app.use('/api', require('./routes/api'));
app.use('/', require('./routes/site'));

/* errors */
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err && (err.status === 404 || err.statusCode === 404)) return res.status(404).send('Not found');
  console.error('[error]', req.method, req.originalUrl, err && err.stack || err);
  res.status(500);
  if (req.path.startsWith('/api/') || (req.get('accept') || '').includes('application/json')) return res.json({ ok: false, error: 'server' });
  res.send('<!doctype html><meta charset="utf-8"><title>Error</title><div style="font-family:sans-serif;padding:60px;max-width:560px;margin:auto"><h1 style="font-weight:300">Something went wrong</h1><p>Please try again in a moment.</p><p><a href="/">Back to the homepage</a></p></div>');
});

const PORT = process.env.PORT || 3000;
if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 24) console.warn('[warning] Set a long random SESSION_SECRET in .env');
(async () => {
  try {
    await db.migrate();
    await seedIfEmpty();
    await upgrade();
    const ai = require('./lib/ai'); ai.cleanup(); setInterval(() => ai.cleanup(), 24 * 3600 * 1000).unref();
  } catch (e) {
    console.error('[startup] database problem:', e.message);
    console.error('Check DB_HOST, DB_NAME, DB_USER and DB_PASS in the .env file.');
  }
  app.listen(PORT, () => console.log(`AISA running on port ${PORT}`));
})();

module.exports = app;
