/* Illustrations drawn in code: the panda, the perturbation, and the case art. */
(function () {
  const Art = (window.Art = {});

  Art.rng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // theme tokens, read from CSS so canvas drawings follow the active theme
  Art.tok = function (name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); };
  Art.rgb = function (name) {
    const v = Art.tok(name);
    if (v[0] === '#') return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16));
    return v.split(',').map((n) => parseFloat(n));
  };

  Art.canvas = function (w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h || w;
    return c;
  };

  // ------------------------------------------------------------ panda portrait
  const cache = {};
  Art.panda = function (S) {
    if (cache[S]) return cache[S];
    const c = Art.canvas(S), x = c.getContext('2d'), u = S / 100, R = Art.rng(11);
    const U = (v) => v * u;
    const ell = (cx, cy, rx, ry, rot) => { x.beginPath(); x.ellipse(U(cx), U(cy), U(rx), U(ry), rot || 0, 0, Math.PI * 2); };

    // bamboo background, out of focus
    let g = x.createLinearGradient(0, 0, 0, S);
    g.addColorStop(0, '#41603a'); g.addColorStop(1, '#1d3020');
    x.fillStyle = g; x.fillRect(0, 0, S, S);
    x.save();
    x.filter = 'blur(' + (1.8 * u) + 'px)';
    for (let i = 0; i < 9; i++) {
      const bx = R() * 100, bw = 3 + R() * 5, l = 28 + R() * 22;
      x.fillStyle = 'hsl(' + (78 + R() * 30) + ',' + (28 + R() * 14) + '%,' + l + '%)';
      x.fillRect(U(bx), 0, U(bw), S);
      x.fillStyle = 'rgba(20,35,20,.45)';
      for (let k = 0; k < 4; k++) x.fillRect(U(bx), U(10 + k * 25 + R() * 8), U(bw), U(1.2));
    }
    for (let i = 0; i < 26; i++) {
      x.fillStyle = 'rgba(225,240,190,' + (0.05 + R() * 0.14) + ')';
      ell(R() * 100, R() * 70, 1.5 + R() * 6, 1.5 + R() * 6); x.fill();
    }
    for (let i = 0; i < 14; i++) {
      x.fillStyle = 'hsla(' + (90 + R() * 30) + ',40%,' + (30 + R() * 20) + '%,.8)';
      ell(R() * 100, R() * 100, 9 + R() * 6, 2.2, R() * Math.PI); x.fill();
    }
    x.restore();

    // body and ears
    x.fillStyle = '#18181a';
    ell(50, 112, 50, 40); x.fill();
    ell(24, 27, 11.5, 11); x.fill();
    ell(76, 27, 11.5, 11); x.fill();
    x.fillStyle = 'rgba(255,255,255,.06)';
    ell(23, 25, 6, 5); x.fill(); ell(77, 25, 6, 5); x.fill();

    // fur halo
    x.strokeStyle = 'rgba(236,230,218,.28)'; x.lineWidth = U(0.35);
    for (let i = 0; i < 900; i++) {
      const a = R() * Math.PI * 2, r0 = 0.985 + R() * 0.02, len = 0.015 + R() * 0.025;
      const px = 50 + Math.cos(a) * 34 * r0, py = 54 + Math.sin(a) * 30 * r0;
      if (py > 76) continue;
      x.beginPath(); x.moveTo(U(px), U(py));
      x.lineTo(U(px + Math.cos(a + (R() - 0.5) * 0.6) * 34 * len), U(py + Math.sin(a + (R() - 0.5) * 0.6) * 30 * len)); x.stroke();
    }
    // head
    g = x.createRadialGradient(U(45), U(44), U(4), U(50), U(54), U(38));
    g.addColorStop(0, '#f8f5ef'); g.addColorStop(0.7, '#e2dccf'); g.addColorStop(1, '#b9b1a2');
    x.fillStyle = g; ell(50, 54, 34, 30); x.fill();

    // eye patches
    x.fillStyle = '#121214';
    x.save(); x.translate(U(37.5), U(53)); x.rotate(-0.5); x.beginPath(); x.ellipse(0, 0, U(8.2), U(12.6), 0, 0, Math.PI * 2); x.fill(); x.restore();
    x.save(); x.translate(U(62.5), U(53)); x.rotate(0.5); x.beginPath(); x.ellipse(0, 0, U(8.2), U(12.6), 0, 0, Math.PI * 2); x.fill(); x.restore();
    // eyes
    x.fillStyle = '#3b2a1c'; ell(38.8, 51.5, 2.6, 2.7); x.fill(); ell(61.2, 51.5, 2.6, 2.7); x.fill();
    x.fillStyle = 'rgba(255,255,255,.9)'; ell(39.6, 50.6, 0.8, 0.8); x.fill(); ell(62, 50.6, 0.8, 0.8); x.fill();
    // muzzle, nose, mouth
    x.fillStyle = 'rgba(255,255,255,.4)'; ell(50, 67, 11, 8); x.fill();
    x.fillStyle = '#151517'; ell(50, 63.6, 4.6, 3.1); x.fill();
    x.fillStyle = 'rgba(255,255,255,.35)'; ell(48.8, 62.6, 1.4, 0.7); x.fill();
    x.strokeStyle = '#2a2a2c'; x.lineWidth = U(0.7); x.lineCap = 'round';
    x.beginPath(); x.moveTo(U(50), U(66.5)); x.lineTo(U(50), U(69));
    x.moveTo(U(45.5), U(70.2)); x.quadraticCurveTo(U(48), U(72.4), U(50), U(69));
    x.quadraticCurveTo(U(52), U(72.4), U(54.5), U(70.2)); x.stroke();

    // a little grain, so it reads as a photograph
    const im = x.getImageData(0, 0, S, S), d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (R() - 0.5) * 14;
      d[i] += n; d[i + 1] += n; d[i + 2] += n;
    }
    x.putImageData(im, 0, 0);
    return (cache[S] = c);
  };

  // ------------------------------------------------------------ the perturbation
  // sign pattern per pixel and channel, faintly shaped by the image, like real FGSM noise
  Art.signs = function (src, S, block, seed) {
    const n = Math.ceil(S / block), R = Art.rng(seed || 3);
    const sm = Art.canvas(n), sx = sm.getContext('2d');
    sx.drawImage(src, 0, 0, n, n);
    const d = sx.getImageData(0, 0, n, n).data;
    const lum = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) lum[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
    const s = new Int8Array(n * n * 3);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x;
      const gx = lum[y * n + Math.min(n - 1, x + 1)] - lum[y * n + Math.max(0, x - 1)];
      const gy = lum[Math.min(n - 1, y + 1) * n + x] - lum[Math.max(0, y - 1) * n + x];
      const e = Math.min(1, Math.hypot(gx, gy) * 3);
      for (let c = 0; c < 3; c++) {
        const bias = (lum[i] - 0.5) * (c === 0 ? 0.9 : c === 1 ? -0.7 : 0.4) + e * (c === 2 ? 0.6 : -0.3);
        s[i * 3 + c] = R() - 0.5 + bias * 0.32 > 0 ? 1 : -1;
      }
    }
    return { n: n, s: s, block: block };
  };

  Art.noiseCanvas = function (sig, S) {
    const c = Art.canvas(sig.n), x = c.getContext('2d'), im = x.createImageData(sig.n, sig.n);
    for (let i = 0; i < sig.n * sig.n; i++) {
      im.data[i * 4] = 128 + 120 * sig.s[i * 3];
      im.data[i * 4 + 1] = 128 + 120 * sig.s[i * 3 + 1];
      im.data[i * 4 + 2] = 128 + 120 * sig.s[i * 3 + 2];
      im.data[i * 4 + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    if (!S) return c;
    const big = Art.canvas(S), bx = big.getContext('2d');
    bx.imageSmoothingEnabled = false;
    bx.drawImage(c, 0, 0, S, S);
    return big;
  };

  // add the perturbation for real, at 2/255 per channel: invisible
  Art.perturbed = function (src, sig, amount) {
    const S = src.width, c = Art.canvas(S), x = c.getContext('2d');
    x.drawImage(src, 0, 0);
    const im = x.getImageData(0, 0, S, S), d = im.data, b = sig.block, n = sig.n;
    for (let y = 0; y < S; y++) for (let xx = 0; xx < S; xx++) {
      const j = ((y / b) | 0) * n + ((xx / b) | 0), i = (y * S + xx) * 4;
      d[i] += amount * sig.s[j * 3]; d[i + 1] += amount * sig.s[j * 3 + 1]; d[i + 2] += amount * sig.s[j * 3 + 2];
    }
    x.putImageData(im, 0, 0);
    return c;
  };

  Art.noiseDataURL = function (w, h, seed) {
    const c = Art.canvas(w, h), x = c.getContext('2d'), im = x.createImageData(w, h), R = Art.rng(seed || 5);
    for (let i = 0; i < w * h; i++) {
      for (let k = 0; k < 3; k++) im.data[i * 4 + k] = R() > 0.5 ? 248 : 8 + R() * 40;
      im.data[i * 4 + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    return c.toDataURL();
  };

  // ------------------------------------------------------------ case art
  const NS = 'http://www.w3.org/2000/svg';
  Art.el = function (tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };

  function oct(cx, cy, r) {
    const p = [];
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 8 + i * Math.PI / 4;
      p.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1));
    }
    return p.join(' ');
  }
  Art.oct = oct;

  Art.stopSign = function (svg) {
    svg.innerHTML = '';
    const E = (t, a, p) => Art.el(t, a, p || svg);
    const defs = E('defs', {});
    const g = E('linearGradient', { id: 'skyS', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    E('stop', { offset: 0, 'stop-color': '#2a3555' }, g);
    E('stop', { offset: 1, 'stop-color': '#1a2238' }, g);
    E('rect', { x: 0, y: 0, width: 820, height: 640, fill: 'url(#skyS)' });
    E('rect', { x: 400, y: 440, width: 20, height: 220, fill: '#59617a' });
    E('polygon', { points: oct(410, 270, 200), fill: '#f2efe8' });
    E('polygon', { points: oct(410, 270, 190), fill: '#c8202f' });
    E('polygon', { points: oct(410, 270, 176), fill: 'none', stroke: '#f2efe8', 'stroke-width': 5 });
    const t = E('text', { x: 410, y: 323, 'text-anchor': 'middle', 'font-family': 'Narrow, sans-serif', 'font-weight': 700, 'font-size': 150, fill: '#f2efe8', 'letter-spacing': 2 });
    t.textContent = 'STOP';
    const st = E('g', { id: 'stickers' });
    [[300, 196, 96, 28, -4, '#f2efe8'], [452, 200, 84, 28, 3, '#101114'], [318, 344, 84, 28, 2, '#101114'], [440, 340, 100, 28, -3, '#f2efe8']]
      .forEach((r) => {
        const w = E('g', { transform: 'rotate(' + r[4] + ' ' + (r[0] + r[2] / 2) + ' ' + (r[1] + r[3] / 2) + ')' }, st);
        E('rect', { class: 'sticker', x: r[0], y: r[1], width: r[2], height: r[3], fill: r[5], opacity: 0 }, w);
      });
    return st;
  };

  Art.turtle = function (svg, noiseURL) {
    svg.innerHTML = '';
    const E = (t, a, p) => Art.el(t, a, p || svg);
    const defs = E('defs', {});
    const pat = E('pattern', { id: 'shellNoise', width: 80, height: 80, patternUnits: 'userSpaceOnUse' }, defs);
    E('image', { href: noiseURL, width: 80, height: 80, style: 'image-rendering:pixelated' }, pat);
    const hexes = E('pattern', { id: 'shellHex', width: 60, height: 52, patternUnits: 'userSpaceOnUse' }, defs);
    E('rect', { width: 60, height: 52, fill: '#6b5a3a' }, hexes);
    E('polygon', { points: '15,2 45,2 58,26 45,50 15,50 2,26', fill: '#857048', stroke: '#4a3e27', 'stroke-width': 3 }, hexes);
    E('rect', { x: 0, y: 0, width: 820, height: 640, fill: '#1a2238' });
    E('ellipse', { cx: 410, cy: 470, rx: 270, ry: 26, fill: '#121827' });
    const body = E('g', { id: 'turtleBody' });
    E('path', { d: 'M180 420 q-30 30 -10 52 q30 6 60 -24z', fill: '#7d8f5c' }, body);
    E('path', { d: 'M560 420 q40 26 30 54 q-34 6 -62 -28z', fill: '#7d8f5c' }, body);
    E('path', { d: 'M600 330 q90 -30 120 10 q14 30 -24 44 q-50 10 -100 -10z', fill: '#8a9c66' }, body);
    E('circle', { cx: 690, cy: 336, r: 6, fill: '#1a1a1a' }, body);
    E('path', { d: 'M160 380 l-50 18 l50 8z', fill: '#7d8f5c' }, body);
    E('path', { d: 'M150 400 Q170 170 410 160 Q650 170 660 400 Z', fill: 'url(#shellHex)', id: 'shellA' }, body);
    E('path', { d: 'M150 400 Q170 170 410 160 Q650 170 660 400 Z', fill: 'url(#shellNoise)', id: 'shellB', opacity: 0 }, body);
    E('path', { d: 'M140 400 H670 Q672 424 640 428 H170 Q138 424 140 400 Z', fill: '#5c4c30' }, body);
    return body;
  };

  Art.face = function (svg, noiseURL) {
    svg.innerHTML = '';
    const E = (t, a, p) => Art.el(t, a, p || svg);
    const defs = E('defs', {});
    const pat = E('pattern', { id: 'frameNoise', width: 60, height: 60, patternUnits: 'userSpaceOnUse' }, defs);
    E('image', { href: noiseURL, width: 60, height: 60, style: 'image-rendering:pixelated' }, pat);
    E('rect', { x: 0, y: 0, width: 820, height: 640, fill: '#1a2238' });
    E('path', { d: 'M190 640 Q200 470 330 450 L490 450 Q620 470 630 640 Z', fill: '#2c3654' });
    E('rect', { x: 365, y: 380, width: 90, height: 90, fill: '#3a4566' });
    E('ellipse', { cx: 410, cy: 270, rx: 130, ry: 160, fill: '#46527a' });
    E('path', { d: 'M282 230 Q290 100 410 100 Q530 100 538 230 Q520 150 410 150 Q300 150 282 230Z', fill: '#2c3654' });
    E('path', { d: 'M410 280 L398 330 L420 332', fill: 'none', stroke: '#2c3654', 'stroke-width': 5, 'stroke-linecap': 'round' });
    E('path', { d: 'M372 370 Q410 386 448 370', fill: 'none', stroke: '#2c3654', 'stroke-width': 6, 'stroke-linecap': 'round' });
    // face-detection box
    E('rect', { x: 262, y: 96, width: 296, height: 330, fill: 'none', stroke: '#8c95aa', 'stroke-width': 2, 'stroke-dasharray': '10 8' });
    const gl = E('g', { id: 'glasses', opacity: 0 });
    const frame = { fill: 'none', stroke: 'url(#frameNoise)', 'stroke-width': 26, 'stroke-linejoin': 'round' };
    E('rect', Object.assign({ x: 300, y: 222, width: 96, height: 70, rx: 18 }, frame), gl);
    E('rect', Object.assign({ x: 424, y: 222, width: 96, height: 70, rx: 18 }, frame), gl);
    E('path', Object.assign({ d: 'M396 248 Q410 236 424 248' }, frame, { 'stroke-width': 14 }), gl);
    return gl;
  };

  Art.ship = function (canvas) {
    const x = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
    const N = 32, cell = H / N, ox = (W - cell * N) / 2;
    const px = [];
    for (let r = 0; r < N; r++) {
      px.push([]);
      for (let c = 0; c < N; c++) {
        let col;
        if (r < 19) { const t = r / 19; col = [Math.round(120 + 70 * t), Math.round(160 + 50 * t), Math.round(200 + 30 * t)]; }
        else { const t = (r - 19) / 13; col = [Math.round(30 - 10 * t), Math.round(70 - 20 * t), Math.round(120 - 30 * t)]; if ((r + c * 3) % 9 === 0) col = [90, 140, 180]; }
        px[r].push(col);
      }
    }
    for (let r = 17; r <= 21; r++) for (let c = 5 + (r - 17); c <= 26 - (r - 17); c++) px[r][c] = r === 17 ? [200, 60, 50] : [60, 62, 70];
    for (let r = 12; r <= 16; r++) for (let c = 11; c <= 21; c++) px[r][c] = (r === 14 && c % 2 === 0 && c > 11 && c < 21) ? [60, 80, 110] : [235, 232, 225];
    for (let r = 7; r <= 11; r++) for (let c = 17; c <= 19; c++) px[r][c] = r === 7 ? [200, 60, 50] : [40, 40, 44];
    for (let c = 3; c <= 28; c++) px[22][c] = [210, 225, 235];
    function draw(changed) {
      x.fillStyle = Art.tok('--art-bg'); x.fillRect(0, 0, W, H);
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const col = changed && r === changed[0] && c === changed[1] ? changed[2] : px[r][c];
        x.fillStyle = 'rgb(' + col.join(',') + ')';
        x.fillRect(ox + c * cell, r * cell, cell + 0.5, cell + 0.5);
      }
    }
    draw(null);
    return { draw: draw, cell: cell, ox: ox };
  };
})();
