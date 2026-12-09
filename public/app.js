'use strict';
const T = {
  en: { crop: 'Crop', qty: 'Quantity (quintals)', go: 'Compare', m: 'Market', p: 'Price/qtl', n: 'Take-home (est.)', s: 'Data', sell: 'Sell here', ok: 'Sample data', login: 'Please log in first' },
  hi: { crop: 'फसल', qty: 'मात्रा (क्विंटल)', go: 'तुलना करें', m: 'मंडी', p: 'भाव/क्विंटल', n: 'हाथ में आने वाली रकम (अनुमान)', s: 'डेटा', sell: 'यहाँ बेचें', ok: 'नमूना डेटा', login: 'पहले लॉग इन करें' },
  mr: { crop: 'पीक', qty: 'प्रमाण (क्विंटल)', go: 'तुलना करा', m: 'बाजार', p: 'भाव/क्विंटल', n: 'हातात येणारी रक्कम (अंदाज)', s: 'डेटा', sell: 'येथे विका', ok: 'नमुना डेटा', login: 'आधी लॉग इन करा' },
};
const ICON = { Wheat: '🌾', Rice: '🍚', Onion: '🧅', Tomato: '🍅', Cotton: '☁️', Soybean: '🫘', Sugarcane: '🎋' };
const CITIES = { Nashik: [20.0, 73.79], Pune: [18.52, 73.86], Mumbai: [19.08, 72.88], Nagpur: [21.15, 79.09], Delhi: [28.61, 77.21], Lucknow: [26.85, 80.95] };
const $ = (id) => document.getElementById(id);
const rupee = (n) => (n == null ? '—' : '₹' + Math.round(n).toLocaleString('en-IN'));
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
let lang = 'en', user = null;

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
function renderUser() {
  $('auth').hidden = !!user; $('logout').hidden = !user; $('orders').hidden = !user;
  $('who').textContent = user ? `${user.name} (${user.role})` : '';
  document.querySelectorAll('[data-auth]').forEach((b) => { b.hidden = !user; });
  $('poolform').hidden = !user || user.role === 'buyer';
}
async function session(p) { user = (await p).user; renderUser(); if (user) { loadOrders().catch((e) => say(e.message)); location.hash = '#market'; } }

/* ---------- market comparison + official data ---------- */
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
      tr.append(el('td', String(o.rank)), el('td', o.market), el('td', rupee(o.modalPrice)), el('td', `${rupee(o.net)} (${rupee(o.netPerQtl)}/qtl)`), el('td', `${T[lang].ok} · ${o.date}`));
      const b = el('button', T[lang].sell, { 'aria-label': `${T[lang].sell}: ${o.market}`, type: 'button' });
      b.onclick = guard(async () => {
        if (!user) { location.hash = '#auth'; throw new Error(T[lang].login); }
        await post('/api/orders', { market: o.market, commodity, qty });
        await loadOrders(); location.hash = '#orders';
      });
      const td = el('td'); td.append(b); tr.append(td); rows.append(tr);
    });
    post('/api/advice', { commodity, qty, lang }).then((adv) => { $('advice').textContent = `${adv.text} (${adv.source})`; }).catch(() => {});
    loadLive(commodity);
  } catch (err) { say(err.message); }
}
async function loadLive(commodity) {
  const box = $('live'); box.replaceChildren(el('p', 'Loading official prices…'));
  try {
    const r = await api(`/api/live?commodity=${encodeURIComponent(commodity)}`);
    if (!r.live) { box.replaceChildren(el('p', r.reason === 'not-configured' ? 'Official AGMARKNET data is not connected yet (no API key on the server). The table above uses clearly labelled sample data.' : 'Official data is unavailable right now. Showing sample data above only.')); return; }
    if (!r.records.length) { box.replaceChildren(el('p', `No official records found for ${commodity} today.`)); return; }
    const t = el('table'); const head = el('tr');
    ['Market', 'District', 'Min', 'Max', 'Modal', 'Date'].forEach((h) => head.append(el('th', h, { scope: 'col' })));
    t.append(head);
    r.records.slice(0, 15).forEach((x) => { const tr = el('tr'); [x.market, x.district, rupee(x.minPrice), rupee(x.maxPrice), rupee(x.modalPrice), x.date].forEach((v) => tr.append(el('td', v))); t.append(tr); });
    const wrap = el('div', '', { class: 'scroll' }); wrap.append(t);
    box.replaceChildren(wrap, el('p', `Source: ${r.source} · fetched ${new Date(r.fetchedAt).toLocaleString()} · prices in ₹ per quintal`, { class: 'note' }));
  } catch (err) { box.replaceChildren(el('p', err.message)); }
}

