'use strict';
const test = require('node:test');
const assert = require('node:assert');
const a = require('../lib/auth');
const { createStore } = require('../lib/store');

test('password hash verifies and is salted', () => {
  const h = a.hashPassword('secret-pass'), h2 = a.hashPassword('secret-pass');
  assert.ok(a.verifyPassword('secret-pass', h));
  assert.ok(!a.verifyPassword('wrong-pass', h));
  assert.notStrictEqual(h, h2);
  assert.ok(!a.verifyPassword('x', 'garbage'));
});
test('token round-trips and rejects tampering or expiry', () => {
  const t = a.signToken({ email: 'a@b.co' }, 's1');
  assert.strictEqual(a.verifyToken(t, 's1').email, 'a@b.co');
  assert.strictEqual(a.verifyToken(t, 'other'), null);
  assert.strictEqual(a.verifyToken(t.slice(0, -2) + 'xx', 's1'), null);
  assert.strictEqual(a.verifyToken(a.signToken({}, 's1', -1), 's1'), null);
  assert.strictEqual(a.verifyToken('', 's1'), null);
});
test('cookie parsing', () => assert.strictEqual(a.parseCookies('a=1; session=abc.def').session, 'abc.def'));
test('registration validation', () => {
  const roles = ['farmer', 'buyer'];
  const ok = { name: 'Ravi', email: 'RAVI@x.com', password: 'longenough', role: 'farmer' };
  assert.strictEqual(a.validateRegistration(ok, roles).value.email, 'ravi@x.com');
  assert.ok(!a.validateRegistration({ ...ok, email: 'bad' }, roles).ok);
  assert.ok(!a.validateRegistration({ ...ok, password: 'short' }, roles).ok);
  assert.ok(!a.validateRegistration({ ...ok, role: 'admin' }, roles).ok);
  assert.ok(!a.validateRegistration({ ...ok, name: '' }, roles).ok);
});
test('memory store get/set', async () => {
  const s = createStore({});
  assert.strictEqual(await s.get('k'), null);
  await s.set('k', { a: 1 });
  assert.deepStrictEqual(await s.get('k'), { a: 1 });
});
