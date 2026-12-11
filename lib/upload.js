'use strict';
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');

const ROOT = path.join(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'uploads');          // served at /uploads
const PRIVATE_DIR = path.join(ROOT, 'private_uploads'); // CVs — only via the admin panel
[PUBLIC_DIR, PRIVATE_DIR].forEach(d => fs.mkdirSync(d, { recursive: true }));

const MEDIA_TYPES = {
  'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'image/avif': '.avif',
  'application/pdf': '.pdf',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.ms-excel': '.xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'application/zip': '.zip', 'application/x-zip-compressed': '.zip',
  'video/mp4': '.mp4', 'video/webm': '.webm',
  'image/x-icon': '.ico', 'image/vnd.microsoft.icon': '.ico',
};
const CV_TYPES = {
  'application/pdf': '.pdf', 'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
};

function storage(dir) {
  return multer.diskStorage({
    destination: (req, file, cb) => {
      const now = new Date();
      const sub = path.join(dir, String(now.getFullYear()), String(now.getMonth() + 1).padStart(2, '0'));
      fs.mkdirSync(sub, { recursive: true });
      cb(null, sub);
    },
    filename: (req, file, cb) => {
      const ext = (MEDIA_TYPES[file.mimetype] || CV_TYPES[file.mimetype] || path.extname(file.originalname)).toLowerCase();
      const base = path.basename(file.originalname, path.extname(file.originalname)).toLowerCase()
        .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'file';
      cb(null, `${base}-${crypto.randomBytes(5).toString('hex')}${ext}`);
    },
  });
}

const mediaUpload = multer({
  storage: storage(PUBLIC_DIR),
  limits: { fileSize: +(process.env.MAX_UPLOAD_MB || 64) * 1024 * 1024, files: 30 },
  fileFilter: (req, file, cb) => cb(null, !!MEDIA_TYPES[file.mimetype]),
});
const cvUpload = multer({
  storage: storage(PRIVATE_DIR),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => cb(null, !!CV_TYPES[file.mimetype] && /\.(pdf|docx?)$/i.test(file.originalname)),
});

/* path stored in DB is relative, e.g. "2026/10/name-abc.jpg" */
const rel = (abs, base) => path.relative(base, abs).split(path.sep).join('/');

module.exports = { mediaUpload, cvUpload, PUBLIC_DIR, PRIVATE_DIR, rel, MEDIA_TYPES };
