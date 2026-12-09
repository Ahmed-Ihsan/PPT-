/* Live demo: a 784-128-10 network, trained on this machine, attacked with iterated FGSM in the browser. */
(function () {
  const $ = (id) => document.getElementById(id);
  const M = window.DIGIT_MODEL;
  const H = M.hidden;

  function dequant(b64, scale) {
    const bin = atob(b64), out = new Float32Array(bin.length);
    for (let i = 0; i < bin.length; i++) { let v = bin.charCodeAt(i); if (v > 127) v -= 256; out[i] = v * scale; }
    return out;
  }
  const W1 = dequant(M.w1, M.s1), W2 = dequant(M.w2, M.s2);   // W1: 784 x H, W2: H x 10 (row-major)
  const b1 = Float32Array.from(M.b1), b2 = Float32Array.from(M.b2);

  function forward(x) {
    const z1 = new Float32Array(H);
    for (let h = 0; h < H; h++) z1[h] = b1[h];
    for (let i = 0; i < 784; i++) {
      const xi = x[i];
      if (xi === 0) continue;
      const o = i * H;
      for (let h = 0; h < H; h++) z1[h] += xi * W1[o + h];
    }
    const a1 = new Float32Array(H);
    for (let h = 0; h < H; h++) a1[h] = z1[h] > 0 ? z1[h] : 0;
    const z2 = new Float32Array(10);
    for (let k = 0; k < 10; k++) { let s = b2[k]; for (let h = 0; h < H; h++) s += a1[h] * W2[h * 10 + k]; z2[k] = s; }
    let m = -Infinity; for (let k = 0; k < 10; k++) m = Math.max(m, z2[k]);
    const p = new Float32Array(10); let t = 0;
    for (let k = 0; k < 10; k++) { p[k] = Math.exp(z2[k] - m); t += p[k]; }
    for (let k = 0; k < 10; k++) p[k] /= t;
    return { z1, p };
  }

  // gradient of the cross-entropy loss for class c, with respect to the input
  function gradX(x, c) {
    const f = forward(x);
    const g2 = Float32Array.from(f.p); g2[c] -= 1;
    const g1 = new Float32Array(H);
    for (let h = 0; h < H; h++) {
      if (f.z1[h] <= 0) continue;
      let s = 0; for (let k = 0; k < 10; k++) s += W2[h * 10 + k] * g2[k];
      g1[h] = s;
    }
    const gx = new Float32Array(784);
    for (let i = 0; i < 784; i++) { let s = 0; const o = i * H; for (let h = 0; h < H; h++) s += W1[o + h] * g1[h]; gx[i] = s; }
    return gx;
  }
  const argmax = (p) => { let b = 0; for (let k = 1; k < p.length; k++) if (p[k] > p[b]) b = k; return b; };

  // ------------------------------------------------------------ UI
  const pad = $('drawPad'), pctx = pad.getContext('2d');
  const nctx = $('noisePane').getContext('2d'), actx = $('advPane').getContext('2d');
  const probs = $('probs');
  let x = null, xadv = null, eps = 0, target = null, running = null, sampleI = 0, drawing = false, last = null, dirty = false;

  const rows = [];
  for (let k = 0; k < 10; k++) {
    const r = document.createElement('div');
    r.className = 'pr';
    r.innerHTML = '<span>' + k + '</span><span class="t"><b style="width:0"></b></span><span class="p">0.0%</span>';
    r.title = 'Make the network read ' + k;
    r.tabIndex = 0;
    r.setAttribute('role', 'button');
    r.setAttribute('aria-label', 'Target digit ' + k);
    const pick = () => { target = target === k ? null : k; markTarget(); };
    r.addEventListener('click', pick);
    r.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); pick(); } });
    probs.appendChild(r);
    rows.push(r);
  }
  function markTarget() {
    rows.forEach((r, k) => r.classList.toggle('target', k === target));
    status(target === null ? (x ? 'Attack looks for any wrong digit. Click a row to choose one.' : '') : 'Attack will try to make the network read ' + target + '.');
  }
  const status = (s) => { $('demoStatus').textContent = s; };

  function clearPad() {
    pctx.fillStyle = '#000'; pctx.fillRect(0, 0, pad.width, pad.height);
  }
  function showBars(p, fooled) {
    const top = argmax(p);
    rows.forEach((r, k) => {
      r.querySelector('b').style.width = (p[k] * 100).toFixed(1) + '%';
      r.querySelector('.p').textContent = (p[k] * 100).toFixed(1) + '%';
      r.classList.toggle('top', k === top);
      r.classList.toggle('fooled', k === top && fooled);
    });
  }
  function paintGray(ctx, v) {
    const im = ctx.createImageData(28, 28);
    for (let i = 0; i < 784; i++) { const g = Math.round(v[i] * 255); im.data[i * 4] = g; im.data[i * 4 + 1] = g; im.data[i * 4 + 2] = g; im.data[i * 4 + 3] = 255; }
    ctx.putImageData(im, 0, 0);
  }
  function paintNoise() {
    const im = nctx.createImageData(28, 28), m = Math.max(eps, 1e-6);
    for (let i = 0; i < 784; i++) {
      const d = x && xadv ? (xadv[i] - x[i]) / m : 0;
      const a = Math.min(1, Math.abs(d));
      const c = d > 0 ? [255, 77, 109] : [91, 132, 255];
      im.data[i * 4] = c[0] * a; im.data[i * 4 + 1] = c[1] * a; im.data[i * 4 + 2] = c[2] * a; im.data[i * 4 + 3] = 255;
    }
    nctx.putImageData(im, 0, 0);
  }
  function verdict(id, k, p, fooled) {
    const v = $(id);
    v.innerHTML = k === null ? (id === 'predClean' ? 'Draw a digit to start' : 'Waiting for a drawing') : 'reads ' + k + ' <span class="num">' + (p * 100).toFixed(1) + '%</span>';
    v.classList.toggle('empty', k === null);
    v.classList.toggle('fooled', !!fooled);
  }
  function refresh() {
    $('epsNow').textContent = eps.toFixed(3);
    if (!x) {
      verdict('predClean', null); verdict('predAdv', null);
      paintGray(actx, new Float32Array(784)); paintNoise(); showBars(new Float32Array(10), false);
      return;
    }
    const pc = forward(x).p, kc = argmax(pc);
    verdict('predClean', kc, pc[kc], false);
    const xa = xadv || x, pa = forward(xa).p, ka = argmax(pa);
    verdict('predAdv', ka, pa[ka], ka !== kc);
    paintGray(actx, xa); paintNoise();
    showBars(pa, ka !== kc);
  }

  // ------------------------------------------------------------ MNIST-style normalisation of the drawing
  function readPad() {
    const S = pad.width, d = pctx.getImageData(0, 0, S, S).data;
    let x0 = S, y0 = S, x1 = -1, y1 = -1;
    for (let y = 0; y < S; y++) for (let xx = 0; xx < S; xx++) if (d[(y * S + xx) * 4] > 25) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null;
    const w = x1 - x0 + 1, h = y1 - y0 + 1, sc = 20 / Math.max(w, h);
    const nw = Math.max(1, Math.round(w * sc)), nh = Math.max(1, Math.round(h * sc));
    // downscale in halving steps for a clean area average
    let src = pad, sx = x0, sy = y0, sw = w, sh = h;
    while (sw / 2 > nw && sh / 2 > nh) {
      const c = document.createElement('canvas'); c.width = Math.ceil(sw / 2); c.height = Math.ceil(sh / 2);
      const cx = c.getContext('2d'); cx.imageSmoothingQuality = 'high';
      cx.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
      src = c; sx = 0; sy = 0; sw = c.width; sh = c.height;
    }
    const s = document.createElement('canvas'); s.width = nw; s.height = nh;
    const sctx = s.getContext('2d'); sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(src, sx, sy, sw, sh, 0, 0, nw, nh);
    const sd = sctx.getImageData(0, 0, nw, nh).data;
    let m = 0, cx = 0, cy = 0;
    const v = new Float32Array(nw * nh);
    for (let i = 0; i < nw * nh; i++) { v[i] = sd[i * 4] / 255; m += v[i]; cx += v[i] * (i % nw); cy += v[i] * Math.floor(i / nw); }
    cx /= m; cy /= m;
    const ox = Math.round(14 - cx), oy = Math.round(14 - cy), out = new Float32Array(784);
    for (let yy = 0; yy < nh; yy++) for (let xx = 0; xx < nw; xx++) {
      const ty = yy + oy, tx = xx + ox;
      if (ty >= 0 && ty < 28 && tx >= 0 && tx < 28) out[ty * 28 + tx] = v[yy * nw + xx];
    }
    return out;
  }

  // ------------------------------------------------------------ drawing
  function pos(e) {
    const r = pad.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * pad.width, ((e.clientY - r.top) / r.height) * pad.height];
  }
  function stroke(a, b) {
    pctx.strokeStyle = '#fff'; pctx.lineWidth = 30; pctx.lineCap = 'round'; pctx.lineJoin = 'round';
    pctx.beginPath(); pctx.moveTo(a[0], a[1]); pctx.lineTo(b[0], b[1]); pctx.stroke();
  }
  let tick = 0;
  function liveRead() {
    const now = performance.now();
    if (now - tick < 90) { dirty = true; return; }
    tick = now; dirty = false;
    x = readPad(); xadv = null; eps = 0; refresh();
  }
  pad.addEventListener('pointerdown', (e) => {
    stopAttack();
    if (x && xadv) { xadv = null; eps = 0; }
    drawing = true; last = pos(e); pad.setPointerCapture(e.pointerId); stroke(last, last); liveRead();
  });
  pad.addEventListener('pointermove', (e) => { if (!drawing) return; const p = pos(e); stroke(last, p); last = p; liveRead(); });
  const end = () => { if (!drawing) return; drawing = false; x = readPad(); xadv = null; eps = 0; refresh(); markTarget(); };
  pad.addEventListener('pointerup', end);
  pad.addEventListener('pointercancel', end);

  // ------------------------------------------------------------ buttons
  $('bClear').addEventListener('click', () => { stopAttack(); clearPad(); x = null; xadv = null; eps = 0; target = null; markTarget(); refresh(); status(''); });
  $('bSample').addEventListener('click', () => {
    stopAttack();
    const s = M.samples[sampleI++ % M.samples.length];
    x = Float32Array.from(s, (v) => v / 255); xadv = null; eps = 0;
    const t = document.createElement('canvas'); t.width = t.height = 28; paintGray(t.getContext('2d'), x);
    clearPad(); pctx.imageSmoothingEnabled = true; pctx.imageSmoothingQuality = 'high'; pctx.drawImage(t, 0, 0, pad.width, pad.height);
    refresh(); markTarget();
  });

  function stopAttack() { if (running) { clearTimeout(running); running = null; } $('bAttack').disabled = false; }

  $('bAttack').addEventListener('click', () => {
    if (!x) { status('Draw a digit first, or press Sample digit.'); return; }
    stopAttack();
    const k0 = argmax(forward(x).p);
    if (target === k0) { status('The network already reads ' + k0 + '. Pick a different row.'); return; }
    const STEP = 0.01, MAX = 0.4;
    xadv = Float32Array.from(x); eps = 0;
    $('bAttack').disabled = true;
    let n = 0;
    const iterate = () => {
      n++; eps = Math.min(MAX, n * STEP);
      // one FGSM step: untargeted raises the loss of the true class, targeted lowers the loss of the chosen one
      const g = target === null ? gradX(xadv, k0) : gradX(xadv, target), sgn = target === null ? 1 : -1;
      for (let i = 0; i < 784; i++) {
        let v = xadv[i] + sgn * STEP * Math.sign(g[i]);
        v = Math.min(x[i] + eps, Math.max(x[i] - eps, v));
        xadv[i] = Math.min(1, Math.max(0, v));
      }
      refresh();
      const p = forward(xadv).p, k = argmax(p);
      const done = target === null ? k !== k0 : k === target;
      if (done) {
        running = null; $('bAttack').disabled = false;
        status('Fooled at ε = ' + eps.toFixed(2) + '. The network now reads ' + k + ', ' + (p[k] * 100).toFixed(1) + '% sure.');
        return;
      }
      if (eps >= MAX) { running = null; $('bAttack').disabled = false; status('Not fooled within ε = ' + MAX + '. Try another target digit.'); return; }
      status('Attacking… step ' + n + ', ε = ' + eps.toFixed(2));
      running = setTimeout(iterate, window.REDUCED ? 0 : 70);
    };
    iterate();
  });

  clearPad(); refresh();
  window.Scenes = window.Scenes || {};
  window.Scenes.demo = { leave() { stopAttack(); } };
  window.DigitNet = { forward, gradX, readPad };
})();
