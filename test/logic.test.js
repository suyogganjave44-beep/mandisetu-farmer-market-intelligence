'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { netRealization, rankOptions, validateQuery, addToPool } = require('../lib/logic');
const { ruleBased } = require('../lib/advice');
const data = require('../data/prices.json');
const names = ['Onion', 'Tomato', 'Grapes'];

test('net realization subtracts all costs', () => {
  const r = netRealization({ modalPrice: 2000, distanceKm: 100 }, 10);
  assert.strictEqual(r.gross, 20000);
  assert.strictEqual(r.transport, 800);
  assert.strictEqual(r.handling, 150);
  assert.strictEqual(r.commission, 400);
  assert.strictEqual(r.net, 18650);
});
test('rejects bad quantity', () => {
  assert.throws(() => netRealization({ modalPrice: 1, distanceKm: 1 }, 0), RangeError);
  assert.throws(() => netRealization({ modalPrice: 1, distanceKm: 1 }, NaN), RangeError);
});
test('ranking uses net, not displayed price', () => {
  const o = rankOptions(data.records, { commodity: 'Onion', qty: 10 });
  assert.strictEqual(o[0].rank, 1);
  assert.ok(o.every((x, i) => i === 0 || o[i - 1].net >= x.net));
  assert.notStrictEqual(o[0].market, 'Nagpur APMC'); // highest price but far
});
test('validation whitelists input', () => {
  assert.strictEqual(validateQuery({ commodity: 'Gold', qty: 5 }, names).ok, false);
  assert.strictEqual(validateQuery({ commodity: 'Onion', qty: -1 }, names).ok, false);
  assert.strictEqual(validateQuery({ commodity: 'Onion', qty: 5 }, names).ok, true);
});
test('pool merges quantities', () => {
  const p = {};
  addToPool(p, { fpo: 'A', commodity: 'Onion', qty: 10 });
  assert.strictEqual(addToPool(p, { fpo: 'B', commodity: 'Onion', qty: 15 }).totalQty, 25);
});
test('rule-based advice flags non-guarantee', () => {
  assert.match(ruleBased(rankOptions(data.records, { commodity: 'Onion', qty: 10 })), /not guaranteed/);
});
