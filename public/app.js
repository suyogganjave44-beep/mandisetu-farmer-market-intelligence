(() => {
  const state = {
    token: localStorage.getItem('mandisetu_token') || '',
    user: null,
    lang: localStorage.getItem('mandisetu_lang') || 'en',
    crops: [],
    markets: [],
    map: null,
    markers: []
  };

  const $ = (sel) => document.querySelector(sel);

  async function api(path, options = {}) {
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (state.token) headers.Authorization = `Bearer ${state.token}`;
    const res = await fetch(path, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || data.message || `Request failed (${res.status})`);
    return data;
  }

  // 1. 3D Perspective Tilt Micro-Interactions
  function bind3DTilt() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.querySelectorAll('.card, .stat-card').forEach((card) => {
      if (card.dataset.tiltBound) return;
      card.dataset.tiltBound = 'true';
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        card.style.transform = `perspective(950px) rotateX(${(-y * 6).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg) translateZ(5px)`;
      });
      card.addEventListener('pointerleave', () => {
        card.style.transform = 'perspective(950px) rotateX(0deg) rotateY(0deg) translateZ(0px)';
      });
    });
  }

  // 2. Auth UI Sync
  function syncAuthUI() {
    const logoutBtn = $('#logout-btn');
    const userBadge = $('#user-badge');
    const authSection = $('#auth-section');

    if (state.user) {
      logoutBtn.hidden = false;
      userBadge.hidden = false;
      userBadge.textContent = `${state.user.name} (${state.user.role})`;
      authSection.hidden = true;
    } else {
      logoutBtn.hidden = true;
      userBadge.hidden = true;
      authSection.hidden = false;
    }
  }

  async function loadCurrentUser() {
    if (!state.token) return syncAuthUI();
    try {
      const res = await api('/api/auth/me');
      state.user = res.user || res;
    } catch {
      state.token = '';
      localStorage.removeItem('mandisetu_token');
      state.user = null;
    }
    syncAuthUI();
  }

  // 3. Load Prices, Crops & Map
  async function loadMarketData(crop = '', qty = 10) {
    try {
      const query = new URLSearchParams({ ...(crop ? { crop } : {}), quantity: String(qty) });
      const data = await api(`/api/prices?${query.toString()}`);
      const items = data.markets || data.prices || data || [];
      state.markets = Array.isArray(items) ? items : [];

      if (!state.crops.length && state.markets.length) {
        state.crops = [...new Set(state.markets.map((m) => m.crop).filter(Boolean))];
        populateCropSelects(state.crops);
        renderCropsCatalog(state.crops);
      }

      if ($('#stat-markets') && state.markets.length) {
        $('#stat-markets').textContent = state.markets.length;
      }
      if ($('#stat-crops') && state.crops.length) {
        $('#stat-crops').textContent = state.crops.length;
      }

      renderMarketTable(state.markets, qty);
      renderMapMarkers(state.markets);
    } catch (err) {
      $('#market-table-body').innerHTML = `<tr><td colspan="6">${escapeHtml(err.message)}</td></tr>`;
    }
  }

  function populateCropSelects(crops) {
    const options = crops.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    $('#market-crop').innerHTML = options || '<option value="Wheat">Wheat</option>';
    $('#pool-crop').innerHTML = options || '<option value="Wheat">Wheat</option>';
  }

  function renderMarketTable(rows, qty) {
    const tbody = $('#market-table-body');
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="6">No market records found for this selection.</td></tr>';
      return;
    }
    tbody.innerHTML = rows.map((row, idx) => {
      const price = Number(row.price || row.modalPrice || 0);
      const takeHome = Number(row.takeHome || price * qty);
      const source = row.source || 'AGMARKNET';
      return `
        <tr>
          <td><strong>#${idx + 1}</strong></td>
          <td><strong>${escapeHtml(row.market || row.mandi || 'Mandi')}</strong><br><small>${escapeHtml(row.state || '')}</small></td>
          <td>₹${price.toLocaleString('en-IN')}</td>
          <td><strong>₹${takeHome.toLocaleString('en-IN')}</strong></td>
          <td><span class="badge-pill">${escapeHtml(source)}</span></td>
          <td>
            <button type="button" class="btn btn-secondary sell-btn" data-market="${escapeHtml(row.market || '')}" data-crop="${escapeHtml(row.crop || '')}" data-price="${price}">
              Sell here
            </button>
          </td>
        </tr>
      `;
    }).join('');
  }

  function renderCropsCatalog(crops) {
    const grid = $('#crops-grid');
    if (!grid) return;
    grid.innerHTML = crops.map((crop) => `
      <article class="card">
        <h3>${escapeHtml(crop)}</h3>
        <p>Live mandi tracking, transport-adjusted net realization, and collective pooling support.</p>
      </article>
    `).join('');
    bind3DTilt();
  }

  function renderMapMarkers(markets) {
    if (!window.L || !$('#india-map')) return;
    if (!state.map) {
      state.map = L.map('india-map').setView([21.1458, 79.0882], 5);
      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OpenStreetMap &copy; CARTO'
      }).addTo(state.map);
    }
    state.markers.forEach((m) => m.remove());
    state.markers = [];

    markets.forEach((m) => {
      if (typeof m.lat !== 'number' || typeof m.lng !== 'number') return;
      const marker = L.circleMarker([m.lat, m.lng], {
        radius: 8,
        color: '#fbbf24',
        fillColor: '#22c55e',
        fillOpacity: 0.85
      }).addTo(state.map);
      marker.bindPopup(`<strong>${escapeHtml(m.market || '')}</strong><br>${escapeHtml(m.crop || '')}: ₹${m.price}/qtl`);
      marker.on('click', () => {
        $('#map-status').textContent = `${m.market}: ${m.crop} trading at ₹${m.price}/quintal`;
      });
      state.markers.push(marker);
    });
  }

  // 4. Pools & Orders
  async function loadPools() {
    try {
      const data = await api('/api/pools');
      const pools = data.pools || data || [];
      $('#pools-list').innerHTML = pools.length
        ? pools.map((p) => `
            <article class="card">
              <h3>${escapeHtml(p.crop)} Pool</h3>
              <p>Total Pooled: <strong>${Number(p.totalQuantity || p.quantity || 0)} quintals</strong></p>
              <p>Members: ${Number(p.members || 1)}</p>
            </article>
          `).join('')
        : '<p class="disclaimer-note">No active pools yet. Add your lot above to start one.</p>';
      bind3DTilt();
    } catch { /* non-blocking */ }
  }

  async function loadOrders() {
    try {
      const data = await api('/api/orders');
      const orders = data.orders || data || [];
      $('#orders-list').innerHTML = orders.length
        ? orders.map((o) => `
            <article class="card">
              <h3>${escapeHtml(o.crop)} — ${Number(o.quantity)} qtl</h3>
              <p>Market: ${escapeHtml(o.market || 'Direct')}</p>
              <p>Status: <span class="badge-pill">${escapeHtml(o.status || 'open')}</span></p>
            </article>
          `).join('')
        : '<p class="disclaimer-note">No marketplace orders posted yet.</p>';
      bind3DTilt();
    } catch { /* non-blocking */ }
  }

  function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  // 5. Event Listeners
  document.addEventListener('DOMContentLoaded', async () => {
    bind3DTilt();
    $('#lang-select').value = state.lang;

    $('#lang-select').addEventListener('change', (e) => {
      state.lang = e.target.value;
      localStorage.setItem('mandisetu_lang', state.lang);
      document.documentElement.lang = state.lang;
    });

    $('#login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      $('#login-error').textContent = '';
      try {
        const res = await api('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            email: $('#login-email').value.trim(),
            password: $('#login-password').value
          })
        });
        state.token = res.token;
        state.user = res.user;
        localStorage.setItem('mandisetu_token', state.token);
        syncAuthUI();
      } catch (err) {
        $('#login-error').textContent = err.message;
      }
    });

    $('#register-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      $('#register-error').textContent = '';
      try {
        const res = await api('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name: $('#reg-name').value.trim(),
            email: $('#reg-email').value.trim(),
            password: $('#reg-password').value,
            role: $('#reg-role').value
          })
        });
        state.token = res.token;
        state.user = res.user;
        localStorage.setItem('mandisetu_token', state.token);
        syncAuthUI();
      } catch (err) {
        $('#register-error').textContent = err.message;
      }
    });

    $('#logout-btn').addEventListener('click', () => {
      state.token = '';
      state.user = null;
      localStorage.removeItem('mandisetu_token');
      syncAuthUI();
    });

    $('#market-compare-form').addEventListener('submit', (e) => {
      e.preventDefault();
      loadMarketData($('#market-crop').value, Number($('#market-qty').value) || 10);
    });

    $('#ai-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const q = $('#ai-question').value.trim();
      if (!q) return;
      $('#ai-response').textContent = 'Analyzing live mandi trends...';
      try {
        const res = await api('/api/advice', {
          method: 'POST',
          body: JSON.stringify({ question: q, lang: state.lang })
        });
        $('#ai-response').textContent = res.advice || res.answer || JSON.stringify(res);
      } catch (err) {
        $('#ai-response').textContent = err.message;
      }
    });

    $('#voice-btn').addEventListener('click', () => {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognition) {
        $('#ai-response').textContent = 'Voice input is not supported in this browser.';
        return;
      }
      const recognition = new SpeechRecognition();
      recognition.lang = state.lang === 'hi' ? 'hi-IN' : state.lang === 'mr' ? 'mr-IN' : 'en-IN';
      recognition.onresult = (event) => {
        $('#ai-question').value = event.results[0][0].transcript;
      };
      recognition.start();
    });

    $('#weather-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const loc = $('#weather-location').value.trim();
      if (!loc) return;
      $('#weather-result').textContent = 'Fetching forecast...';
      try {
        const res = await api(`/api/weather?location=${encodeURIComponent(loc)}`);
        $('#weather-result').textContent = res.summary || `${res.location || loc}: ${res.temp ?? ''}°C — ${res.condition || 'Clear'}`;
      } catch (err) {
        $('#weather-result').textContent = err.message;
      }
    });

    $('#geo-btn').addEventListener('click', () => {
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition(async ({ coords }) => {
        try {
          const res = await api(`/api/weather?lat=${coords.latitude}&lon=${coords.longitude}`);
          $('#weather-result').textContent = res.summary || `${res.temp ?? ''}°C — ${res.condition || 'Clear'}`;
        } catch (err) {
          $('#weather-result').textContent = err.message;
        }
      });
    });

    $('#pool-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api('/api/pools', {
          method: 'POST',
          body: JSON.stringify({
            crop: $('#pool-crop').value,
            quantity: Number($('#pool-qty').value) || 10
          })
        });
        loadPools();
      } catch (err) {
        alert(err.message);
      }
    });

    await loadCurrentUser();
    await Promise.all([loadMarketData(), loadPools(), loadOrders()]);
  });
})();
