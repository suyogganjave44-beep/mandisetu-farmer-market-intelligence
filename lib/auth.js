'use strict';
const crypto = require('crypto');
const b64 = (b) => Buffer.from(b).toString('base64url');
const hmac = (s, secret) => crypto.createHmac('sha256', secret).update(s).digest('base64url');

function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  return `${salt}:${crypto.scryptSync(pw, salt, 64).toString('hex')}`;
}
function verifyPassword(pw, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const a = Buffer.from(hash, 'hex'), b = crypto.scryptSync(pw, salt, 64);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function signToken(payload, secret, ttlMs = 7 * 864e5) {
  const body = b64(JSON.stringify({ ...payload, exp: Date.now() + ttlMs }));
  return `${body}.${hmac(body, secret)}`;
}
function verifyToken(token, secret) {
  const [body, sig] = String(token || '').split('.');
  if (!body || !sig) return null;
  const good = hmac(body, secret);
  if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  try { const p = JSON.parse(Buffer.from(body, 'base64url').toString()); return p.exp > Date.now() ? p : null; } catch { return null; }
}
function parseCookies(h = '') {
  return Object.fromEntries(h.split(';').map((c) => c.trim().split(/=(.*)/s)).filter((p) => p[0]).map(([k, v]) => [k, decodeURIComponent(v || '')]));
}
function validateRegistration(b, roles) {
  const name = String(b.name || '').trim(), email = String(b.email || '').trim().toLowerCase(), password = String(b.password || '');
  if (!name || name.length > 60) return { ok: false, error: 'Name is required (max 60 characters)' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) return { ok: false, error: 'Enter a valid email' };
  if (password.length < 8 || password.length > 100) return { ok: false, error: 'Password must be 8-100 characters' };
  if (!roles.includes(b.role)) return { ok: false, error: 'Choose a role' };
  return { ok: true, value: { name, email, password, role: b.role } };
}
module.exports = { hashPassword, verifyPassword, signToken, verifyToken, parseCookies, validateRegistration };