/* ---------- map ---------- */
const NS = 'http://www.w3.org/2000/svg';
const proj = (lng, lat) => [((lng - 67) / 31) * 310, ((38 - lat) / 32) * 320];
const LAND = [[[68.2, 23.7], [69.5, 22.4], [70.5, 21], [72, 20.7], [72.8, 19], [73.3, 16.5], [74.4, 14.6], [75, 12.5], [76.3, 9.5], [77.2, 8.1], [78.2, 8.9], [79.8, 10.3], [80.3, 13], [80.1, 15.5], [82.3, 16.8], [84.8, 19.2], [86.8, 21.4], [88, 21.6], [88.5, 24.2], [88.1, 26.5], [84, 27.3], [81, 29.2], [80.2, 30.5], [79, 31], [78.8, 32.5], [77.8, 35.5], [74.5, 37], [74.3, 34.5], [75, 32.5], [74, 31], [72, 29.5], [70.5, 28], [69.5, 26.5], [70.3, 24.6]],
  [[88.1, 26.5], [88.9, 27.3], [92, 27.1], [95.2, 28.3], [97.2, 28], [96, 26.4], [94.5, 24.5], [93, 22.3], [92.2, 24.3], [91, 25.2], [89.8, 25.5], [89, 26.3]]];
async function loadMap() {
  const svg = $('india');
  LAND.forEach((poly) => { const p = document.createElementNS(NS, 'polygon'); p.setAttribute('points', poly.map(([x, y]) => proj(x, y).join(',')).join(' ')); p.setAttribute('class', 'land'); svg.append(p); });
  const { markets } = await api('/api/markets');
  $('s-markets').dataset.count = markets.length;
  markets.forEach((m) => {
    const [x, y] = proj(m.lng, m.lat), c = document.createElementNS(NS, 'circle');
    [['cx', x], ['cy', y], ['r', 6], ['class', 'pin'], ['tabindex', 0], ['role', 'button'], ['aria-label', `${m.market}, ${m.state}`]].forEach(([k, v]) => c.setAttribute(k, v));
    const open = () => {
      const box = $('mapinfo'); box.replaceChildren(el('h3', m.market), el('p', `${m.state} · Sample data (not live)`, { class: 'note' }));
      m.crops.forEach((cr) => box.append(el('p', `${cr.commodity} (${cr.grade}): modal ${rupee(cr.modalPrice)}/qtl · min/max not in sample set · ${cr.date}`)));
      const a = el('a', 'Directions in OpenStreetMap', { href: `https://www.openstreetmap.org/directions?to=${m.lat}%2C${m.lng}`, target: '_blank', rel: 'noopener noreferrer' });
      box.append(a);
    };
    c.addEventListener('click', open); c.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    svg.append(c);
  });
}

/* ---------- crops ---------- */
async function loadCrops() {
  const { crops } = await api('/api/crops');
  $('s-crops').dataset.count = crops.length;
  $('crop-note').textContent = 'Prices below come from sample data. Crops with no data yet are shown honestly as unavailable.';
  crops.forEach((c) => {
    const card = el('article', '', { class: 'glass crop' });
    card.append(el('div', ICON[c.name] || '🌱', { class: 'ico', 'aria-hidden': 'true' }), el('h3', c.name));
    card.append(el('p', c.markets ? `${rupee(c.minModal)}–${rupee(c.maxModal)} /qtl (sample)` : 'No market data yet'),
      el('p', `${c.markets} market(s) · trend: not enough history`, { class: 'note' }));
    const b = el('button', 'Explore', { type: 'button', 'aria-label': `Explore ${c.name}` });
    b.onclick = () => { const opt = [...$('commodity').options].find((o) => o.value === c.name); if (opt) { $('commodity').value = c.name; compare(); } else say(`No market data for ${c.name} yet.`); location.hash = '#market'; };
    card.append(b); $('cropgrid').append(card);
  });
}

/* ---------- AI assistant ---------- */
function addMsg(text, me) { const li = el('li', text, me ? { class: 'me' } : {}); $('chatlog').append(li); li.scrollIntoView({ block: 'nearest' }); }
function setupChat() {
  addMsg('Hello! Ask me about mandi prices in English, हिन्दी or मराठी. I only use the market data available and will say when I have none.');
  $('chatform').addEventListener('submit', guard(async () => {
    const message = $('chatin').value.trim(); if (!message) return;
    addMsg(message, true); $('chatin').value = '';
    const r = await post('/api/chat', { message, lang });
    addMsg(`${r.text}\n[${r.source}; basis: ${r.basis}]`);
  }));
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SR) {
    $('mic').hidden = false;
    $('mic').onclick = () => { const r = new SR(); r.lang = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN' }[lang]; r.onresult = (e) => { $('chatin').value = e.results[0][0].transcript; }; r.onerror = () => say('Voice input failed. Please type instead.'); r.start(); };
  }
}

