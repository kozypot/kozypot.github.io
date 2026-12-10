/* kozypot portfolio. Own ASCII ripple (no libraries): a water height-field rendered as characters.
   Touch or mouse drags make waves; when idle, a drop falls now and then. */
(() => {
  const d = document, html = d.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;

  /* ---------- Telegram: put the username here when it's known ---------- */
  const TG = 'dessparate';                       // e.g. 'kozypot' → https://t.me/kozypot
  d.querySelectorAll('[data-tg]').forEach(a => { if (TG) { a.href = 'https://t.me/' + TG; a.target = '_blank'; a.rel = 'noopener'; } });
  const tn = d.querySelector('[data-tgname]'); if (tn) tn.textContent = TG ? '@' + TG : '';
  d.querySelectorAll('[data-hint]').forEach(h => h.textContent = fine ? 'веди мышкой — пойдёт рябь' : 'проведи пальцем — пойдёт рябь');

  /* header turns solid after the hero */
  const top = d.querySelector('.top');
  const solid = () => top.classList.toggle('solid', scrollY > innerHeight * .6);
  addEventListener('scroll', solid, { passive: true }); solid();

  /* ---------- ASCII ripple ---------- */
  const cv = d.getElementById('ascii'), ctx = cv.getContext('2d');
  const RAMP = ' .,:-=+*#%@';
  const L = RAMP.length;
  let cols, rows, cw, ch, fs, A, B, mask, atlas, dpr, running = true, lastDrop = 0, lastTouch = -1e9;
  const COLORS = ['rgba(237,237,232,.22)', 'rgba(237,237,232,.55)', '#EDEDE8', '#FF5B1F'];

  function buildAtlas() {
    atlas = d.createElement('canvas'); atlas.width = Math.ceil(cw * dpr) * L; atlas.height = Math.ceil(ch * dpr) * COLORS.length;
    const a = atlas.getContext('2d'); a.scale(dpr, dpr); a.font = `500 ${fs}px "JetBrains Mono", monospace`; a.textBaseline = 'middle';
    COLORS.forEach((c, k) => { a.fillStyle = c; for (let i = 1; i < L; i++) a.fillText(RAMP[i], i * Math.ceil(cw * dpr) / dpr, (k + .5) * Math.ceil(ch * dpr) / dpr); });
  }
  function buildMask() {
    // the word lives in the water: draw it small, read its coverage per cell
    const m = d.createElement('canvas'); m.width = cols; m.height = rows; const g = m.getContext('2d');
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = rows * (innerWidth < 700 ? .9 : .42); g.font = `800 ${size}px Unbounded, sans-serif`;
    while (g.measureText('kozypot').width > cols * .86 && size > 4) { size -= 1; g.font = `800 ${size}px Unbounded, sans-serif`; }
    g.fillText('kozypot', cols / 2, rows * (innerWidth < 700 ? .27 : .24));
    const px = g.getImageData(0, 0, cols, rows).data; mask = new Float32Array(cols * rows);
    for (let i = 0; i < cols * rows; i++) mask[i] = px[i * 4 + 3] / 255;
  }
  function resize() {
    const r = cv.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 2);
    fs = innerWidth < 700 ? 11 : 13; cw = fs * .62; ch = fs * 1.18;
    cols = Math.ceil(r.width / cw); rows = Math.ceil(r.height / ch);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    A = new Float32Array(cols * rows); B = new Float32Array(cols * rows);
    buildAtlas(); buildMask();
  }
  function drop(cx, cy, s, rad = 2) {
    cx = Math.round(cx); cy = Math.round(cy);
    for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) {
      const X = cx + x, Y = cy + y; if (X < 1 || Y < 1 || X >= cols - 1 || Y >= rows - 1) continue;
      const f = 1 - Math.hypot(x, y) / (rad + 1); if (f > 0) A[Y * cols + X] += s * f;
    }
  }
  function step() {
    for (let y = 1; y < rows - 1; y++) { const o = y * cols; for (let x = 1; x < cols - 1; x++) { const i = o + x;
      B[i] = ((A[i - 1] + A[i + 1] + A[i - cols] + A[i + cols]) * .5 - B[i]) * .975; } }
    const t = A; A = B; B = t;
  }
  function draw(time) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    const sw = Math.ceil(cw * dpr), sh = Math.ceil(ch * dpr), T = time * .0006;
    for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) {
      const i = y * cols + x, h = A[i];
      // refraction: the slope of the water shifts where we read the word
      const dx = (A[i + 1] - A[i - 1]) * .02, dy = (A[i + cols] - A[i - cols]) * .02;
      const mx = Math.min(cols - 1, Math.max(0, Math.round(x + dx))), my = Math.min(rows - 1, Math.max(0, Math.round(y + dy)));
      const word = mask[my * cols + mx];
      const swell = .5 + .5 * Math.sin(x * .16 + T * 2.2 + Math.sin(y * .11 + T)) * Math.cos(y * .07 - T * 1.4);
      let v = swell * .2 + word * .78 + Math.abs(h) * .012;
      if (v < .08) continue;
      const k = Math.min(L - 1, Math.max(1, Math.round(v * (L - 1))));
      const c = h > 18 ? 3 : word > .5 ? 2 : v > .38 ? 1 : 0;
      ctx.drawImage(atlas, k * sw, c * sh, sw, sh, Math.round(x * cw * dpr), Math.round(y * ch * dpr), sw, sh);
    }
  }
  let prev = 0;
  function loop(time) {
    if (running) {
      if (time - lastDrop > (time - lastTouch < 3000 ? 2600 : 1100)) { lastDrop = time; drop(2 + Math.random() * (cols - 4), 2 + Math.random() * (rows - 4), 260 + Math.random() * 200, 2); }
      step(); if (time - prev > 15) { draw(time); prev = time; }
    }
    requestAnimationFrame(loop);
  }
  const toCell = (cx, cy) => { const r = cv.getBoundingClientRect(); return [(cx - r.left) / cw, (cy - r.top) / ch]; };
  let lx = null, ly = null;
  function stir(cx, cy) {
    const [x, y] = toCell(cx, cy); lastTouch = performance.now();
    if (lx !== null) { const n = Math.max(1, Math.ceil(Math.hypot(x - lx, y - ly) / 2)); for (let k = 1; k <= n; k++) drop(lx + (x - lx) * k / n, ly + (y - ly) * k / n, 140, 1); }
    else drop(x, y, 380, 2);
    lx = x; ly = y;
  }
  cv.addEventListener('pointermove', e => stir(e.clientX, e.clientY), { passive: true });
  cv.addEventListener('pointerdown', e => { lx = ly = null; stir(e.clientX, e.clientY); }, { passive: true });
  cv.addEventListener('pointerleave', () => { lx = ly = null; });
  cv.addEventListener('touchmove', e => { const t = e.touches[0]; if (t) stir(t.clientX, t.clientY); }, { passive: true });
  cv.addEventListener('touchend', () => { lx = ly = null; }, { passive: true });

  const start = () => { resize(); if (reduce) { for (let k = 0; k < 6; k++) drop(Math.random() * cols, Math.random() * rows, 300); for (let k = 0; k < 30; k++) step(); draw(0); return; } requestAnimationFrame(loop); };
  (d.fonts ? Promise.all([d.fonts.load('500 13px "JetBrains Mono"'), d.fonts.load('800 40px Unbounded')]).catch(() => {}) : Promise.resolve()).then(start);
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (!reduce) resize(); else start(); }, 150); });
  new IntersectionObserver(([e]) => { running = e.isIntersecting; }).observe(cv);

  /* ---------- work videos: load and play near the screen ---------- */
  const vio = new IntersectionObserver(es => es.forEach(e => { const v = e.target;
    if (e.isIntersecting) { if (!v.src) v.src = v.dataset.src; if (!reduce) v.play().catch(() => {}); } else if (v.src) v.pause(); }), { rootMargin: '150px 0px' });
  d.querySelectorAll('video[data-src]').forEach(v => vio.observe(v));

  /* ---------- reveals and heading scramble ---------- */
  if (!reduce) {
    const items = d.querySelectorAll('.work .info, .work .phone, .rows li, .steps li, .head .sub, #contact .wrap > *');
    items.forEach(el => el.classList.add('rv'));
    const rio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
    items.forEach(el => rio.observe(el));
    const GLYPHS = 'абвгдежзиклмнопрстуфхцчшщэюя#%@*+=';
    const sio = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; sio.unobserve(e.target);
      const el = e.target, final = el.textContent, t0 = performance.now(), dur = 900;
      (function tick(now) { const p = Math.min(1, (now - t0) / dur), n = Math.floor(final.length * p);
        el.textContent = final.slice(0, n) + [...final.slice(n)].map(c => c === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0]).join('');
        if (p < 1) requestAnimationFrame(tick); else el.textContent = final; })(t0); }), { rootMargin: '0px 0px -15% 0px' });
    d.querySelectorAll('.scramble').forEach(h => { h.setAttribute('aria-label', h.textContent); sio.observe(h); });

    /* desktop bonus: phones tilt toward the mouse */
    if (fine) d.querySelectorAll('.work').forEach(w => { const p = w.querySelector('.phone');
      w.addEventListener('pointermove', e => { const r = p.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        p.style.transform = `perspective(900px) rotateY(${(x * 14).toFixed(1)}deg) rotateX(${(-y * 10).toFixed(1)}deg)`; });
      w.addEventListener('pointerleave', () => { p.style.transform = ''; }); });
  }
})();
