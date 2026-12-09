'use strict';
const T = {
  en: { crop: 'Crop', qty: 'Quantity (quintals)', go: 'Compare', m: 'Market', p: 'Price/qtl', n: 'Take-home (est.)', s: 'Data', sell: 'Sell here', ok: 'Market data (sample)', login: 'Please log in first' },
  hi: { crop: 'फसल', qty: 'मात्रा (क्विंटल)', go: 'तुलना करें', m: 'मंडी', p: 'भाव/क्विंटल', n: 'हाथ में आने वाली रकम (अनुमान)', s: 'डेटा', sell: 'यहाँ बेचें', ok: 'बाज़ार डेटा (नमूना)', login: 'पहले लॉग इन करें' },
  mr: { crop: 'पीक', qty: 'प्रमाण (क्विंटल)', go: 'तुलना करा', m: 'बाजार', p: 'भाव/क्विंटल', n: 'हातात येणारी रक्कम (अंदाज)', s: 'डेटा', sell: 'येथे विका', ok: 'बाजार डेटा (नमुना)', login: 'आधी लॉग इन करा' },
};
const $ = (id) => document.getElementById(id);
const rupee = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
let lang = 'en', user = null, current = 'market';

function el(tag, text, attrs = {}) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v));
  return e;
}
async function api(url, opts) {
  const r = await fetch(url, opts);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.error || 'Request failed');
  return body;
}
const post = (url, body = {}) => api(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const say = (m = '') => { $('error').textContent = m; };
const guard = (fn) => async (e) => { if (e && e.preventDefault) e.preventDefault(); say(); try { await fn(e); } catch (err) { say(err.message); } };

function applyLang() {
  const t = T[lang];
  document.documentElement.lang = lang;
  [['l-crop', 'crop'], ['l-qty', 'qty'], ['b-go', 'go'], ['t-m', 'm'], ['t-p', 'p'], ['t-n', 'n'], ['t-s', 's']].forEach(([id, k]) => { $(id).textContent = t[k]; });
}
function show(name) {
  if (name === 'orders' && !user) { say(T[lang].login); name = 'market'; }
  current = name;
  ['market', 'orders', 'pools'].forEach((v) => { $('view-' + v).hidden = v !== name; });
  document.querySelectorAll('nav button').forEach((b) => (b.dataset.view === name ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  if (name === 'orders') loadOrders().catch((e) => say(e.message));
  if (name === 'pools') loadPools().catch((e) => say(e.message));
}
function renderUser() {
  $('auth').hidden = !!user; $('hero').hidden = !!user; $('logout').hidden = !user;
  $('who').textContent = user ? `${user.name} (${user.role})` : '';
  document.querySelectorAll('[data-auth]').forEach((b) => { b.hidden = !user; });
  $('poolform').hidden = !user || user.role === 'buyer';
}
async function session(promise) { user = (await promise).user; renderUser(); show(user ? 'market' : 'market'); }

async function compare(e) {
  if (e) e.preventDefault();
  say();
  const commodity = $('commodity').value, qty = Number($('qty').value);
  try {
    const res = await api(`/api/options?commodity=${encodeURIComponent(commodity)}&qty=${qty}`);
    $('disc').textContent = res.disclaimer;
    const rows = $('rows'); rows.replaceChildren();
    res.options.forEach((o) => {
      const tr = el('tr');
      tr.append(el('td', String(o.rank)), el('td', o.market), el('td', rupee(o.modalPrice)),
        el('td', `${rupee(o.net)} (${rupee(o.netPerQtl)}/qtl)`), el('td', `${T[lang].ok} · ${o.date}`));
      const b = el('button', T[lang].sell, { 'aria-label': `${T[lang].sell}: ${o.market}`, type: 'button' });
      b.onclick = guard(async () => {
        if (!user) { $('auth').scrollIntoView(); throw new Error(T[lang].login); }
        await post('/api/orders', { market: o.market, commodity, qty });
        show('orders');
      });
      const td = el('td'); td.append(b); tr.append(td); rows.append(tr);
    });
    const adv = await post('/api/advice', { commodity, qty, lang });
    $('advice').textContent = `${adv.text} (${adv.source})`;
  } catch (err) { say(err.message); }
}
function actionFor(o) {
  if (o.status === 'Requested' && user.role === 'buyer') return 'Accept order';
  if (o.status === 'Buyer matched' && user.role !== 'buyer') return 'Schedule pickup';
  if (o.status === 'Pickup scheduled' && user.role === 'buyer') return 'Mark paid';
  return null;
}
async function loadOrders() {
  const list = await api('/api/orders');
  const ul = $('orders'); ul.replaceChildren();
  $('no-orders').textContent = list.length ? '' : 'No orders yet.';
  list.forEach((o) => {
    const who = user.role === 'buyer' ? `Seller: ${o.ownerName}` : (o.buyerName ? `Buyer: ${o.buyerName}` : 'Waiting for a buyer');
    const li = el('li');
    li.append(el('span', `${o.commodity} · ${o.qty} qtl · ${o.market} · est. ${rupee(o.estNet)} · ${who} · Status: ${o.status}`));
    const label = actionFor(o);
    if (label) {
      const b = el('button', label, { type: 'button' });
      b.onclick = guard(async () => { await post(`/api/orders/${o.id}/advance`); await loadOrders(); });
      li.append(b);
    }
    ul.append(li);
  });
}
async function loadPools() {
  const pools = await api('/api/pools');
  const ul = $('pools'); ul.replaceChildren();
  if (!pools.length) ul.append(el('li', 'No pools yet. Add the first lot.'));
  pools.forEach((p) => ul.append(el('li', `${p.commodity}: ${p.totalQty} quintals from ${p.members.length} member(s): ${p.members.map((m) => `${m.fpo} (${m.qty})`).join(', ')}`)));
}

async function init() {
  const meta = await api('/api/meta');
  meta.commodities.forEach((c) => { $('commodity').append(el('option', c, { value: c })); $('pc').append(el('option', c, { value: c })); });
  document.querySelectorAll('nav button').forEach((b) => { b.onclick = () => show(b.dataset.view); });
  $('form').addEventListener('submit', compare);
  $('lang').addEventListener('change', (e) => { lang = e.target.value; applyLang(); });
  $('login').addEventListener('submit', guard(() => session(post('/api/auth/login', { email: $('le').value, password: $('lp').value }))));
  $('register').addEventListener('submit', guard(() => session(post('/api/auth/register', { name: $('rn').value, email: $('re').value, password: $('rp').value, role: $('rr').value }))));
  $('logout').onclick = guard(async () => { await post('/api/auth/logout'); user = null; renderUser(); show('market'); });
  $('poolform').addEventListener('submit', guard(async () => { await post('/api/pools', { commodity: $('pc').value, qty: Number($('pq').value) }); await loadPools(); }));
  user = (await api('/api/auth/me')).user;
  renderUser(); show(current); compare();
}
init().catch(() => say('Could not load the app. Please refresh.'));
