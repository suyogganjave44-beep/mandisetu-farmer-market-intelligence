'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { createApp } = require('../server');

let server, base;
test.before(async () => { server = createApp().listen(0); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());
const post = (p, b) => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });

test('options returns ranked list and disclaimer', async () => {
  const j = await (await fetch(`${base}/api/options?commodity=Onion&qty=10`)).json();
  assert.ok(j.options.length > 1 && j.disclaimer);
});
test('options rejects invalid input', async () => {
  assert.strictEqual((await fetch(`${base}/api/options?commodity=x&qty=1`)).status, 400);
});
test('security headers set', async () => {
  const r = await fetch(`${base}/api/meta`);
  assert.ok(r.headers.get('content-security-policy'));
  assert.strictEqual(r.headers.get('x-powered-by'), null);
});
test('order lifecycle advances to Paid', async () => {
  const o = await (await post('/api/orders', { market: 'Vashi APMC', commodity: 'Onion', qty: 5 })).json();
  let s = o;
  for (let i = 0; i < 5; i++) s = await (await post(`/api/orders/${o.id}/advance`, {})).json();
  assert.strictEqual(s.status, 'Paid');
});
test('advice works without API key', async () => {
  const j = await (await post('/api/advice', { commodity: 'Tomato', qty: 4, lang: 'hi' })).json();
  assert.ok(j.text);
});
test('invalid pool rejected', async () => {
  assert.strictEqual((await post('/api/pools', { fpo: '', commodity: 'Onion', qty: 1 })).status, 400);
});
