'use strict';
/* Lightweight layered-parallax farmland scene on a 2D canvas (no 3D library: fast on phones). */
(() => {
  const cv = document.getElementById('scene'), ctx = cv.getContext('2d');
  const small = matchMedia('(max-width:700px)').matches, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const dpr = Math.min(window.devicePixelRatio || 1, small ? 1 : 1.5);
  const parts = Array.from({ length: small ? 18 : 40 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2, s: 0.02 + Math.random() * 0.05 }));
  let w = 0, h = 0, t = 0, px = 0, py = 0, visible = true;
  function size() { w = cv.clientWidth; h = cv.clientHeight; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  function hill(base, amp, freq, color, depth, rows) {
    const off = px * depth * 30, sy = (window.scrollY || 0) * depth * 0.15;
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) ctx.lineTo(x, h * base + Math.sin((x + off) * freq + t * 0.2) * amp - sy - py * depth * 12);
    ctx.lineTo(w, h); ctx.closePath(); ctx.fillStyle = color; ctx.fill();
    if (rows) { ctx.strokeStyle = 'rgba(182,224,74,.18)'; ctx.lineWidth = 1; for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.moveTo(w / 2 + (i - 7) * 8, h * (base + .03)); ctx.lineTo(w / 2 + (i - 7) * (w / 9), h); ctx.stroke(); } }
  }
  function draw() {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0b2415'); g.addColorStop(.45, '#3d6b34'); g.addColorStop(.7, '#e8b865'); g.addColorStop(1, '#f4d58d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const sg = ctx.createRadialGradient(w * .72 + px * 14, h * .5, 5, w * .72 + px * 14, h * .5, h * .45);
    sg.addColorStop(0, 'rgba(255,240,190,.95)'); sg.addColorStop(1, 'rgba(255,240,190,0)'); ctx.fillStyle = sg; ctx.fillRect(0, 0, w, h);
    hill(.62, 26, .004, '#2f5d2c', .2, false); hill(.72, 34, .006, '#1f4a22', .5, true); hill(.86, 28, .009, '#0f3018', 1, true);
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(0, h * .6, w, h * .12); // soft ground fog
    ctx.fillStyle = 'rgba(255,250,220,.7)';
    parts.forEach((p) => { p.y -= p.s * 0.004; p.x += Math.sin(t + p.r) * 0.0004; if (p.y < 0) p.y = 1; ctx.beginPath(); ctx.arc(p.x * w, p.y * h, p.r, 0, 6.3); ctx.fill(); });
  }
  function loop() { if (visible) { t += 0.016; draw(); } if (!still) requestAnimationFrame(loop); }
  addEventListener('resize', () => { size(); draw(); });
  addEventListener('pointermove', (e) => { px = e.clientX / innerWidth - .5; py = e.clientY / innerHeight - .5; });
  addEventListener('deviceorientation', (e) => { if (e.gamma != null) { px = Math.max(-.5, Math.min(.5, e.gamma / 60)); py = Math.max(-.5, Math.min(.5, (e.beta - 45) / 90)); } });
  new IntersectionObserver((en) => { visible = en[0].isIntersecting; }).observe(cv);
  size(); draw(); if (!still) loop();
})();
