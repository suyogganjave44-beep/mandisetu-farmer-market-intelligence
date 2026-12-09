'use strict';
const COST = { transportPerQtlKm: 0.8, handlingPerQtl: 15, commissionPct: 2 };
const round = (n) => Math.round(n * 100) / 100;

/** Net money a farmer keeps after transport, handling and commission. */
function netRealization(record, qty, cost = COST) {
  if (!Number.isFinite(qty) || qty <= 0) throw new RangeError('qty must be a positive number');
  const gross = record.modalPrice * qty;
  const transport = round(cost.transportPerQtlKm * record.distanceKm * qty);
  const handling = round(cost.handlingPerQtl * qty);
  const commission = round((gross * cost.commissionPct) / 100);
  const net = round(gross - transport - handling - commission);
  return { gross, transport, handling, commission, net, netPerQtl: round(net / qty) };
}

/** Rank markets by net realization (not by displayed price). */
function rankOptions(records, { commodity, grade, qty }) {
  return records
    .filter((r) => r.commodity === commodity && (!grade || r.grade === grade))
    .map((r) => ({ ...r, ...netRealization(r, qty), verified: r.source !== 'estimate' }))
    .sort((a, b) => b.net - a.net)
    .map((o, i) => ({ ...o, rank: i + 1 }));
}

/** Whitelist validation; returns {ok, value|error}. */
function validateQuery(q, commodities) {
  const qty = Number(q.qty);
  if (!commodities.includes(q.commodity)) return { ok: false, error: 'Unknown commodity' };
  if (!Number.isFinite(qty) || qty <= 0 || qty > 100000) return { ok: false, error: 'Quantity must be 1-100000 quintals' };
  return { ok: true, value: { commodity: q.commodity, qty } };
}

/** Collective selling: merge members' lots per commodity. */
function addToPool(pools, { fpo, commodity, qty }) {
  const pool = pools[commodity] || (pools[commodity] = { commodity, members: [], totalQty: 0 });
  pool.members.push({ fpo, qty });
  pool.totalQty += qty;
  return pool;
}

module.exports = { COST, netRealization, rankOptions, validateQuery, addToPool };
