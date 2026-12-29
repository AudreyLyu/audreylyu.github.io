// The same 3,143 dots draw every scene. Positions live in page coordinates, so the dots scroll with the page
// and fly to their next places when a new section takes over.
(() => {
  const D = window.DOTS, N = D.n, $ = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cv = $('#dots'), g = cv.getContext('2d');
  const F = () => new Float32Array(N), x = F(), y = F(), vx = F(), vy = F(), r = F(), tx = F(), ty = F(), tr = F(), wait = F(), stiff = F();
  const col = new Float32Array(N * 3), tcol = new Float32Array(N * 3), key = new Int32Array(N);
  const rnd = (seed => () => (seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 0x9e3779b9 | 0, (seed >>> 0) / 4294967296))(7);
  const jitter = Float32Array.from({ length: N }, rnd);
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const WHITE = rgb('#ffffff'), BLUE = rgb('#1d35f0'), PALE = rgb('#ef9fc2'), RED = rgb('#ff3b1f'), INK = rgb('#12123a'), DIM = rgb('#7f7aa8'), LIT = rgb('#ffffff'), DARK = rgb('#1c2010');
  const paint = (i, c) => { tcol[i * 3] = c[0]; tcol[i * 3 + 1] = c[1]; tcol[i * 3 + 2] = c[2]; };
  for (let i = 0; i < N; i++) stiff[i] = 34 + 46 * rnd();

  let W = 0, H = 0, dpr = 1, scene = null, stage = null, box = { x: 0, y: 0, w: 1, h: 1 }, running = false, last = 0, moving = 0;
  let sized = false, hour = 2, found = false, open = false, wave = null, hot = -1;
  const mouse = { x: -1e4, y: -1e4, on: false, stir: 0 };                 // stir: how fast the pointer moves; at rest the picture heals

  // ---------------------------------------------------------------- where every dot belongs in a scene
  const maxEmp = Math.max(...D.emp.map(e => e || 0)), seven = new Set(D.seven);
  const place = {
    portrait(i, b) { tx[i] = D.px[i] * b.w; ty[i] = D.py[i] * b.h; tr[i] = D.pr[i] * b.w; paint(i, WHITE); },
    map(i, b) {
      const known = D.emp[i] !== null;
      tx[i] = D.mx[i] * b.w; ty[i] = D.my[i] * b.w;
      if (sized) { tr[i] = known ? Math.max(.5, Math.sqrt(D.emp[i] / maxEmp) * b.w * .043) : .6; paint(i, seven.has(i) ? RED : known ? BLUE : PALE); }
      else { tr[i] = b.w * .0036; paint(i, known ? BLUE : PALE); }
    },
    rose(i, b) { tx[i] = D.cx[i] * b.w; ty[i] = D.cy[i] * b.w; tr[i] = D.rs * b.w * (D.ck[i] ? .5 : .37); paint(i, D.ck[i] ? RED : D.ch[i] === hour ? LIT : DIM); },
    court(i, b) {
      const tall = b.h > b.w, L = tall ? b.h : b.w;
      tx[i] = (tall ? D.ty[i] : D.tx[i]) * L; ty[i] = (tall ? D.tx[i] : D.ty[i]) * L;
      tr[i] = D.cs * L * (i === D.bad ? (found ? .95 : .5) : .335); paint(i, i === D.bad && found ? RED : DARK);
    },
    years(i) { tx[i] = Y.x[i]; ty[i] = Y.y[i]; tr[i] = Y.r; paint(i, Y.last[i] ? BLUE : INK); },
    one(i, b) {
      if (open) return place.portrait(i, b);
      tx[i] = b.w / 2; ty[i] = b.h / 2; tr[i] = Math.max(11, b.w * .026); paint(i, WHITE);
    },
  };

  // ---------------------------------------------------------------- the career as bars, 20 dots a month
  const JOBS = [[2015.5, 2017.5, 'Corporate banking relationship manager', '2015 to 2017'], [2017.5, 2023.25, 'Risk policy and governance manager', '2017 to 2023'], [2021.42, 2021.92, 'Head office secondment, data and system manager', '2021'], [2023.25, 2026.6, 'Corporate credit risk and control specialist', '2023 to 2026'], [2026.67, 2027.95, 'M.S. in data science, Wayne State', '2026 to 2027']];
  const Y = { x: F(), y: F(), last: new Uint8Array(N), r: 2 };
  const order = [...D.mx.keys()].sort((a, b) => D.mx[a] - D.mx[b]);
  function years(b) {
    const t0 = 2015.5, t1 = 2027.95, X = t => (t - t0) / (t1 - t0) * b.w, rowH = b.h / JOBS.length, T = rowH * (b.w < 600 ? .34 : .42);
    const len = JOBS.reduce((s, j) => s + X(j[1]) - X(j[0]), 0); let s = Math.sqrt(len * T / N) * .94, pts;
    for (;; s *= 1.002) {
      pts = [];
      JOBS.forEach((j, k) => { const w = X(j[1]) - X(j[0]), nx = Math.max(1, Math.round(w / s)), ny = Math.max(1, Math.round(T / s)); for (let a = 0; a < nx; a++) for (let c = 0; c < ny; c++) pts.push([X(j[0]) + (a + .5) * w / nx, rowH * (k + 1) - T + (c + .5) * T / ny, k]); });
      if (pts.length <= N) break;
    }
    for (let k = 0, m = pts.length; pts.length < N; k++) pts.push(pts[(k * 37) % m]);
    pts.sort((a, c) => a[0] - c[0]); order.forEach((i, k) => { Y.x[i] = pts[k][0]; Y.y[i] = pts[k][1]; Y.last[i] = pts[k][2] === 4; }); Y.r = s * .36;
    const el = $('#years'); el.textContent = '';
    JOBS.forEach((j, k) => {
      const e = document.createElement('span'), t = document.createElement('b'); t.textContent = j[2]; e.append(t, j[3]);
      e.style.top = rowH * (k + 1) - T - 8 + 'px'; e.style.transform = 'translateY(-100%)'; el.append(e);
      const w = e.offsetWidth, right = X(j[0]) + w > b.w; e.style.left = Math.max(0, right ? Math.min(X(j[1]), b.w) - w : X(j[0])) + 'px'; if (right) e.style.textAlign = 'right';
    });
  }

  // ---------------------------------------------------------------- city names beside the seven big counties
  const CITY = [[0, 'Bay Area', 'r'], [1, 'Seattle', 'r'], [3, 'Los Angeles', 'r'], [2, 'New York', 'b'], [6, 'Atlanta', 'r']];
  function cities(b) {
    all('#wage .stage i').forEach((e, k) => { const [n, t, side] = CITY[k], i = D.seven[n], R = Math.sqrt(D.emp[i] / maxEmp) * b.w * .043; e.textContent = t; e.style.left = (side === 'r' ? D.mx[i] * b.w + R + 7 : Math.min(D.mx[i] * b.w - R * .1, b.w + 14 - e.offsetWidth)) + 'px'; e.style.top = D.my[i] * b.w + (side === 'r' ? 0 : R + 13) + 'px'; });
  }

  // ---------------------------------------------------------------- scenes
  const measure = el => { const q = el.getBoundingClientRect(); return { x: q.left + scrollX, y: q.top + scrollY, w: q.width, h: q.height }; };
  function aim(stagger) {
    if (scene === 'years') years(box);
    if (scene === 'map') cities(box);
    for (let i = 0; i < N; i++) { place[scene](i, box); if (stagger) wait[i] = calm ? 0 : jitter[i] * stagger; }
    if (calm) { x.set(tx); y.set(ty); r.set(tr); col.set(tcol); }
    wake();
  }
  function enter(sec) {
    const name = sec.dataset.scene, el = sec.querySelector('[data-stage]'), b = measure(el);
    if (name === scene) return;
    if (scene) { const dx = box.x - b.x, dy = box.y - b.y; for (let i = 0; i < N; i++) { x[i] += dx; y[i] += dy; } }
    else for (let i = 0; i < N; i++) { x[i] = jitter[i] * innerWidth - b.x; y[i] = rnd() * innerHeight - b.y; r[i] = 1.4; col.set(WHITE, i * 3); }
    scene = name; stage = el; box = b; open = false; wave = null; hot = -1; tip.style.opacity = 0;
    if (!calm) for (let i = 0; i < N; i++) { const a = jitter[i] * 6.283; vx[i] += Math.cos(a) * 170; vy[i] += Math.sin(a) * 170; }
    aim(.34); rail.forEach((a, k) => a.classList.toggle('on', secs[k] === sec)); $('.rail').style.color = getComputedStyle(sec).color;
    if (name === 'map' && !sized && !touched.wage) timers.wage = setTimeout(() => touched.wage || count(true), 2600);
    if (name === 'rose') sweep(); else clearInterval(timers.rose);
    if (name === 'court' && !began) began = performance.now();
  }
  const secs = all('section'), rail = all('.rail a'), touched = {}, timers = {}; let began = 0;
  function look() {
    const mid = scrollY + innerHeight * .5; let best = secs[0], d = 1e9;
    for (const s of secs) { const q = s.getBoundingClientRect(), t = q.top + scrollY, e = Math.max(t - mid, mid - (t + q.height), 0); if (e < d) { d = e; best = s; } }
    enter(best); follow(); wake();
  }
  function follow() { const b = measure(stage); if (Math.abs(b.w - box.w) > 1 || Math.abs(b.h - box.h) > 1) { box = b; aim(0); } else box = b; }

  // ---------------------------------------------------------------- motion
  function step(dt) {
    let busy = 0; const mx = mouse.x + scrollX - box.x, my = mouse.y + scrollY - box.y;
    mouse.stir *= Math.exp(-7 * dt); const push = mouse.on && !calm && mouse.stir > .02 && (scene === 'portrait' || scene === 'years'), R = Math.max(54, box.w * .115), R2 = R * R;
    if (wave) wave.t += dt;
    for (let i = 0; i < N; i++) {
      if (wait[i] > 0) { wait[i] -= dt; x[i] += vx[i] * dt; y[i] += vy[i] * dt; vx[i] *= .96; vy[i] *= .96; busy++; continue; }
      const k = stiff[i], c = 1.72 * Math.sqrt(k); let ax = (tx[i] - x[i]) * k - vx[i] * c, ay = (ty[i] - y[i]) * k - vy[i] * c;
      if (push) { const dx = x[i] - mx, dy = y[i] - my, q = dx * dx + dy * dy; if (q < R2) { const l = Math.sqrt(q) || 1, f = (1 - l / R) * 3600 * mouse.stir; ax += dx / l * f; ay += dy / l * f; } }
      if (wave) { const dx = x[i] - wave.x, dy = y[i] - wave.y, l = Math.hypot(dx, dy) || 1, e = l - wave.t * 760; if (e < 0 && e > -46) { ax += dx / l * 5200; ay += dy / l * 5200; } }
      vx[i] += ax * dt; vy[i] += ay * dt; x[i] += vx[i] * dt; y[i] += vy[i] * dt;
      const m = 1 - Math.exp(-7 * dt); r[i] += (tr[i] - r[i]) * m;
      for (let j = i * 3; j < i * 3 + 3; j++) col[j] += (tcol[j] - col[j]) * m;
      if (Math.abs(vx[i]) + Math.abs(vy[i]) > 1.2 || Math.abs(tr[i] - r[i]) > .04 || Math.abs(tcol[i * 3 + 1] - col[i * 3 + 1]) > 1.5 || Math.abs(tcol[i * 3] - col[i * 3]) > 1.5) busy++;
    }
    if (wave && wave.t > 2.2) wave = null;
    return busy;
  }
  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    const ox = box.x - scrollX, oy = box.y - scrollY, groups = new Map(); g.setTransform(dpr, 0, 0, dpr, ox * dpr, oy * dpr);
    for (let i = 0; i < N; i++) {
      const R = r[i]; if (y[i] + oy < -R || y[i] + oy > H + R || x[i] + ox < -R || x[i] + ox > W + R || R < .15) continue;
      const k = (col[i * 3] >> 3) << 10 | (col[i * 3 + 1] >> 3) << 5 | col[i * 3 + 2] >> 3; let a = groups.get(k); if (!a) groups.set(k, a = []); a.push(i);
    }
    if (scene === 'rose') { const c = box.w / 2; g.strokeStyle = 'rgba(243,241,255,.26)'; g.lineWidth = 1; g.beginPath(); g.arc(c, c, c, 0, 6.2832); for (let h = 0; h < 24; h++) { const a = h / 24 * 6.2832, q = c - (h % 6 ? 7 : 0); g.moveTo(c + Math.sin(a) * q, c - Math.cos(a) * q); g.lineTo(c + Math.sin(a) * c, c - Math.cos(a) * c); } g.stroke(); }
    if (scene === 'one' && !open) { let all1 = true; for (let i = 0; i < N; i += 97) if (Math.abs(x[i] - tx[i]) > .4) { all1 = false; break; } if (all1) { groups.clear(); groups.set(0, [0]); } }
    for (const a of groups.values()) {
      const c = a[0] * 3; g.fillStyle = `rgb(${col[c] | 0},${col[c + 1] | 0},${col[c + 2] | 0})`;
      if (scene === 'map' && sized) g.globalAlpha = .86;
      for (let s = 0; s < a.length; s += 300) { g.beginPath(); for (let j = s; j < Math.min(a.length, s + 300); j++) { const i = a[j]; g.moveTo(x[i] + r[i], y[i]); g.arc(x[i], y[i], r[i], 0, 6.2832); } g.fill(); }
      g.globalAlpha = 1;
    }
    if (scene === 'one' && !open && !calm) { const p = (performance.now() / 2400) % 1, R = Math.max(11, box.w * .026); g.strokeStyle = `rgba(255,255,255,${(1 - p) * .8})`; g.lineWidth = 2; g.beginPath(); g.arc(box.w / 2, box.h / 2, R * (1 + p * 3.2), 0, 6.2832); g.stroke(); }
    if (scene === 'court' && found) { const p = calm ? .5 : (performance.now() / 1500) % 1; g.strokeStyle = `rgba(255,59,31,${1 - p})`; g.lineWidth = 3; g.beginPath(); g.arc(x[D.bad], y[D.bad], r[D.bad] * (1.4 + p * 3.4), 0, 6.2832); g.stroke(); }
  }
  function frame(now) {
    const dt = Math.min(.034, (now - last) / 1000 || .016); last = now; follow();
    const busy = calm ? 0 : step(dt); draw();
    if (busy > 0 || wave || (!calm && (scene === 'court' && found || scene === 'one' && !open))) moving = 6; else moving--;
    if (moving > 0) requestAnimationFrame(frame); else running = false;
  }
  function wake() { moving = 6; if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  function size() { dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; if (stage) { box = measure(stage); aim(0); } }

  // ---------------------------------------------------------------- wages: one vote per county, or one per worker
  const money = v => '$' + Math.round(v).toLocaleString('en-US');
  function count(byWorker) {
    if (sized === byWorker) return; sized = byWorker; $('#wage').classList.toggle('sized', sized);
    $('#by-county').setAttribute('aria-pressed', !sized); $('#by-worker').setAttribute('aria-pressed', sized);
    $('#rank').textContent = sized ? '1st' : '7th'; $('#who').textContent = sized ? 'for the typical worker' : 'in the typical county';
    $('#wage-text').textContent = sized ? 'Give each worker one vote, and tech pays best. Seven counties, in red, hold half of the tech payroll reported by county.' : 'Give each county one vote, and tech is only the seventh-best payer.';
    const a = sized ? 1238 : 3394, b = sized ? 3394 : 1238, t0 = performance.now(), el = $('#pay');
    if (calm) el.textContent = money(b); else (function tick(t) { const u = Math.min(1, (t - t0) / 900), e = 1 - (1 - u) ** 3; el.textContent = money(a + (b - a) * e); if (u < 1) requestAnimationFrame(tick); })(t0);
    if (scene === 'map') aim(.25);
  }
  $('#by-county').onclick = () => { touched.wage = 1; count(false); }; $('#by-worker').onclick = () => { touched.wage = 1; count(true); };

  // ---------------------------------------------------------------- crashes: the clock
  const label = h => (h % 12 || 12) + (h < 12 ? '\u00a0a.m.' : '\u00a0p.m.');
  function setHour(h) { if (h === hour) return; hour = h; $('#hour b').textContent = D.share[h].toFixed(1) + '%'; $('#hour span').textContent = 'severe at ' + label(h); if (scene === 'rose') aim(0); }
  function sweep() { clearInterval(timers.rose); if (calm || touched.rose) return; timers.rose = setInterval(() => setHour((hour + 1) % 24), 850); }
  $('#crash .stage').addEventListener('pointermove', e => {
    const b = measure(e.currentTarget), dx = e.pageX - b.x - b.w / 2, dy = e.pageY - b.y - b.h / 2; if (Math.hypot(dx, dy) < b.w * .07) return;
    touched.rose = 1; clearInterval(timers.rose); setHour(Math.floor(((Math.atan2(dx, -dy) / 6.2832 + 1) % 1) * 24));
  });
  $('#crash .stage').addEventListener('pointerdown', e => e.currentTarget.dispatchEvent(new PointerEvent('pointermove', e)));

  // ---------------------------------------------------------------- doubles: find the wrong record
  function reveal(mine) {
    if (found || scene !== 'court') return; found = true; const s = Math.max(1, Math.round((performance.now() - began) / 1000));
    $('#hunt').textContent = (mine ? `You found it in ${s} second${s > 1 ? 's' : ''}. ` : 'There it is. ') + 'This opponent was recorded at 5,000 points instead of 4,384.';
    $('#show').textContent = 'Hide it again'; wave = calm ? null : { x: x[D.bad], y: y[D.bad], t: 0 }; aim(0);
  }
  $('#show').onclick = () => { if (!found) return reveal(false); found = false; began = performance.now(); $('#hunt').textContent = 'Look for the dot that is a little too big.'; $('#show').textContent = 'Show me'; aim(0); };
  $('#doubles .stage').addEventListener('click', e => { const b = measure(e.currentTarget), d = Math.hypot(e.pageX - b.x - x[D.bad], e.pageY - b.y - y[D.bad]); if (d < 24) reveal(true); else if (!found && !calm) { wave = { x: e.pageX - b.x, y: e.pageY - b.y, t: 0 }; wake(); $('#hunt').textContent = 'Not that one. Look for the dot that is a little too big.'; } });

  // ---------------------------------------------------------------- the average, and what it leaves out
  const one = $('#one'), unfold = v => { if (scene === 'one' && open !== v) { open = v; aim(v ? .3 : .22); one.setAttribute('aria-pressed', v); } };
  one.addEventListener('pointerenter', e => e.pointerType === 'mouse' && unfold(true)); one.addEventListener('pointerleave', e => e.pointerType === 'mouse' && unfold(false)); one.addEventListener('click', e => { if (e.detail === 0 || matchMedia('(hover: none)').matches) unfold(!open); });

  // ---------------------------------------------------------------- pointer
  const tip = $('#tip');
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return; if (mouse.on) mouse.stir = Math.min(1, mouse.stir + Math.hypot(e.clientX - mouse.x, e.clientY - mouse.y) / 90); mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true;
    if (scene === 'map') {
      const px = e.pageX - box.x, py = e.pageY - box.y; let b = -1, d = 1e9;
      if (px > -9 && py > -9 && px < box.w + 9 && py < box.h + 9) for (let i = 0; i < N; i++) { const q = Math.hypot(x[i] - px, y[i] - py) - r[i]; if (q < d) { d = q; b = i; } }
      if (d > 7) b = -1;
      if (b !== hot) { hot = b; tip.style.opacity = b < 0 ? 0 : 1; if (b >= 0) { tip.textContent = ''; const t = document.createElement('b'); t.textContent = D.name[b]; tip.append(t, D.emp[b] === null ? 'No tech figure published' : `${money(D.pay[b])} a week, ${D.emp[b].toLocaleString('en-US')} tech workers`); } }
      tip.style.transform = `translate(${Math.min(e.clientX + 16, W - 262)}px, ${Math.min(e.clientY + 18, H - 90)}px)`;
    } else if (scene === 'portrait' || scene === 'years') wake();
  }, { passive: true });
  document.addEventListener('pointerleave', () => { mouse.on = false; wake(); });

  size(); look(); addEventListener('scroll', look, { passive: true }); addEventListener('resize', () => { size(); look(); }); document.fonts && document.fonts.ready.then(() => { size(); look(); });
  window.__dots = { state: () => ({ scene, moving, running }), unfold, count, reveal };
})();