/* ---------- weather ---------- */
async function loadWeather(lat, lon) {
  const box = $('wx'); box.replaceChildren(el('p', 'Loading weather…')); $('alerts').replaceChildren();
  try {
    const w = await api(`/api/weather?lat=${lat}&lon=${lon}`);
    box.replaceChildren();
    [['Now', `${w.temperature ?? '—'} °C`], ['Humidity', `${w.humidity ?? '—'} %`], ['Wind', `${w.wind ?? '—'} km/h`]].forEach(([k, v]) => { const c = el('div', '', { class: 'glass stat' }); c.append(el('b', v), el('span', k)); box.append(c); });
    w.days.forEach((d) => { const c = el('div', '', { class: 'glass stat' }); c.append(el('b', `${d.rainChance ?? '—'}%`), el('span', `${d.date}: rain chance, max ${d.maxTemp ?? '—'} °C`)); box.append(c); });
    (w.alerts.length ? w.alerts : ['No weather alerts for the next 3 days.']).forEach((a) => $('alerts').append(el('li', a)));
    $('alerts').append(el('li', 'Source: Open-Meteo. Alerts are simple guidance, not official warnings.', { class: 'note' }));
  } catch (err) { box.replaceChildren(el('p', err.message)); }
}
function setupWeather() {
  Object.keys(CITIES).forEach((c) => $('city').append(el('option', c, { value: c })));
  $('city').onchange = () => loadWeather(...CITIES[$('city').value]);
  $('geo').onclick = () => { if (!navigator.geolocation) return say('Location is not supported on this device.'); navigator.geolocation.getCurrentPosition((p) => loadWeather(p.coords.latitude, p.coords.longitude), () => say('Location permission denied. Pick a city instead.')); };
  loadWeather(...CITIES.Nashik);
}

/* ---------- orders and pools ---------- */
function actionFor(o) {
  if (o.status === 'Requested' && user.role === 'buyer') return 'Accept order';
  if (o.status === 'Buyer matched' && user.role !== 'buyer') return 'Schedule pickup';
  if (o.status === 'Pickup scheduled' && user.role === 'buyer') return 'Mark paid';
  return null;
}
async function loadOrders() {
  if (!user) return;
  const list = await api('/api/orders'), ul = $('orderlist'); ul.replaceChildren();
  $('no-orders').textContent = list.length ? '' : 'No orders yet.';
  list.forEach((o) => {
    const who = user.role === 'buyer' ? `Seller: ${o.ownerName}` : (o.buyerName ? `Buyer: ${o.buyerName}` : 'Waiting for a buyer');
    const li = el('li'); li.append(el('span', `${o.commodity} · ${o.qty} qtl · ${o.market} · est. ${rupee(o.estNet)} · ${who} · ${o.status}`));
    const label = actionFor(o);
    if (label) { const b = el('button', label, { type: 'button' }); b.onclick = guard(async () => { await post(`/api/orders/${o.id}/advance`); await loadOrders(); }); li.append(b); }
    ul.append(li);
  });
}
async function loadPools() {
  const pools = await api('/api/pools'), ul = $('poollist'); ul.replaceChildren();
  if (!pools.length) ul.append(el('li', 'No pools yet. Log in as a farmer or FPO to add the first lot.'));
  pools.forEach((p) => ul.append(el('li', `${p.commodity}: ${p.totalQty} quintals from ${p.members.length} member(s): ${p.members.map((m) => `${m.fpo} (${m.qty})`).join(', ')}`)));
}

/* ---------- motion ---------- */
function motion() {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.1 });
  document.querySelectorAll('.reveal').forEach((s) => io.observe(s));
  const co = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return; co.unobserve(e.target);
    const end = Number(e.target.dataset.count) || 0; if (reduce) { e.target.textContent = end; return; }
    const t0 = performance.now(); (function step(t) { const k = Math.min(1, (t - t0) / 900); e.target.textContent = Math.round(end * k); if (k < 1) requestAnimationFrame(step); })(t0);
  }), { threshold: 0.5 });
  document.querySelectorAll('[data-count]').forEach((s) => co.observe(s));
}

async function init() {
  const meta = await api('/api/meta');
  meta.commodities.forEach((c) => { $('commodity').append(el('option', c, { value: c })); $('pc').append(el('option', c, { value: c })); });
  $('form').addEventListener('submit', compare);
  $('lang').addEventListener('change', (e) => { lang = e.target.value; applyLang(); });
  $('login').addEventListener('submit', guard(() => session(post('/api/auth/login', { email: $('le').value, password: $('lp').value }))));
  $('register').addEventListener('submit', guard(() => session(post('/api/auth/register', { name: $('rn').value, email: $('re').value, password: $('rp').value, role: $('rr').value }))));
  $('logout').onclick = guard(async () => { await post('/api/auth/logout'); user = null; renderUser(); location.hash = '#hero'; });
  $('poolform').addEventListener('submit', guard(async () => { await post('/api/pools', { commodity: $('pc').value, qty: Number($('pq').value) }); await loadPools(); }));
  user = (await api('/api/auth/me')).user; renderUser();
  motion(); setupChat(); setupWeather();
  await Promise.allSettled([compare(), loadMap(), loadCrops(), loadPools(), loadOrders()]);
}
init().catch(() => say('Could not load the app. Please refresh.'));
