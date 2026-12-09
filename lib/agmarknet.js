'use strict';
const RESOURCE = '9ef84268-d588-465a-a308-a864a43d0070'; // data.gov.in: daily mandi prices (AGMARKNET)
const cache = new Map();
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : null; };

function normalize(rows) {
  return (rows || []).map((r) => ({ state: r.state, district: r.district, market: r.market, commodity: r.commodity, variety: r.variety,
    date: r.arrival_date, minPrice: num(r.min_price), maxPrice: num(r.max_price), modalPrice: num(r.modal_price) })).filter((r) => r.market && r.modalPrice !== null);
}
/** Fetch live prices. Never invents data: returns {live:false} when unavailable. */
async function fetchLive({ commodity, state }, env = process.env) {
  const key = env.DATA_GOV_API_KEY;
  if (!key) return { live: false, reason: 'not-configured' };
  const ck = `${commodity}|${state || ''}`;
  const hit = cache.get(ck);
  if (hit && Date.now() - hit.at < 600000) return hit.val;
  try {
    let url = `https://api.data.gov.in/resource/${RESOURCE}?api-key=${encodeURIComponent(key)}&format=json&limit=100&filters%5Bcommodity%5D=${encodeURIComponent(commodity)}`;
    if (state) url += `&filters%5Bstate.keyword%5D=${encodeURIComponent(state)}`;
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error('bad status');
    const j = await r.json();
    const val = { live: true, source: 'data.gov.in (AGMARKNET)', fetchedAt: new Date().toISOString(), records: normalize(j.records) };
    cache.set(ck, { at: Date.now(), val });
    return val;
  } catch { return { live: false, reason: 'unavailable' }; }
}
module.exports = { fetchLive, normalize };
