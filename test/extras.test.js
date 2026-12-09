'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { weatherSummary } = require('../lib/weather');
const { normalize, fetchLive } = require('../lib/agmarknet');
const { detectCommodity, chat } = require('../lib/advice');

test('weather alerts for rain, wind and heat', () => {
  const w = weatherSummary({ current: { temperature_2m: 30, relative_humidity_2m: 50, wind_speed_10m: 45 }, daily: { time: ['d1'], precipitation_probability_max: [80], temperature_2m_max: [40] } });
  assert.strictEqual(w.alerts.length, 3);
  assert.strictEqual(weatherSummary({ current: {}, daily: { time: [], precipitation_probability_max: [], temperature_2m_max: [] } }).alerts.length, 0);
});
test('agmarknet normalize drops rows without a real price', () => {
  const r = normalize([{ market: 'A', modal_price: '1200', min_price: '1000', max_price: '1300' }, { market: 'B', modal_price: 'NA' }, {}]);
  assert.strictEqual(r.length, 1);
  assert.strictEqual(r[0].modalPrice, 1200);
});
test('live data never invented without key', async () => assert.deepStrictEqual(await fetchLive({ commodity: 'Onion' }, {}), { live: false, reason: 'not-configured' }));
test('commodity detection in three languages', () => {
  const l = ['Onion', 'Tomato', 'Wheat'];
  assert.strictEqual(detectCommodity('माझ्या कांद्याला भाव?', l), 'Onion');
  assert.strictEqual(detectCommodity('टमाटर का रेट', l), 'Tomato');
  assert.strictEqual(detectCommodity('wheat price', l), 'Wheat');
  assert.strictEqual(detectCommodity('hello', l), null);
});
test('chat admits when it has no data', async () => assert.match((await chat({ message: 'cotton?', options: [], commodity: 'Cotton' }, {})).text, /no market data/i));
