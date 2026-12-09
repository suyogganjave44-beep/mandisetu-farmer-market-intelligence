'use strict';
const T = {
  en: { lang: 'Language', crop: 'Crop', qty: 'Quantity (quintals)', go: 'Compare', m: 'Market', p: 'Price/qtl', n: 'Take-home (est.)', s: 'Data', sell: 'Sell here', ok: 'Market data (sample)', fail: 'Could not load data.' },
  hi: { lang: 'भाषा', crop: 'फसल', qty: 'मात्रा (क्विंटल)', go: 'तुलना करें', m: 'मंडी', p: 'भाव/क्विंटल', n: 'हाथ में आने वाली रकम (अनुमान)', s: 'डेटा', sell: 'यहाँ बेचें', ok: 'बाज़ार डेटा (नमूना)', fail: 'डेटा लोड नहीं हो सका।' },
  mr: { lang: 'भाषा', crop: 'पीक', qty: 'प्रमाण (क्विंटल)', go: 'तुलना करा', m: 'बाजार', p: 'भाव/क्विंटल', n: 'हातात येणारी रक्कम (अंदाज)', s: 'डेटा', sell: 'येथे विका', ok: 'बाजार डेटा (नमुना)', fail: 'डेटा लोड झाला नाही.' },
};
const $ = (id) => document.getElementById(id);
const rupee = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
let lang = 'en';

function el(tag, text, attrs = {}) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v));
  return e;
}
function applyLang() {
  const t = T[lang];
  document.documentElement.lang = lang;
  [['l-lang', 'lang'], ['l-crop', 'crop'], ['l-qty', 'qty'], ['b-go', 'go'], ['t-m', 'm'], ['t-p', 'p'], ['t-n', 'n'], ['t-s', 's']]
    .forEach(([id, k]) => { $(id).textContent = t[k]; });
}
async function api(url, opts) {
  const r = await fetch(url, opts);
  const body = await r.json();
  if (!r.ok) throw new Error(body.error || 'Request failed');
  return body;
}
const post = (url, body) => api(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

async function compare(e) {
  e.preventDefault();
  $('error').textContent = '';
  const commodity = $('commodity').value, qty = Number($('qty').value);
  try {
    const res = await api(`/api/options?commodity=${encodeURIComponent(commodity)}&qty=${qty}`);
    $('disc').textContent = res.disclaimer;
    const rows = $('rows'); rows.replaceChildren();
    res.options.forEach((o) => {
      const tr = el('tr');
      tr.append(el('td', String(o.rank)), el('td', o.market), el('td', rupee(o.modalPrice)),
        el('td', `${rupee(o.net)} (${rupee(o.netPerQtl)}/qtl)`), el('td', `${T[lang].ok} · ${o.date}`));
      const b = el('button', T[lang].sell, { 'aria-label': `${T[lang].sell}: ${o.market}` });
      b.type = 'button';
      b.onclick = () => placeOrder(o.market, commodity, qty);
      const td = el('td'); td.append(b); tr.append(td); rows.append(tr);
    });
    const adv = await post('/api/advice', { commodity, qty, lang });
    $('advice').textContent = `${adv.text} (${adv.source})`;
  } catch (err) { $('error').textContent = err.message || T[lang].fail; }
}
async function placeOrder(market, commodity, qty) {
  try { renderOrder(await post('/api/orders', { market, commodity, qty })); }
  catch (err) { $('error').textContent = err.message; }
}
function renderOrder(o) {
  let li = document.querySelector(`[data-id="${o.id}"]`);
  if (!li) { li = el('li', '', { 'data-id': o.id }); $('orders').append(li); }
  li.replaceChildren(el('span', `${o.commodity} ${o.qty} qtl → ${o.market}: ${o.status} `));
  const b = el('button', 'Next step'); b.type = 'button';
  b.onclick = async () => { const n = await post(`/api/orders/${o.id}/advance`, {}); renderOrder(n); $('status').textContent = `${n.market}: ${n.status}`; };
  li.append(b);
}
async function init() {
  const meta = await api('/api/meta');
  meta.commodities.forEach((c) => $('commodity').append(el('option', c, { value: c })));
  $('form').addEventListener('submit', compare);
  $('lang').addEventListener('change', (e) => { lang = e.target.value; applyLang(); });
  $('pool').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const p = await post('/api/pools', { fpo: $('fpo').value, commodity: $('commodity').value, qty: Number($('qty').value) });
      $('poolout').textContent = `${p.commodity}: ${p.members.length} FPO(s), ${p.totalQty} quintals pooled. Bulk premium is negotiated with buyers and not guaranteed.`;
    } catch (err) { $('error').textContent = err.message; }
  });
}
init().catch(() => { $('error').textContent = T[lang].fail; });
