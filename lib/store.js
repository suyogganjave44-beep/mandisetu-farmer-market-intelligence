'use strict';
/** Key-value store: Upstash/Vercel Redis over REST when configured, else in-memory (dev/tests). */
function createStore(env = process.env) {
  const url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN;
  if (!url || !token) {
    const m = new Map();
    return { kind: 'memory', get: async (k) => (m.has(k) ? JSON.parse(m.get(k)) : null), set: async (k, v) => { m.set(k, JSON.stringify(v)); } };
  }
  const cmd = async (args) => {
    const r = await fetch(url, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(args), signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw new Error('Store error');
    return (await r.json()).result;
  };
  return {
    kind: 'redis',
    get: async (k) => { const v = await cmd(['GET', k]); return v == null ? null : JSON.parse(v); },
    set: async (k, v) => { await cmd(['SET', k, JSON.stringify(v)]); },
  };
}
module.exports = { createStore };
