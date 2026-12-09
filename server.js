'use strict';
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { rankOptions, validateQuery, addToPool } = require('./lib/logic');
const { getAdvice } = require('./lib/advice');
const data = require('./data/prices.json');

const STAGES = ['Requested', 'Buyer matched', 'Pickup scheduled', 'Paid'];
const commodities = [...new Set(data.records.map((r) => r.commodity))];

function createApp() {
  const app = express();
  const orders = new Map();
  const pools = {};
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({ limit: '10kb' }));
  app.use('/api', rateLimit({ windowMs: 60000, limit: 60 }));
  app.use(express.static(path.join(__dirname, 'public')));

  app.get('/api/meta', (_req, res) => res.json({ origin: data.origin, commodities, buyers: data.buyers }));

  app.get('/api/options', (req, res) => {
    const v = validateQuery(req.query, commodities);
    if (!v.ok) return res.status(400).json({ error: v.error });
    res.json({ disclaimer: 'Prices are sample market data; net values are estimates, not guaranteed.',
      options: rankOptions(data.records, v.value) });
  });

  app.post('/api/advice', async (req, res) => {
    const v = validateQuery(req.body || {}, commodities);
    if (!v.ok) return res.status(400).json({ error: v.error });
    const lang = ['en', 'hi', 'mr'].includes(req.body.lang) ? req.body.lang : 'en';
    res.json(await getAdvice(rankOptions(data.records, v.value), lang));
  });

  app.post('/api/pools', (req, res) => {
    const { fpo, commodity } = req.body || {};
    const qty = Number(req.body?.qty);
    if (typeof fpo !== 'string' || !fpo.trim() || fpo.length > 60 || !commodities.includes(commodity) || !(qty > 0 && qty <= 100000))
      return res.status(400).json({ error: 'Invalid pool request' });
    res.status(201).json(addToPool(pools, { fpo: fpo.trim(), commodity, qty }));
  });

  app.post('/api/orders', (req, res) => {
    const v = validateQuery(req.body || {}, commodities);
    const market = data.records.find((r) => r.market === req.body?.market && r.commodity === req.body?.commodity);
    if (!v.ok || !market) return res.status(400).json({ error: 'Invalid order' });
    const order = { id: crypto.randomUUID(), market: market.market, commodity: v.value.commodity, qty: v.value.qty, stage: 0, status: STAGES[0] };
    orders.set(order.id, order);
    res.status(201).json(order);
  });

  app.post('/api/orders/:id/advance', (req, res) => {
    const o = orders.get(req.params.id);
    if (!o) return res.status(404).json({ error: 'Order not found' });
    if (o.stage < STAGES.length - 1) o.status = STAGES[++o.stage];
    res.json(o);
  });
  return app;
}

if (require.main === module) {
  createApp().listen(process.env.PORT || 8080, () => console.log('MandiSetu running'));
}
const app = createApp();
module.exports = app;
module.exports.createApp = createApp;
