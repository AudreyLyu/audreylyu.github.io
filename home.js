// 3,143 dots, one per U.S. county, travel through the page and settle into each picture.
// Positions live in page coordinates, so the dots scroll with the page. Where they settle, solid shapes take over.
(() => {
  const D = window.DOTS, N = D.n, $ = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cv = $('#dots'), g = cv.getContext('2d'), TAU = Math.PI * 2;
  const F = () => new Float32Array(N), x = F(), y = F(), vx = F(), vy = F(), r = F(), tx = F(), ty = F(), tr = F(), wait = F(), stiff = F();
  const col = new Float32Array(N * 3), tcol = new Float32Array(N * 3);
  const rnd = (seed => () => (seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 0x9e3779b9 | 0, (seed >>> 0) / 4294967296))(7);
  const A = Float32Array.from({ length: N }, rnd), B = Float32Array.from({ length: N }, rnd);
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  // One small palette a scene, all greyed (Morandi): land or track, quiet marks, marks, highlight
  const TONE = { dust: '#cbbfb2', map: { land: '#cbb7ab', faint: '#ab968b', dot: '#5f524c', big: '#8a766c', hot: '#9c5848' }, clock: { track: '#5b676f', track2: '#6f7c85', bar: '#b3bcc0', hot: '#dfb09d', now: '#f6f1ea', now2: '#f3d3c5' },
    court: { floor: '#aab19d', line: '#f4f0e6b8', net: '#332d2a', ball: '#f4f0e6', hot: '#9c5848' }, years: { bar: '#b0a498', hot: '#6f8997' }, one: { land: '#393431', dot: '#b5aa9d', hot: '#d8ae9c' } };
  const cDust = rgb(TONE.dust), cFaint = rgb(TONE.map.faint), cDot = rgb(TONE.map.dot), cBig = rgb(TONE.map.big), cHot = rgb(TONE.map.hot), cBall = rgb(TONE.court.ball), cOne = rgb(TONE.one.hot), cOneDot = rgb(TONE.one.dot);
  const paint = (i, c) => { tcol[i * 3] = c[0]; tcol[i * 3 + 1] = c[1]; tcol[i * 3 + 2] = c[2]; };
  for (let i = 0; i < N; i++) stiff[i] = 34 + 46 * rnd();

  let W = 0, H = 0, dpr = 1, scene = null, stage = null, box = { x: 0, y: 0, w: 1, h: 1 }, running = false, last = 0, moving = 0, age = 0, ink = 0;
  let sized = false, harm = false, hour = 17, found = false, open = false, ripple = null, hot = -1;

  // ---------------------------------------------------------------- where every dot belongs in a scene
  const maxEmp = Math.max(...D.emp.map(e => e || 0)), seven = new Set(D.seven), byX = [...D.mx.keys()].sort((a, b) => D.mx[a] - D.mx[b]);
  const inDisc = (i, cx, cy, R) => { const a = A[i] * TAU, q = Math.sqrt(B[i]) * R; tx[i] = cx + Math.cos(a) * q; ty[i] = cy + Math.sin(a) * q; };
  const place = {
    photo(i, b) { inDisc(i, b.w * .42, b.h * .62, b.w * .3); tr[i] = 1.1; paint(i, cDust); },
    map(i, b) {
      const known = D.emp[i] !== null; tx[i] = D.mx[i] * b.w; ty[i] = D.my[i] * b.w;
      if (sized) { tr[i] = known ? Math.max(.5, Math.sqrt(D.emp[i] / maxEmp) * b.w * .043) : .5; paint(i, seven.has(i) ? cHot : known ? cBig : cFaint); }
      else { tr[i] = Math.max(.85, b.w * .0021); paint(i, known ? cDot : cFaint); }
    },
    clock(i, b) { const h = C.of[i], a = (h + .5) / 24 * TAU, q = C.r0 + A[i] * C.to[h], s = (B[i] - .5) * C.w; tx[i] = b.w / 2 + Math.sin(a) * q + Math.cos(a) * s; ty[i] = b.w / 2 - Math.cos(a) * q + Math.sin(a) * s; tr[i] = 1.1; paint(i, rgb(C.hue(h))); },
    court(i, b) { const k = i % 24; inDisc(i, K.x[k], K.y[k], K.r); tr[i] = 1.1; paint(i, cBall); },
    years(i, b) { const j = Y.bars[Y.of[i]]; tx[i] = j.x + A[i] * j.w; ty[i] = j.y + B[i] * j.h; tr[i] = 1.1; paint(i, rgb(j.c)); },
    one(i, b) {
      if (open) { const s = b.w * .96; tx[i] = b.w * .02 + D.mx[i] * s; ty[i] = b.h * .5 + (D.my[i] - D.asp / 2) * s; tr[i] = Math.max(.8, s * .002); paint(i, cOneDot); return; }
      inDisc(i, b.w / 2, b.h / 2, ONE); tr[i] = 1.1; paint(i, cOne);
    },
  };
  const ONE = 15, solid = () => scene !== 'map' && !(scene === 'one' && open);

  // ---------------------------------------------------------------- the clock: one bar an hour
  const C = { r0: 0, w: 0, len: new Float32Array(24), to: new Float32Array(24), of: new Uint8Array(N), hue: h => harm && D.share[h] > D.mean ? TONE.clock.hot : TONE.clock.bar };
  { const t = D.crashes.reduce((a, b) => a + b, 0); let h = 0, sum = D.crashes[0]; for (let i = 0; i < N; i++) { while ((i + .5) / N * t > sum && h < 23) sum += D.crashes[++h]; C.of[(i * 1009) % N] = h; } }
  const cMax = Math.max(...D.crashes), sMax = Math.max(...D.share);
  function clock(b) { C.r0 = b.w * .19; C.w = b.w * .031; C.full = b.w * .262; for (let h = 0; h < 24; h++) C.to[h] = (harm ? D.share[h] / sMax : D.crashes[h] / cMax) * C.full; }

  // ---------------------------------------------------------------- the court: 24 balls, one of them 14% too big, as the record was
  const K = { x: new Float32Array(24), y: new Float32Array(24), hx: new Float32Array(24), hy: new Float32Array(24), vx: new Float32Array(24), vy: new Float32Array(24), r: 1, bad: 17, dim: 0 };
  function court(b) {
    const tall = b.h > b.w, s = (tall ? b.h : b.w) / 44, X = [4.3, 10.7, 18.5, 25.5, 33.3, 39.7], V = [2.5, 7.5, 12.5, 17.5]; K.s = s; K.tall = tall; K.r = s * 1.02;
    for (let k = 0; k < 24; k++) { const u = X[k / 4 | 0] * s, v = V[k % 4] * s; K.hx[k] = tall ? v : u; K.hy[k] = tall ? u : v; } K.x.set(K.hx); K.y.set(K.hy); K.vx.fill(0); K.vy.fill(0);
    const n = $('#note'); n.style.left = K.hx[K.bad] + 'px'; n.style.top = K.hy[K.bad] + K.r * 1.9 + 'px';
    K.under = Array.from(K.hx, (u, k) => k !== K.bad && Math.abs(u - K.hx[K.bad]) < n.offsetWidth / 2 + K.r && K.hy[k] > K.hy[K.bad] - 1 + K.r && K.hy[k] < K.hy[K.bad] + K.r * 2.9 + n.offsetHeight);
  }

  // ---------------------------------------------------------------- the career as bars
  const JOBS = [[2015.5, 2017.5, 'Corporate banking relationship manager', '2015 to 2017'], [2017.5, 2023.25, 'Risk policy and governance manager', '2017 to 2023'], [2021.42, 2021.92, 'Head office secondment, data and system manager', '2021'], [2023.25, 2026.6, 'Corporate credit risk and control specialist', '2023 to 2026'], [2026.67, 2027.95, 'M.S. in data science, Wayne State', '2026 to 2027']];
  const Y = { bars: [], of: new Uint8Array(N) };
  function years(b) {
    const t0 = 2015.5, t1 = 2027.95, X = t => (t - t0) / (t1 - t0) * b.w, row = b.h / JOBS.length, T = 12, el = $('#years'); el.textContent = '';
    Y.bars = JOBS.map((j, k) => ({ x: X(j[0]), w: X(j[1]) - X(j[0]) - 3, y: row * (k + 1) - T, h: T, c: k === 4 ? TONE.years.hot : TONE.years.bar }));
    const sum = Y.bars.reduce((s, j) => s + j.w, 0); let k = 0, acc = Y.bars[0].w; for (let i = 0; i < N; i++) { while ((i + .5) / N * sum > acc && k < 4) acc += Y.bars[++k].w; Y.of[byX[i]] = k; }
    JOBS.forEach((j, k) => {
      const e = document.createElement('span'), t = document.createElement('b'); t.textContent = j[2]; e.append(t, j[3]); e.style.top = Y.bars[k].y - 9 + 'px'; e.style.transform = 'translateY(-100%)'; el.append(e);
      e.style.left = Math.max(0, Math.min(X(j[0]), b.w - e.offsetWidth)) + 'px';
    });
  }

  // ---------------------------------------------------------------- city names beside the seven big counties
  const CITY = [[0, 'Bay Area', 'r'], [1, 'Seattle', 'r'], [3, 'Los Angeles', 'r'], [2, 'New York', 'b'], [6, 'Atlanta', 'r']];
  function cities(b) {
    all('#wage .stage i').forEach((e, k) => { const [n, t, side] = CITY[k], i = D.seven[n], R = Math.sqrt(D.emp[i] / maxEmp) * b.w * .043; e.textContent = t; e.style.left = (side === 'r' ? D.mx[i] * b.w + R + 7 : Math.min(D.mx[i] * b.w - R * .1, b.w + 14 - e.offsetWidth)) + 'px'; e.style.top = D.my[i] * b.w + (side === 'r' ? 0 : R + 13) + 'px'; });
  }

  // ---------------------------------------------------------------- scenes
  const measure = el => { const q = el.getBoundingClientRect(); return { x: q.left + scrollX, y: q.top + scrollY, w: q.width, h: q.height }; };
  const layout = { map: cities, clock, court, years };
  function aim(stagger) {
    if (layout[scene]) layout[scene](box);
    const snap = calm || ink >= 1 && solid();                             // hidden inside a solid shape: move there unseen
    for (let i = 0; i < N; i++) { place[scene](i, box); wait[i] = stagger && !snap ? A[i] * stagger : 0; }
    if (snap) { x.set(tx); y.set(ty); r.set(tr); col.set(tcol); vx.fill(0); vy.fill(0); }
    if (calm) { C.len.set(C.to); K.dim = found ? 1 : 0; ink = 1; }
    wake();
  }
  const secs = all('section'), rail = all('.nav a[href^="#"]'), touched = {}, timers = {}; let began = 0;
  function enter(sec) {
    const name = sec.dataset.scene; if (name === scene) return;
    const el = sec.querySelector('[data-stage]'), b = measure(el), first = !scene;
    if (!first) { const dx = box.x - b.x, dy = box.y - b.y; for (let i = 0; i < N; i++) { x[i] += dx; y[i] += dy; } }
    scene = name; stage = el; box = b; open = false; ripple = null; hot = -1; tip.style.opacity = 0; age = 0; ink = first && name === 'photo' ? 1 : 0; C.len.fill(0);
    if (!first && !calm) for (let i = 0; i < N; i++) { const a = A[i] * TAU; vx[i] += Math.cos(a) * 120; vy[i] += Math.sin(a) * 120; }
    if (first && name !== 'photo') for (let i = 0; i < N; i++) { x[i] = A[i] * innerWidth - b.x; y[i] = B[i] * innerHeight + scrollY - b.y; r[i] = 1; col.set(cDust, i * 3); }
    aim(.3); document.body.dataset.at = name; rail.forEach(a => a.classList.toggle('on', a.hash === '#' + sec.id));
    if (name === 'map' && !sized && !touched.wage) timers.wage = setTimeout(() => touched.wage || count(true), 2600);
    if (name === 'clock' && !harm && !touched.clock) timers.clock = setTimeout(() => touched.clock || severity(true), 2800);
    if (name === 'court' && !began) began = performance.now();
  }
  function look() {
    const mid = scrollY + innerHeight * .5; let best = secs[0], d = 1e9;
    for (const s of secs) { const q = s.getBoundingClientRect(), t = q.top + scrollY, e = Math.max(t - mid, mid - (t + q.height), 0); if (e < d) { d = e; best = s; } }
    enter(best); follow(); wake();
  }
  function follow() { const b = measure(stage); if (Math.abs(b.w - box.w) > 1 || Math.abs(b.h - box.h) > 1) { box = b; aim(0); } else box = b; }

  // ---------------------------------------------------------------- motion
  function step(dt) {
    let busy = 0; age += dt; const want = solid() ? Math.min(1, Math.max(0, (age - .55) / .5)) : 0; if (want !== ink) { ink = want > ink ? want : Math.max(0, ink - dt * 6); busy++; }
    if (scene === 'clock') for (let h = 0; h < 24; h++) { const d = C.to[h] - C.len[h]; C.len[h] += d * (1 - Math.exp(-6.5 * dt)); if (Math.abs(d) > .2) busy++; }
    if (scene === 'court') { const d = (found ? 1 : 0) - K.dim; K.dim += d * (1 - Math.exp(-7 * dt)); if (Math.abs(d) > .01) busy++; }
    if (scene === 'court') for (let k = 0; k < 24; k++) {
      if (ripple) { const dx = K.x[k] - ripple.x, dy = K.y[k] - ripple.y, l = Math.hypot(dx, dy) || 1, e = l - ripple.t * 620; if (e < 0 && e > -30) { K.vx[k] += dx / l * 26; K.vy[k] += dy / l * 26; } }
      K.vx[k] += ((K.hx[k] - K.x[k]) * 190 - K.vx[k] * 13) * dt; K.vy[k] += ((K.hy[k] - K.y[k]) * 190 - K.vy[k] * 13) * dt; K.x[k] += K.vx[k] * dt; K.y[k] += K.vy[k] * dt; if (Math.abs(K.vx[k]) + Math.abs(K.vy[k]) > .6) busy++;
    }
    if (ripple && (ripple.t += dt) > 1.6) ripple = null;
    if (ink >= 1 && solid()) return busy;
    for (let i = 0; i < N; i++) {
      if (wait[i] > 0) { wait[i] -= dt; x[i] += vx[i] * dt; y[i] += vy[i] * dt; vx[i] *= .96; vy[i] *= .96; busy++; continue; }
      const k = stiff[i], c = 1.72 * Math.sqrt(k); vx[i] += ((tx[i] - x[i]) * k - vx[i] * c) * dt; vy[i] += ((ty[i] - y[i]) * k - vy[i] * c) * dt; x[i] += vx[i] * dt; y[i] += vy[i] * dt;
      const m = 1 - Math.exp(-7 * dt); r[i] += (tr[i] - r[i]) * m; for (let j = i * 3; j < i * 3 + 3; j++) col[j] += (tcol[j] - col[j]) * m;
      if (Math.abs(vx[i]) + Math.abs(vy[i]) > 1.2 || Math.abs(tr[i] - r[i]) > .04 || Math.abs(tcol[i * 3 + 2] - col[i * 3 + 2]) > 1.5) busy++;
    }
    if (ink >= 1) { x.set(tx); y.set(ty); vx.fill(0); vy.fill(0); }
    return busy;
  }
  const bar = (px, py, w, h, R) => { g.beginPath(); if (g.roundRect) g.roundRect(px, py, w, h, R); else g.rect(px, py, w, h); g.fill(); };
  const landPath = new Path2D(); for (const q of D.land) { landPath.moveTo(q[0], q[1]); for (let i = 2; i < q.length; i += 2) landPath.lineTo(q[i], q[i + 1]); landPath.closePath(); }
  const disc = (px, py, R) => { g.beginPath(); g.arc(px, py, R, 0, TAU); g.fill(); };
  function shapes(b) {
    const rise = calm ? 1 : Math.min(1, age / .6);
    if (scene === 'map' || scene === 'one' && open) { const s = scene === 'map' ? b.w : b.w * .96; g.save(); g.globalAlpha = rise; g.fillStyle = TONE[scene].land; if (scene === 'one') g.translate(b.w * .02, b.h * .5 - D.asp / 2 * s); g.scale(s / 1000, s / 1000); g.fill(landPath); g.restore(); }
    if (scene === 'clock') {
      g.save(); g.translate(b.w / 2, b.w / 2);
      for (let h = 0; h < 24; h++) {
        g.save(); g.rotate((h + .5) / 24 * TAU); g.globalAlpha = rise; g.fillStyle = h === hour ? TONE.clock.track2 : TONE.clock.track; bar(-C.w / 2, -C.r0 - C.full, C.w, C.full, C.w / 2);
        const L = C.len[h]; if (L > .5) { g.globalAlpha = Math.max(ink, .0); g.fillStyle = h === hour ? (harm ? TONE.clock.now2 : TONE.clock.now) : C.hue(h); bar(-C.w / 2, -C.r0 - L, C.w, L, Math.min(C.w, L) / 2); } g.restore();
      } g.restore();
    }
    if (scene === 'court') {
      const s = K.s, w = K.tall ? 20 * s : 44 * s, h = K.tall ? 44 * s : 20 * s, L = (a, c, d, e) => { K.tall ? (g.moveTo(c * s, a * s), g.lineTo(e * s, d * s)) : (g.moveTo(a * s, c * s), g.lineTo(d * s, e * s)); };
      g.globalAlpha = rise; g.fillStyle = TONE.court.floor; bar(-10, -10, w + 20, h + 20, 14); g.strokeStyle = TONE.court.line; g.lineWidth = 1.5; g.strokeRect(0, 0, w, h); g.beginPath(); L(15, 0, 15, 20); L(29, 0, 29, 20); L(0, 10, 15, 10); L(29, 10, 44, 10); g.stroke(); g.strokeStyle = TONE.court.net; g.lineWidth = 2; g.beginPath(); L(22, -.5, 22, 20.5); g.stroke();
      g.globalAlpha = ink; for (let k = 0; k < 24; k++) { const bad = k === K.bad; g.globalAlpha = ink * (bad ? 1 : 1 - (K.under[k] ? 1 : .62) * K.dim); g.fillStyle = bad && found ? TONE.court.hot : TONE.court.ball; disc(K.x[k], K.y[k], K.r * (bad ? 5000 / 4384 : 1)); }
      if (found) { g.globalAlpha = ink * .8; g.strokeStyle = TONE.court.hot; g.lineWidth = 1.5; g.beginPath(); g.arc(K.x[K.bad], K.y[K.bad], K.r * 1.6, 0, TAU); g.stroke(); }
      g.globalAlpha = 1;
    }
    if (scene === 'years') { g.globalAlpha = ink; for (const j of Y.bars) { g.fillStyle = j.c; bar(j.x, j.y, j.w, j.h, 6); } g.globalAlpha = 1; }
    if (scene === 'one' && ink > 0) { g.globalAlpha = ink; g.fillStyle = TONE.one.hot; disc(b.w / 2, b.h / 2, ONE); if (!calm && !open) { const p = (performance.now() / 2600) % 1; g.globalAlpha = ink * (1 - p) * .7; g.strokeStyle = TONE.one.hot; g.lineWidth = 1.5; g.beginPath(); g.arc(b.w / 2, b.h / 2, ONE * (1 + p * 3), 0, TAU); g.stroke(); } g.globalAlpha = 1; }
  }
  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    const ox = box.x - scrollX, oy = box.y - scrollY; g.setTransform(dpr, 0, 0, dpr, ox * dpr, oy * dpr); shapes(box);
    if (ink >= 1 && solid()) return;
    const groups = new Map();
    for (let i = 0; i < N; i++) {
      const R = r[i]; if (y[i] + oy < -R || y[i] + oy > H + R || x[i] + ox < -R || x[i] + ox > W + R || R < .15) continue;
      const k = (col[i * 3] >> 3) << 10 | (col[i * 3 + 1] >> 3) << 5 | col[i * 3 + 2] >> 3; let a = groups.get(k); if (!a) groups.set(k, a = []); a.push(i);
    }
    g.globalAlpha = (1 - ink) * (scene === 'map' && sized ? .8 : .9);
    for (const a of groups.values()) { const c = a[0] * 3; g.fillStyle = `rgb(${col[c] | 0},${col[c + 1] | 0},${col[c + 2] | 0})`; for (let s = 0; s < a.length; s += 300) { g.beginPath(); for (let j = s; j < Math.min(a.length, s + 300); j++) { const i = a[j]; g.moveTo(x[i] + r[i], y[i]); g.arc(x[i], y[i], r[i], 0, TAU); } g.fill(); } }
    g.globalAlpha = 1;
  }
  function frame(now) {
    const dt = Math.min(.034, (now - last) / 1000 || .016); last = now; follow(); const busy = calm ? 0 : step(dt); draw();
    if (busy > 0 || ripple || !calm && (age < 1.2 || scene === 'one' && !open)) moving = 6; else moving--;
    if (moving > 0) requestAnimationFrame(frame); else running = false;
  }
  function wake() { moving = 6; if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  function size() { dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; if (stage) { box = measure(stage); aim(0); } }

  // ---------------------------------------------------------------- wages: one vote per county, or one per worker
  const money = v => '$' + Math.round(v).toLocaleString('en-US'), press = (on, off) => { $(on).setAttribute('aria-pressed', true); $(off).setAttribute('aria-pressed', false); };
  function count(byWorker) {
    if (sized === byWorker) return; sized = byWorker; $('#wage').classList.toggle('sized', sized); sized ? press('#by-worker', '#by-county') : press('#by-county', '#by-worker');
    $('#rank').textContent = sized ? '1st' : '7th'; $('#who').textContent = sized ? 'for the typical worker' : 'in the typical county';
    $('#wage-text').textContent = sized ? 'Give each worker one vote, and tech pays best. Seven counties, in red, hold half of the tech payroll reported by county.' : 'Give each county one vote, and tech is only the seventh-best payer.';
    const a = sized ? 1238 : 3394, b = sized ? 3394 : 1238, t0 = performance.now(), el = $('#pay');
    if (calm) el.textContent = money(b); else (function tick(t) { const u = Math.min(1, Math.max(0, (t - t0) / 900)), e = 1 - (1 - u) ** 3; el.textContent = money(a + (b - a) * e); if (u < 1) requestAnimationFrame(tick); })(t0);
    if (scene === 'map') aim(.25);
  }
  $('#by-county').onclick = () => { touched.wage = 1; count(false); }; $('#by-worker').onclick = () => { touched.wage = 1; count(true); };

  // ---------------------------------------------------------------- crashes: how many, or how severe
  const label = h => (h % 12 || 12) + (h < 12 ? '\u00a0a.m.' : '\u00a0p.m.');
  function readout() { $('#hour b').textContent = harm ? D.share[hour].toFixed(1) + '%' : D.crashes[hour].toLocaleString('en-US'); $('#hour span').textContent = (harm ? 'severe at ' : 'crashes at ') + label(hour); }
  function setHour(h) { if (h === hour) return; hour = h; readout(); wake(); }
  function severity(on) {
    if (harm === on) return; harm = on; hour = on ? 2 : 17; readout(); on ? press('#by-harm', '#by-count') : press('#by-count', '#by-harm');
    $('#crash-text').textContent = on ? `Count how many killed or seriously injured someone, and the clock turns over. The hours in pink are above the average of ${D.mean.toFixed(1)}%.` : 'Count every crash in Southeast Michigan, and the afternoon rush stands out.';
    if (scene === 'clock') { clock(box); aim(0); }
  }
  $('#by-count').onclick = () => { touched.clock = 1; severity(false); }; $('#by-harm').onclick = () => { touched.clock = 1; severity(true); };
  const point = e => { const b = measure($('#crash .stage')), dx = e.pageX - b.x - b.w / 2, dy = e.pageY - b.y - b.h / 2; if (Math.hypot(dx, dy) < b.w * .1) return; touched.clock = 1; setHour(Math.floor(((Math.atan2(dx, -dy) / TAU + 1) % 1) * 24)); };
  $('#crash .stage').addEventListener('pointermove', point); $('#crash .stage').addEventListener('pointerdown', point);

  // ---------------------------------------------------------------- doubles: find the wrong record
  const ASK = 'Look for the ball that is a little too big.';
  function reveal(mine) {
    if (found || scene !== 'court') return; found = true; const s = Math.max(1, Math.round((performance.now() - began) / 1000)); $('#doubles').classList.add('found');
    $('#hunt').textContent = (mine ? `Found in ${s} second${s > 1 ? 's' : ''}. ` : 'There it is. ') + 'It is 14% too big.';
    $('#show').textContent = 'Hide it again'; ripple = calm ? null : { x: K.x[K.bad], y: K.y[K.bad], t: 0 }; if (calm) K.dim = 1; wake();
  }
  $('#show').onclick = () => { if (!found) return reveal(false); found = false; if (calm) K.dim = 0; began = performance.now(); $('#doubles').classList.remove('found'); $('#hunt').textContent = ASK; $('#show').textContent = 'Show me'; wake(); };
  $('#doubles .stage').addEventListener('click', e => { const b = measure(e.currentTarget), px = e.pageX - b.x, py = e.pageY - b.y; if (Math.hypot(px - K.x[K.bad], py - K.y[K.bad]) < K.r * 1.5) reveal(true); else if (!found) { if (!calm) ripple = { x: px, y: py, t: 0 }; wake(); $('#hunt').textContent = 'Not that one. One ball is a little too big.'; } });

  // ---------------------------------------------------------------- the average, and what it leaves out
  const one = $('#one'), unfold = v => { if (scene === 'one' && open !== v) { open = v; age = 0; ink = calm ? 1 : 0; aim(v ? .25 : .15); one.setAttribute('aria-pressed', v); } };
  one.addEventListener('pointermove', e => e.pointerType === 'mouse' && unfold(true)); one.addEventListener('pointerleave', e => e.pointerType === 'mouse' && unfold(false)); one.addEventListener('click', e => { if (e.detail === 0 || matchMedia('(hover: none)').matches) unfold(!open); });

  // ---------------------------------------------------------------- pointer
  const tip = $('#tip');
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || scene !== 'map') return; const px = e.pageX - box.x, py = e.pageY - box.y; let b = -1, d = 1e9;
    if (px > -9 && py > -9 && px < box.w + 9 && py < box.h + 9) for (let i = 0; i < N; i++) { const q = Math.hypot(x[i] - px, y[i] - py) - r[i]; if (q < d) { d = q; b = i; } }
    if (d > 7) b = -1;
    if (b !== hot) { hot = b; tip.style.opacity = b < 0 ? 0 : 1; if (b >= 0) { tip.textContent = ''; const t = document.createElement('b'); t.textContent = D.name[b]; tip.append(t, D.emp[b] === null ? 'No tech figure published' : `${money(D.pay[b])} a week, ${D.emp[b].toLocaleString('en-US')} tech workers`); } }
    tip.style.transform = `translate(${Math.min(e.clientX + 16, W - 262)}px, ${Math.min(e.clientY + 18, H - 90)}px)`;
  }, { passive: true });

  size(); look(); addEventListener('scroll', look, { passive: true }); addEventListener('resize', () => { size(); look(); }); document.fonts && document.fonts.ready.then(() => { size(); look(); });
  window.__dots = { state: () => ({ scene, moving, running, ink }), unfold, count, reveal, severity };
})();
