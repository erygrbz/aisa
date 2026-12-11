'use strict';
/* Create (or reset) an administrator from the command line:
   node scripts/create-admin.js you@school.org "Strong password" "Full Name" */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const bcrypt = require('bcryptjs');
const db = require('../lib/db');

(async () => {
  const [email, password, name] = process.argv.slice(2);
  if (!email || !password || password.length < 8) {
    console.log('Usage: node scripts/create-admin.js email password "Full Name"   (password: min. 8 characters)');
    process.exit(1);
  }
  await db.migrate();
  const hash = await bcrypt.hash(password, 11);
  const ex = await db.one('SELECT id FROM users WHERE email=?', [email.toLowerCase()]);
  if (ex) await db.q("UPDATE users SET password_hash=?, role='admin', active=1 WHERE id=?", [hash, ex.id]);
  else await db.q("INSERT INTO users (name,email,password_hash,role,lang) VALUES (?,?,?,'admin','tr')", [name || 'Administrator', email.toLowerCase(), hash]);
  console.log(ex ? 'Password reset for ' + email : 'Administrator created: ' + email);
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
