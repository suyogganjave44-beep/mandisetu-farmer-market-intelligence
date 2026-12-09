'use strict';
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { rankOptions, validateQuery, addToPool, netRealization } = require('./lib/logic');
const { getAdvice } = require('./lib/advice');
const { createStore } = require('./lib/store');
const auth = require('./lib/auth');
const data = require('./data/prices.json');

const commodities = [...new Set(data.records.map((r) => r.commodity))];
const ROLES = ['farmer', 'fpo', 'buyer'];
const FLOW = [
  { from: 'Requested', to: 'Buyer matched' },
  { from: 'Buyer matched', to: 'Pickup scheduled' },
  { from: 'Pickup scheduled', to: 'Paid' },
];
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

function createApp({ store = createStore(), secret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex') } = {}) {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production' || !!process.env.VERCEL;
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(express.json({ limit: '10kb' }));
  app.use('/api', rateLimit({ windowMs: 60000, limit: 120 }));
  const authLimiter = rateLimit({ windowMs: 60000, limit: 20 });
  app.use(express.static(path.join(__dirname, 'public')));

  app.use((req, _res, next) => { const t = auth.parseCookies(req.headers.cookie).session; req.user = t ? auth.verifyToken(t, secret) : null; next(); });
  const need = (...roles) => (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Please log in first' });
    if (roles.length && !roles.includes(req.user.role)) return res.status(403).json({ error: 'Not allowed for your role' });
    next();
  };
  const startSession = (res, u) => res.cookie('session', auth.signToken({ email: u.email, name: u.name, role: u.role }, secret),
    { httpOnly: true, sameSite: 'lax', secure: isProd, maxAge: 7 * 864e5 });
  const view = (o, u) => (u.role === 'buyer' ? { ...o, owner: undefined } : { ...o, buyer: undefined });

  // ---- auth
  app.post('/api/auth/register', authLimiter, wrap(async (req, res) => {
    const v = auth.validateRegistration(req.body || {}, ROLES);
    if (!v.ok) return res.status(400).json({ error: v.error });
    const { name, email, password, role } = v.value;
    if (await store.get('user:' + email)) return res.status(409).json({ error: 'Email already registered' });
    await store.set('user:' + email, { name, email, role, pw: auth.hashPassword(password), created: new Date().toISOString() });
    startSession(res, { email, name, role });
    res.status(201).json({ user: { name, email, role } });
  }));
  app.post('/api/auth/login', authLimiter, wrap(async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const u = await store.get('user:' + email);
    if (!u || !auth.verifyPassword(String(req.body?.password || ''), u.pw)) return res.status(401).json({ error: 'Invalid email or password' });
    startSession(res, u);
    res.json({ user: { name: u.name, email: u.email, role: u.role } });
  }));
  app.post('/api/auth/logout', (_req, res) => { res.clearCookie('session'); res.json({ ok: true }); });
  app.get('/api/auth/me', (req, res) => res.json({ user: req.user ? { name: req.user.name, email: req.user.email, role: req.user.role } : null }));

  // ---- market (public)
  app.get('/api/meta', (_req, res) => res.json({ origin: data.origin, commodities }));
  app.get('/api/options', (req, res) => {
    const v = validateQuery(req.query, commodities);
    if (!v.ok) return res.status(400).json({ error: v.error });
    res.json({ disclaimer: 'Prices are sample market data; net values are estimates, not guaranteed.', options: rankOptions(data.records, v.value) });
  });
  app.post('/api/advice', wrap(async (req, res) => {
    const v = validateQuery(req.body || {}, commodities);
    if (!v.ok) return res.status(400).json({ error: v.error });
    const lang = ['en', 'hi', 'mr'].includes(req.body.lang) ? req.body.lang : 'en';
    res.json(await getAdvice(rankOptions(data.records, v.value), lang));
  }));

  // ---- pools (collective selling)
  app.get('/api/pools', wrap(async (_req, res) => res.json(Object.values((await store.get('pools')) || {}))));
  app.post('/api/pools', need('farmer', 'fpo'), wrap(async (req, res) => {
    const qty = Number(req.body?.qty), commodity = req.body?.commodity;
    if (!commodities.includes(commodity) || !(qty > 0 && qty <= 100000)) return res.status(400).json({ error: 'Invalid pool request' });
    const pools = (await store.get('pools')) || {};
    const pool = addToPool(pools, { fpo: req.user.name, commodity, qty });
    await store.set('pools', pools);
    res.status(201).json(pool);
  }));

  // ---- orders (role-driven workflow)
  app.get('/api/orders', need(), wrap(async (req, res) => {
    const all = (await store.get('orders')) || [];
    const u = req.user;
    const mine = u.role === 'buyer' ? all.filter((o) => o.status === 'Requested' || o.buyer === u.email) : all.filter((o) => o.owner === u.email);
    res.json(mine.map((o) => view(o, u)));
  }));
  app.post('/api/orders', need('farmer', 'fpo'), wrap(async (req, res) => {
    const v = validateQuery(req.body || {}, commodities);
    const rec = data.records.find((r) => r.market === req.body?.market && r.commodity === req.body?.commodity);
    if (!v.ok || !rec) return res.status(400).json({ error: 'Invalid order' });
    const all = (await store.get('orders')) || [];
    const o = { id: crypto.randomUUID(), owner: req.user.email, ownerName: req.user.name, market: rec.market, commodity: v.value.commodity,
      qty: v.value.qty, estNet: netRealization(rec, v.value.qty).net, status: 'Requested', created: new Date().toISOString() };
    all.push(o);
    await store.set('orders', all);
    res.status(201).json(view(o, req.user));
  }));
  app.post('/api/orders/:id/advance', need(), wrap(async (req, res) => {
    const all = (await store.get('orders')) || [];
    const o = all.find((x) => x.id === req.params.id), u = req.user;
    if (!o) return res.status(404).json({ error: 'Order not found' });
    const step = FLOW.find((s) => s.from === o.status);
    if (!step) return res.status(409).json({ error: 'Order already complete' });
    const ok = o.status === 'Requested' ? u.role === 'buyer'
      : o.status === 'Buyer matched' ? o.owner === u.email
        : u.role === 'buyer' && o.buyer === u.email;
    if (!ok) return res.status(403).json({ error: 'Not your step to complete' });
    if (o.status === 'Requested') { o.buyer = u.email; o.buyerName = u.name; }
    o.status = step.to;
    o.updated = new Date().toISOString();
    await store.set('orders', all);
    res.json(view(o, u));
  }));

  app.use((err, _req, res, _next) => { console.error(err.message); res.status(500).json({ error: 'Server error' }); });
  return app;
}

const app = createApp();
if (require.main === module) app.listen(process.env.PORT || 8080, () => console.log('MandiSetu running'));
module.exports = app;
module.exports.createApp = createApp;
