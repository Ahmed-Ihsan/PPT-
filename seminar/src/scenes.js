/* Per-slide motion. Each scene: enter(el, step), step(el, k, back), leave(el). */
(function () {
  const S = (window.Scenes = window.Scenes || {});
  const A = window.Art;
  const $ = (id) => document.getElementById(id);
  const RM = () => window.REDUCED;
  const easeIO = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const easeOut = (p) => 1 - Math.pow(1 - p, 4);

  // cancellable timers and tweens, one bag per scene
  function Bag() {
    const fns = [];
    return {
      later(ms, f) { if (RM()) ms = 0; const t = setTimeout(f, ms); fns.push(() => clearTimeout(t)); },
      tween(D, f, done, ease) {
        if (RM()) { f(1); if (done) done(); return; }
        let raf; const t0 = performance.now(), e = ease || easeIO;
        const fr = (t) => { const p = Math.min(1, (t - t0) / D); f(e(p)); if (p < 1) raf = requestAnimationFrame(fr); else if (done) done(); };
        raf = requestAnimationFrame(fr);
        fns.push(() => cancelAnimationFrame(raf));
      },
      anim(el, kf, opt) {
        if (RM()) opt = Object.assign({}, opt, { duration: 1, delay: 0 });
        const a = el.animate(kf, Object.assign({ fill: 'forwards', easing: 'cubic-bezier(.65,0,.35,1)' }, opt));
        fns.push(() => a.cancel());
        return a;
      },
      clear() { while (fns.length) fns.pop()(); },
    };
  }
  const setVerdict = (el, html, fooled) => { el.innerHTML = html; el.classList.toggle('fooled', !!fooled); };
  const pct = (v, d) => v.toFixed(d) + '%';

  // ============================================================ 1 title
  (function () {
    const bag = Bag();
    let ready = false, cv, ctx, panda, adv, noise;
    function init() {
      if (ready) return; ready = true;
      cv = $('titleCanvas'); ctx = cv.getContext('2d');
      panda = A.panda(1080);
      const sig = A.signs(panda, 1080, 6, 3);
      adv = A.perturbed(panda, sig, 2);
      noise = A.noiseCanvas(sig, 1080);
    }
    S.title = {
      enter() {
        init(); bag.clear();
        const v = $('titleVerdict');
        ctx.drawImage(panda, 0, 0);
        setVerdict(v, 'panda <span class="num">57.7%</span>', false);
        bag.later(1100, () => {
          bag.tween(1700, (e) => {
            const y = e * 1180 - 50;
            ctx.drawImage(panda, 0, 0);
            if (y > 0) ctx.drawImage(adv, 0, 0, 1080, y, 0, 0, 1080, y);
            const h = 120, top = Math.max(0, y - h);
            if (y > 0 && y < 1130) {
              ctx.save(); ctx.globalAlpha = 0.85;
              ctx.drawImage(noise, 0, top, 1080, Math.min(h, y - top), 0, top, 1080, Math.min(h, y - top));
              ctx.restore();
              ctx.fillStyle = A.tok('--paper'); ctx.fillRect(0, y, 1080, 3);
            }
          }, () => {
            ctx.drawImage(adv, 0, 0);
            setVerdict(v, 'gibbon <span class="num">99.3%</span>', true);
          }, (p) => p);
        });
      },
      leave() { bag.clear(); },
    };
  })();

  // ============================================================ 2 hook
  (function () {
    const bag = Bag();
    let ready = false;
    function init() {
      if (ready) return; ready = true;
      const p = A.panda(1000), sig = A.signs(p, 1000, 5, 9);
      $('hookA').getContext('2d').drawImage(p, 0, 0);
      $('hookB').getContext('2d').drawImage(A.perturbed(p, sig, 2), 0, 0);
      $('hookN').getContext('2d').drawImage(A.noiseCanvas(sig, 520), 0, 0);
    }
    const bars = () => document.querySelectorAll('#s-hook .bar');
    function setBars(on) {
      bars().forEach((b) => {
        b.querySelector('b').style.width = on ? (b.dataset.k === 'a' ? '57.7%' : '99.3%') : '0';
        b.classList.toggle('full', on && b.dataset.k === 'b');
      });
    }
    function run() {
      document.querySelectorAll('#s-hook .scan').forEach((s, i) => {
        bag.anim(s, [{ top: '0px', opacity: 0 }, { top: '20px', opacity: 1, offset: 0.06 }, { top: '420px', opacity: 1, offset: 0.92 }, { top: '440px', opacity: 0 }],
          { duration: 1150, delay: i * 160, easing: 'cubic-bezier(.45,0,.55,1)', fill: 'none' });
      });
      bars().forEach((b) => { b.querySelector('b').style.transition = 'none'; b.querySelector('b').style.width = '0'; });
      bag.later(1250, () => { bars().forEach((b) => (b.querySelector('b').style.transition = '')); setBars(true); });
    }
    S.hook = {
      enter(el, k) { init(); bag.clear(); setBars(k >= 1); },
      step(el, k, back) {
        if (back) { bag.clear(); setBars(k >= 1); return; }
        if (k === 1) run();
      },
      leave() { bag.clear(); },
    };
  })();

  // ============================================================ 3 outline
  S.outline = {
    enter(el) {
      if (!el.dataset.ready) {
        el.dataset.ready = 1;
        el.style.setProperty('--noise-strip', 'url(' + A.noiseDataURL(24, 2, 8) + ')');
      }
    },
  };

  // ============================================================ 4 neuron
  (function () {
    const bag = Bag();
    let built = false, sumT, marker, outT, outLab, pulses = [], prods = [];
    const IN = [[130, 130, 0.6, 2, '1.2'], [130, 350, 0.4, -3, '−1.2'], [130, 570, 0.5, 1, '0.5']];
    const SX = 560, SY = 350, SR = 74;
    function build() {
      if (built) return; built = true;
      const svg = $('neuronSvg'), E = (t, a, p) => A.el(t, a, p || svg);
      IN.forEach((n, i) => {
        const x1 = n[0] + 44, y1 = n[1], x2 = SX - SR, y2 = SY;
        const d = 'M' + x1 + ' ' + y1 + ' L' + x2 + ' ' + y2;
        E('path', { d: d, class: 'edge' + (n[3] < 0 ? ' neg' : ''), 'stroke-width': 1.5 + Math.abs(n[3]) * 2 });
        const pu = E('path', { d: d, class: 'pulse', 'stroke-width': 6, 'stroke-dasharray': '46 2000' });
        pulses.push(pu);
        E('circle', { cx: n[0], cy: n[1], r: 44, class: 'node' });
        const tv = E('text', { x: n[0], y: n[1] + 10, 'text-anchor': 'middle', 'font-size': 30, class: 'v' }); tv.textContent = n[2].toFixed(1);
        const tl = E('text', { x: n[0], y: n[1] - 62, 'text-anchor': 'middle', 'font-size': 36, class: 'lab' }); tl.innerHTML = 'x<tspan font-size="22" dy="8">' + (i + 1) + '</tspan>';
        const wx = x1 + (x2 - x1) * 0.3, wy = y1 + (y2 - y1) * 0.3;
        const tw = E('text', { x: wx, y: wy - 18, 'text-anchor': 'middle', 'font-size': 26, class: n[3] < 0 ? 'neg' : '' }); tw.textContent = 'w = ' + (n[3] < 0 ? '−' + (-n[3]) : n[3]);
        const px = x1 + (x2 - x1) * 0.68, py = y1 + (y2 - y1) * 0.68;
        const g = E('g', { class: 'prod' });
        E('rect', { x: px - 52, y: py - 24, width: 104, height: 46, fill: '#141b2d', stroke: '#28324c', 'stroke-width': 1.5 }, g);
        const tp = E('text', { x: px, y: py + 9, 'text-anchor': 'middle', 'font-size': 26, class: 'v' }, g); tp.textContent = n[4];
        prods.push(g);
      });
      // bias
      E('path', { d: 'M' + SX + ' 170 L' + SX + ' ' + (SY - SR), class: 'edge', 'stroke-width': 2 });
      E('circle', { cx: SX, cy: 140, r: 30, class: 'node' });
      const tb = E('text', { x: SX, y: 148, 'text-anchor': 'middle', 'font-size': 24, class: 'v' }); tb.textContent = '1';
      const tbl = E('text', { x: SX + 48, y: 120, 'font-size': 26 }); tbl.textContent = 'b = −0.6';
      // sum node
      E('circle', { cx: SX, cy: SY, r: SR, class: 'node' });
      sumT = E('text', { x: SX, y: SY + 14, 'text-anchor': 'middle', 'font-size': 40, class: 'v' }); sumT.textContent = 'Σ';
      const yl = E('text', { x: SX, y: SY + SR + 46, 'text-anchor': 'middle', 'font-size': 30, class: 'lab' }); yl.innerHTML = 'y<tspan font-size="18" dy="6">in</tspan>';
      // step function
      E('path', { d: 'M' + (SX + SR) + ' ' + SY + ' L700 ' + SY, class: 'edge', 'stroke-width': 2 });
      E('path', { d: 'M700 430 L900 430', stroke: '#28324c', 'stroke-width': 2 });
      E('path', { d: 'M800 270 L800 450', stroke: '#28324c', 'stroke-width': 2, 'stroke-dasharray': '6 6' });
      E('path', { d: 'M700 420 L800 420 L800 290 L900 290', fill: 'none', stroke: '#ece8e0', 'stroke-width': 4 });
      const t0 = E('text', { x: 800, y: 480, 'text-anchor': 'middle', 'font-size': 24, class: 'dim' }); t0.textContent = '0';
      const tf = E('text', { x: 700, y: 262, 'font-size': 36, class: 'lab' }); tf.textContent = 'f';
      marker = E('circle', { cx: 780, cy: 420, r: 11, fill: '#ece8e0', opacity: 0 });
      E('path', { d: 'M900 ' + SY + ' L960 ' + SY, class: 'edge', 'stroke-width': 2 });
      E('circle', { cx: 1000, cy: SY, r: 38, class: 'out-lamp' });
      outT = E('text', { x: 1000, y: SY + 11, 'text-anchor': 'middle', 'font-size': 32, class: 'v' }); outT.textContent = 'y';
      outLab = E('text', { x: 1000, y: SY + 86, 'text-anchor': 'middle', 'font-size': 24, class: 'dim' }); outLab.textContent = '';
    }
    function state(k) {
      prods.forEach((p) => p.classList.toggle('on', k >= 1));
      sumT.textContent = k >= 1 ? '−0.10' : 'Σ';
      sumT.setAttribute('font-size', k >= 1 ? 30 : 40);
      marker.setAttribute('opacity', k >= 2 ? 1 : 0);
      marker.setAttribute('cx', k >= 2 ? 780 : 700);
      outT.textContent = k >= 2 ? '0' : 'y';
      outLab.textContent = k >= 2 ? 'class 0' : '';
    }
    S.neuron = {
      enter(el, k) { build(); bag.clear(); state(k); },
      step(el, k, back) {
        bag.clear();
        if (back) { state(k); return; }
        if (k === 1) {
          pulses.forEach((p, i) => {
            const L = p.getTotalLength();
            bag.anim(p, [{ strokeDashoffset: 46, opacity: 1 }, { strokeDashoffset: -L, opacity: 1, offset: 0.9 }, { strokeDashoffset: -L, opacity: 0 }],
              { duration: 950, delay: i * 120, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'none' });
          });
          bag.later(450, () => prods.forEach((p) => p.classList.add('on')));
          bag.later(1150, () => {
            sumT.setAttribute('font-size', 30);
            bag.tween(700, (e) => { const v = 0.5 - 0.6 * e; sumT.textContent = (v < 0 ? '−' : '') + Math.abs(v).toFixed(2); });
          });
        }
        if (k === 2) {
          marker.setAttribute('opacity', 1);
          bag.tween(800, (e) => marker.setAttribute('cx', 700 + 80 * e), () => { outT.textContent = '0'; outLab.textContent = 'class 0'; }, easeOut);
        }
      },
      leave() { bag.clear(); },
    };
  })();

  // ============================================================ 5 what is
  (function () {
    const bag = Bag();
    let cells = null;
    function build() {
      if (cells) return;
      const p = A.panda(1000), x = p.getContext('2d'), R = A.rng(21);
      const grid = $('pxGrid');
      cells = [];
      for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) {
        const d = x.getImageData(Math.round(655 + c * 13), Math.round(395 + r * 13), 13, 13).data;
        let rr = 0, gg = 0, bb = 0;
        for (let i = 0; i < d.length; i += 4) { rr += d[i]; gg += d[i + 1]; bb += d[i + 2]; }
        const n = d.length / 4; rr /= n; gg /= n; bb /= n;
        const lum = Math.round(rr * 0.299 + gg * 0.587 + bb * 0.114);
        const delta = R() < 0.5 ? (R() < 0.5 ? 2 : -2) : 0;
        const div = document.createElement('div'); div.className = 'cell';
        const sp = document.createElement('span'); div.appendChild(sp);
        grid.appendChild(div);
        cells.push({ div, sp, rgb: [rr, gg, bb], lum, delta });
      }
    }
    function paint(cell, on) {
      const d = on ? cell.delta : 0;
      cell.div.style.background = 'rgb(' + cell.rgb.map((v) => Math.round(v + d)).join(',') + ')';
      cell.sp.textContent = cell.lum + d;
      cell.div.classList.toggle('up', on && d > 0);
      cell.div.classList.toggle('down', on && d < 0);
    }
    S.what = {
      enter(el, k) { build(); bag.clear(); cells.forEach((c) => paint(c, k >= 1)); },
      step(el, k, back) {
        bag.clear();
        if (back || k !== 1) { cells.forEach((c) => paint(c, k >= 1)); return; }
        cells.forEach((c, i) => bag.later((i % 10) * 45 + Math.floor(i / 10) * 12, () => paint(c, true)));
      },
      leave() { bag.clear(); },
    };
  })();

  // ============================================================ 6 attacks
  (function () {
    const bag = Bag();
    let built = false, stickers, shellB, glasses, ship, turtleSvg, ring;
    const V = () => $('attackVerdict');
    function build() {
      if (built) return; built = true;
      const nURL = A.noiseCanvas(A.signs(A.panda(400), 400, 10, 4), 0).toDataURL();
      stickers = A.stopSign($('artStop'));
      A.turtle($('artTurtle'), nURL);
      shellB = $('shellB');
      turtleSvg = $('artTurtle');
      glasses = A.face($('artFace'), nURL);
      ship = A.ship($('artPixel'));
    }
    function finalState(k) {
      if (k === 0) { stickers.querySelectorAll('rect').forEach((r) => r.setAttribute('opacity', 1)); setVerdict(V(), 'Speed limit 45', true); }
      if (k === 1) { shellB.setAttribute('opacity', 1); setVerdict(V(), 'Rifle', true); spin(); }
      if (k === 2) { glasses.setAttribute('opacity', 1); setVerdict(V(), '<span class="who">identified as</span> someone else', true); }
      if (k === 3) { drawPixel(true); setVerdict(V(), 'Airplane', true); }
    }
    function reset() {
      stickers.querySelectorAll('rect').forEach((r) => { r.getAnimations().forEach((a) => a.cancel()); r.setAttribute('opacity', 0); });
      shellB.setAttribute('opacity', 0);
      glasses.getAnimations().forEach((a) => a.cancel());
      glasses.setAttribute('opacity', 0);
      turtleSvg.getAnimations().forEach((a) => a.cancel());
      drawPixel(false);
    }
    function spin() {
      if (RM()) return;
      bag.anim(turtleSvg, [
        { transform: 'perspective(1600px) rotateY(0deg)' },
        { transform: 'perspective(1600px) rotateY(-50deg)' },
        { transform: 'perspective(1600px) rotateY(0deg)' },
        { transform: 'perspective(1600px) rotateY(48deg)' },
        { transform: 'perspective(1600px) rotateY(0deg)' },
      ], { duration: 7000, iterations: Infinity, easing: 'ease-in-out', fill: 'none' });
    }
    function drawPixel(on) {
      ship.draw(on ? [10, 8, [255, 77, 109]] : null);
      if (on) {
        const x = $('artPixel').getContext('2d'), c = ship.cell;
        x.strokeStyle = '#ece8e0'; x.lineWidth = 6;
        x.strokeRect(ship.ox + 8 * c - 18, 10 * c - 18, c + 36, c + 36);
      }
    }
    function show(k, animate) {
      document.querySelectorAll('#s-attacks [data-case]').forEach((n) => n.classList.toggle('on', +n.dataset.case === k));
      bag.clear(); reset();
      if (!animate) { finalState(k); return; }
      if (k === 0) {
        setVerdict(V(), 'Stop sign', false);
        stickers.querySelectorAll('rect').forEach((r, i) => {
          bag.later(800 + i * 170, () => {
            r.setAttribute('opacity', 1);
            bag.anim(r, [{ transform: 'translateY(-70px) scale(1.7)', opacity: 0 }, { transform: 'none', opacity: 1 }],
              { duration: 420, easing: 'cubic-bezier(.2,.9,.3,1.15)' });
          });
        });
        bag.later(800 + 4 * 170 + 450, () => setVerdict(V(), 'Speed limit 45', true));
      }
      if (k === 1) {
        setVerdict(V(), 'Turtle', false);
        bag.later(700, () => bag.tween(500, (e) => shellB.setAttribute('opacity', e)));
        bag.later(1300, () => { setVerdict(V(), 'Rifle', true); spin(); });
      }
      if (k === 2) {
        setVerdict(V(), '<span class="who">identified as</span> you', false);
        bag.later(800, () => {
          glasses.setAttribute('opacity', 1);
          bag.anim(glasses, [{ transform: 'translateY(-90px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 600, easing: 'cubic-bezier(.2,.9,.3,1)' });
        });
        bag.later(1550, () => setVerdict(V(), '<span class="who">identified as</span> someone else', true));
      }
      if (k === 3) {
        setVerdict(V(), 'Ship', false);
        let n = 0;
        const blink = () => { drawPixel(n % 2 === 0); n++; if (n < 5) bag.later(140, blink); else { drawPixel(true); setVerdict(V(), 'Airplane', true); } };
        bag.later(900, blink);
      }
    }
    S.attacks = {
      enter(el, k) { build(); show(k, true); },
      step(el, k, back) { show(k, !back); },
      leave() { bag.clear(); },
    };
  })();

  // ============================================================ 7 numbers
  (function () {
    const bag = Bag();
    let built = false, bound = false, eps = 0, marker, burst, W = 1664;
    const X = (v) => ((v + 0.4) / 1.0) * W;
    // the line is drawn in its own units: 1664 wide on the stage, 640 wide on a phone, so labels stay legible
    function build() {
      if (built) return; built = true;
      W = window.REFLOW ? 640 : 1664;
      const svg = $('numLine'), E = (t, a, p) => A.el(t, a, p || svg);
      svg.innerHTML = '';
      svg.setAttribute('viewBox', '0 0 ' + W + ' 120');
      E('rect', { x: X(0), y: 58, width: X(0.6) - X(0), height: 12, fill: 'rgba(255,77,109,.18)' });
      E('path', { d: 'M0 70 H' + W, stroke: '#8f98ad', 'stroke-width': 2 });
      const every = window.REFLOW ? 2 : 1;
      for (let i = -4; i <= 6; i++) {
        const v = i / 10;
        E('path', { d: 'M' + X(v) + ' 62 V78', stroke: '#8f98ad', 'stroke-width': 2 });
        if (i % every === 0) { const t = E('text', { x: X(v), y: 108, 'text-anchor': i === -4 ? 'start' : i === 6 ? 'end' : 'middle' }); t.textContent = (v < 0 ? '−' : '') + Math.abs(v).toFixed(1); }
      }
      E('path', { d: 'M' + X(0) + ' 8 V82', stroke: '#ece8e0', 'stroke-width': 3 });
      const th = E('text', { x: X(0) + 14, y: 22 }); th.textContent = 'threshold';
      const c0 = E('text', { x: X(-0.4), y: 44 }); c0.textContent = 'class 0';
      const c1 = E('text', { x: X(0.6), y: 44, 'text-anchor': 'end' }); c1.textContent = 'class 1';
      burst = E('g', {});
      marker = E('circle', { cx: X(-0.1), cy: 70, r: 15, fill: '#ece8e0' });
      if (!bound) {
        bound = true;
        $('epsRange').addEventListener('input', (e) => { bag.clear(); set(+e.target.value, true); });
        window.addEventListener('deckmode', () => { if (built) { built = false; build(); set(eps, false); } });
      }
    }
    const f = (v) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(3);
    function set(e, fx) {
      const was = -0.1 + 6 * eps >= 0;
      eps = e;
      const y = -0.1 + 6 * e, on = y >= 0;
      $('xa0').textContent = (0.6 + e).toFixed(3);
      $('xa1').textContent = (0.4 - e).toFixed(3);
      $('xa2').textContent = (0.5 + e).toFixed(3);
      $('yinVal').textContent = f(y);
      $('yinVal').classList.toggle('fooled', on);
      setVerdict($('numVerdict'), on ? 'Class 1' : 'Class 0', on);
      marker.setAttribute('cx', X(y));
      marker.setAttribute('fill', on ? '#ff4d6d' : '#ece8e0');
      $('epsRange').value = e;
      $('epsVal').textContent = e.toFixed(3);
      $('dVal').textContent = e.toFixed(3) + ' × 6 = ' + (6 * e).toFixed(3);
      if (fx && on && !was) pop(X(y));
    }
    function pop(cx) {
      if (RM()) return;
      burst.innerHTML = '';
      const R = A.rng((Math.random() * 1e9) | 0), cols = ['#ff4d6d', '#3ddc97', '#5b84ff', '#ece8e0'];
      for (let i = 0; i < 46; i++) {
        const r = A.el('rect', { x: cx - 60 + R() * 120, y: 10 + R() * 120, width: 7, height: 7, fill: cols[(R() * 4) | 0] }, burst);
        r.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300 + R() * 500, fill: 'forwards' });
      }
    }
    S.numbers = {
      enter(el, k) { build(); bag.clear(); set(k >= 1 ? 0.05 : 0, false); },
      step(el, k, back) {
        bag.clear();
        if (back) { if (k === 0) set(0, false); return; }
        if (k === 1) { const from = eps; bag.tween(2600, (e) => set(from + (0.05 - from) * e, true)); }
        if (k === 2 && eps < 0.05) set(0.05, true);
      },
      leave() { bag.clear(); },
    };
  })();

  // ============================================================ 8 dimensions
  (function () {
    const bag = Bag();
    let ready = false, ctx, base;
    function init() {
      if (ready) return; ready = true;
      ctx = $('dimCanvas').getContext('2d');
      const p = A.panda(1000);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(p, 0, 0, 224, 224);
      base = ctx.getImageData(0, 0, 224, 224);
    }
    function shimmer(amp) {
      const im = new ImageData(new Uint8ClampedArray(base.data), 224, 224), d = im.data;
      for (let i = 0; i < d.length; i += 4) {
        d[i] += (Math.random() - 0.5) * amp; d[i + 1] += (Math.random() - 0.5) * amp; d[i + 2] += (Math.random() - 0.5) * amp;
      }
      ctx.putImageData(im, 0, 0);
    }
    function bars(on) {
      $('barSmall').style.width = '2px';
      $('barBig').style.width = on ? '100%' : '2px';
    }
    const fmt = (n) => Math.round(n).toLocaleString('en-US');
    S.dims = {
      enter(el, k) { init(); bag.clear(); ctx.putImageData(base, 0, 0); $('nCount').textContent = k >= 1 ? '150,528' : '3'; bars(k >= 2); },
      step(el, k, back) {
        bag.clear();
        if (back) { ctx.putImageData(base, 0, 0); if (k < 1) $('nCount').textContent = '3'; bars(k >= 2); return; }
        if (k === 1) {
          bag.tween(1800, (e) => {
            $('nCount').textContent = fmt(3 * Math.pow(150528 / 3, e));
            shimmer(60 * Math.sin(Math.PI * Math.min(1, e * 1.1)));
          }, () => { $('nCount').textContent = '150,528'; ctx.putImageData(base, 0, 0); });
        }
        if (k === 2) bag.later(250, () => bars(true));
      },
      leave() { bag.clear(); },
    };
  })();

  // ============================================================ 9 fgsm
  (function () {
    const bag = Bag();
    let ready = false, ctx, heat;
    const W = 1520, x0 = [-0.32, -0.28], EPS = 0.3;
    const J = (a, b) => 0.18 * a + 0.85 * b + 0.14 * Math.sin(2.5 * a) * Math.cos(2 * b) + 0.08 * a * a + 0.06 * Math.sin(4 * a + 3 * b);
    const grad = (a, b) => { const h = 1e-4; return [(J(a + h, b) - J(a - h, b)) / (2 * h), (J(a, b + h) - J(a, b - h)) / (2 * h)]; };
    const P = (a, b) => [((a + 1) / 2) * W, ((1 - b) / 2) * W];
    let lo, hi;
    const FG = () => A.tok('--paper'), RED = () => A.tok('--r'), BG = () => A.tok('--slate');
    function init() {
      if (ready) return; ready = true;
      ctx = $('fgsmCanvas').getContext('2d');
      heat = A.canvas(W);
      const h = heat.getContext('2d'), B = 10, n = W / B;
      const vals = [];
      lo = Infinity; hi = -Infinity;
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        const v = J(-1 + (2 * (c + 0.5)) / n, 1 - (2 * (r + 0.5)) / n);
        vals.push(v); lo = Math.min(lo, v); hi = Math.max(hi, v);
      }
      const stops = A.tok('--heat').replace(/"/g, '').split('|').map((c) => c.split(',').map(Number));
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        const t = Math.floor(((vals[r * n + c] - lo) / (hi - lo)) * 12) / 12;
        const s = t * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(s)), f = s - i;
        const col = stops[i].map((v, k) => Math.round(v + (stops[i + 1][k] - v) * f));
        h.fillStyle = 'rgb(' + col.join(',') + ')';
        h.fillRect(c * B, r * B, B, B);
      }
    }
    function arrow(from, to, col, w) {
      const [ax, ay] = P(from[0], from[1]), [bx, by] = P(to[0], to[1]);
      const ang = Math.atan2(by - ay, bx - ax), hl = 34;
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx - Math.cos(ang) * hl * 0.6, by - Math.sin(ang) * hl * 0.6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx, by);
      ctx.lineTo(bx - hl * Math.cos(ang - 0.4), by - hl * Math.sin(ang - 0.4));
      ctx.lineTo(bx - hl * Math.cos(ang + 0.4), by - hl * Math.sin(ang + 0.4)); ctx.closePath(); ctx.fill();
    }
    function label(txt, at, dx, dy, col, size) {
      const [x, y] = P(at[0], at[1]);
      ctx.font = 'italic ' + (size || 76) + 'px Stix, serif';
      const w = ctx.measureText(txt).width;
      const z = size || 76; ctx.fillStyle = 'rgba(' + A.tok('--bg-rgb') + ',.86)'; ctx.fillRect(x + dx - 12, y + dy - z * 0.85, w + 24, z * 1.1);
      ctx.fillStyle = col; ctx.fillText(txt, x + dx, y + dy);
    }
    function draw(k, jump) {
      ctx.drawImage(heat, 0, 0);
      const g = grad(x0[0], x0[1]), gn = Math.hypot(g[0], g[1]);
      const corner = [x0[0] + EPS * Math.sign(g[0]), x0[1] + EPS * Math.sign(g[1])];
      if (k >= 1) {
        arrow(x0, [x0[0] + (g[0] / gn) * 0.5, x0[1] + (g[1] / gn) * 0.5], FG(), 7);
        label('∇J', [x0[0] + (g[0] / gn) * 0.5, x0[1] + (g[1] / gn) * 0.5], -150, 10, FG());
      }
      if (k >= 2) {
        const [bx, by] = P(x0[0] - EPS, x0[1] + EPS), s = (EPS / 1) * W;
        ctx.setLineDash([18, 14]); ctx.strokeStyle = FG(); ctx.lineWidth = 4; ctx.strokeRect(bx, by, s, s); ctx.setLineDash([]);
        label('ε', [x0[0] - EPS, x0[1] - EPS], 14, 90, FG());
        arrow(x0, corner, RED(), 8);
        label('sign', corner, 34, 96, RED());
      }
      const j = jump || 0;
      const pt = [x0[0] + (corner[0] - x0[0]) * j, x0[1] + (corner[1] - x0[1]) * j];
      const [px, py] = P(pt[0], pt[1]);
      ctx.fillStyle = j > 0.99 ? RED() : FG();
      ctx.strokeStyle = BG(); ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(px, py, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (j < 0.5) label('x', x0, -70, 16, FG());
      if (k >= 3) {
        if (j > 0.99) label('x adv', corner, 34, -34, RED());
        ctx.font = '600 60px Mono, monospace';
        const n = (v) => ((v - lo) / (hi - lo)).toFixed(2);
        const t = 'loss ' + n(J(x0[0], x0[1])) + ' → ' + n(J(pt[0], pt[1]));
        const w = ctx.measureText(t).width;
        ctx.fillStyle = 'rgba(' + A.tok('--bg-rgb') + ',.92)'; ctx.fillRect(40, W - 140, w + 56, 100);
        ctx.fillStyle = FG(); ctx.fillText(t, 68, W - 68);
      }
    }
    function lit(k) { document.querySelectorAll('#fgsmF .t').forEach((t) => t.classList.toggle('lit', +t.dataset.t === k)); }
    S.fgsm = {
      enter(el, k) { init(); bag.clear(); draw(k, k >= 3 ? 1 : 0); lit(k); },
      step(el, k, back) {
        bag.clear(); lit(k);
        if (back || k < 3) { draw(k, k >= 3 ? 1 : 0); return; }
        draw(3, 0);
        bag.later(250, () => bag.tween(800, (e) => draw(3, e), null, easeOut));
      },
      leave() { bag.clear(); },
    };
  })();

  // ============================================================ 10 types
  S.types = {
    enter() {
      const g = $('glyphDigital');
      if (g.childNodes.length) return;
      const R = A.rng(17);
      for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) {
        const hot = (r === 1 && c === 4) || (r === 4 && c === 1) || (r === 3 && c === 3);
        const v = 70 + R() * 150;
        A.el('rect', { x: 4 + c * 14, y: 4 + r * 14, width: 13, height: 13, fill: hot ? '#ff4d6d' : 'rgb(' + [v, v, v].map(Math.round).join(',') + ')' }, g);
      }
    },
  };

  // ============================================================ 11 stakes
  (function () {
    const bag = Bag();
    let ready = false;
    const A0 = { tp: 36, fn: 4, acc: 86, pre: 78.26, rec: 90 }, A1 = { tp: 12, fn: 28, acc: 62, pre: 54.55, rec: 30 };
    function init() {
      if (ready) return; ready = true;
      document.querySelectorAll('#s-stakes .cm canvas').forEach((c, i) => {
        const x = c.getContext('2d'), im = x.createImageData(c.width, c.height), R = A.rng(30 + i);
        const bg = A.rgb('--bg-rgb'), cols = [[255, 77, 109], [61, 220, 151], [91, 132, 255], bg, bg];
        for (let j = 0; j < c.width * c.height; j++) { const k = cols[(R() * cols.length) | 0]; im.data.set([k[0], k[1], k[2], 255], j * 4); }
        x.putImageData(im, 0, 0);
      });
    }
    function put(e) {
      const v = (a, b) => a + (b - a) * e;
      $('vTP').textContent = Math.round(v(A0.tp, A1.tp));
      $('vFN').textContent = Math.round(v(A0.fn, A1.fn));
      $('mAcc').textContent = pct(v(A0.acc, A1.acc), 0);
      $('mPre').textContent = pct(v(A0.pre, A1.pre), 2);
      $('mRec').textContent = pct(v(A0.rec, A1.rec), 0);
      const on = e > 0;
      $('cFN').classList.toggle('hit', on);
      ['mPre', 'mRec', 'mAcc'].forEach((id) => $(id).classList.toggle('drop', on));
    }
    S.stakes = {
      enter(el, k) { init(); bag.clear(); put(k >= 1 ? 1 : 0); },
      step(el, k, back) {
        bag.clear();
        if (back) { put(k >= 1 ? 1 : 0); return; }
        bag.later(300, () => bag.tween(1500, put));
      },
      leave() { bag.clear(); },
    };
  })();

  // ============================================================ 12 defenses
  (function () {
    const bag = Bag();
    const evs = () => document.querySelectorAll('#s-defend .ev');
    function plain() { evs().forEach((e) => e.getAnimations().forEach((a) => a.cancel())); const sp = document.querySelector('#s-defend .spine'); sp.getAnimations().forEach((a) => a.cancel()); }
    S.defend = {
      enter(el, k) { bag.clear(); plain(); },
      step(el, k, back) {
        bag.clear(); plain();
        if (back || k !== 1) return;
        const sp = document.querySelector('#s-defend .spine');
        bag.anim(sp, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 1500, easing: 'cubic-bezier(.5,0,.3,1)' });
        sp.style.transformOrigin = 'top';
        evs().forEach((e, i) => bag.anim(e, [{ opacity: 0, clipPath: 'inset(0 100% 0 0)' }, { opacity: 1, clipPath: 'inset(0 0 0 0)' }], { duration: 520, delay: 120 + i * 210, fill: 'both' }));
      },
      leave() { bag.clear(); },
    };
  })();
})();
