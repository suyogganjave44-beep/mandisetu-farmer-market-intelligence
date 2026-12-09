'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { createApp } = require('../server');
const { createStore } = require('../lib/store');

let server, base;
test.before(() => { server = createApp({ store: createStore({}), secret: 'test-secret' }).listen(0); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());

async function call(p, { method = 'GET', body, cookie } = {}) {
  const r = await fetch(base + p, { method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => ({})), cookie: (r.headers.get('set-cookie') || '').split(';')[0], headers: r.headers };
}
const signup = async (role, email) => (await call('/api/auth/register', { method: 'POST', body: { name: 'T ' + role, email, password: 'password123', role } })).cookie;

test('market options public, validated, with security headers', async () => {
  const r = await call('/api/options?commodity=Onion&qty=10');
  assert.ok(r.json.options.length > 1 && r.json.disclaimer);
  assert.ok(r.headers.get('content-security-policy'));
  assert.strictEqual((await call('/api/options?commodity=x&qty=1')).status, 400);
});
test('orders require login', async () => assert.strictEqual((await call('/api/orders')).status, 401));
test('register, duplicate, login, me, wrong password', async () => {
  const c = await signup('farmer', 'f1@x.com');
  assert.match(c, /^session=/);
  assert.strictEqual((await call('/api/auth/register', { method: 'POST', body: { name: 'T', email: 'f1@x.com', password: 'password123', role: 'farmer' } })).status, 409);
  assert.strictEqual((await call('/api/auth/me', { cookie: c })).json.user.role, 'farmer');
  assert.strictEqual((await call('/api/auth/login', { method: 'POST', body: { email: 'f1@x.com', password: 'nope-nope' } })).status, 401);
  assert.strictEqual((await call('/api/auth/login', { method: 'POST', body: { email: 'f1@x.com', password: 'password123' } })).status, 200);
});
test('forged cookie is rejected', async () => assert.strictEqual((await call('/api/orders', { cookie: 'session=abc.def' })).status, 401));
test('role-driven order lifecycle', async () => {
  const farmer = await signup('farmer', 'f2@x.com'), buyer = await signup('buyer', 'b2@x.com');
  const o = (await call('/api/orders', { method: 'POST', cookie: farmer, body: { market: 'Vashi APMC', commodity: 'Onion', qty: 5 } })).json;
  assert.strictEqual(o.status, 'Requested');
  assert.strictEqual((await call('/api/orders', { method: 'POST', cookie: buyer, body: { market: 'Vashi APMC', commodity: 'Onion', qty: 5 } })).status, 403);
  assert.strictEqual((await call(`/api/orders/${o.id}/advance`, { method: 'POST', cookie: farmer })).status, 403);
  assert.strictEqual((await call(`/api/orders/${o.id}/advance`, { method: 'POST', cookie: buyer })).json.status, 'Buyer matched');
  assert.strictEqual((await call(`/api/orders/${o.id}/advance`, { method: 'POST', cookie: farmer })).json.status, 'Pickup scheduled');
  assert.strictEqual((await call(`/api/orders/${o.id}/advance`, { method: 'POST', cookie: buyer })).json.status, 'Paid');
  assert.strictEqual((await call(`/api/orders/${o.id}/advance`, { method: 'POST', cookie: buyer })).status, 409);
  const other = await signup('farmer', 'f3@x.com');
  assert.strictEqual((await call('/api/orders', { cookie: other })).json.length, 0);
});
test('pools: login required, merge quantities', async () => {
  assert.strictEqual((await call('/api/pools', { method: 'POST', body: { commodity: 'Onion', qty: 5 } })).status, 401);
  const a = await signup('fpo', 'p1@x.com'), b = await signup('farmer', 'p2@x.com');
  await call('/api/pools', { method: 'POST', cookie: a, body: { commodity: 'Grapes', qty: 10 } });
  const p = await call('/api/pools', { method: 'POST', cookie: b, body: { commodity: 'Grapes', qty: 15 } });
  assert.strictEqual(p.json.totalQty, 25);
});
test('advice works without API key', async () => assert.ok((await call('/api/advice', { method: 'POST', body: { commodity: 'Tomato', qty: 4 } })).json.text));
test('crops, markets and live endpoints are honest', async () => {
  const c = (await call('/api/crops')).json;
  assert.ok(c.sample && c.crops.find((x) => x.name === 'Cotton').markets === 0);
  const m = (await call('/api/markets')).json;
  assert.ok(m.markets.every((x) => typeof x.lat === 'number'));
  assert.strictEqual((await call('/api/live?commodity=Onion')).json.live, false);
  assert.strictEqual((await call('/api/live?commodity=%3Cx%3E')).status, 400);
  assert.strictEqual((await call('/api/weather?lat=999&lon=1')).status, 400);
});
test('chat endpoint validates and answers', async () => {
  assert.strictEqual((await call('/api/chat', { method: 'POST', body: { message: '' } })).status, 400);
  const r = (await call('/api/chat', { method: 'POST', body: { message: 'best price for onion?', lang: 'en' } })).json;
  assert.ok(r.text && r.commodity === 'Onion');
});
