/* Deck engine: scaling, navigation, builds, noise-wipe transition, notes. */
(function () {
  const stage = document.getElementById('stage');
  const slides = Array.from(document.querySelectorAll('.slide'));
  const wipe = document.getElementById('wipe');
  const wctx = wipe.getContext('2d');
  const notes = document.getElementById('notes');
  const progress = document.getElementById('progress');
  const slideNo = document.getElementById('slideNo');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const Scenes = (window.Scenes = window.Scenes || {});
  window.REDUCED = reduce;

  let cur = -1, step = 0, wipeJob = null;

  // ------------------------------------------------------------ two layouts
  // stage: the 1920x1080 slide scaled to fit (laptops, projectors, landscape tablets)
  // reflow: one scrolling column per slide (phones, small portrait tablets), used when
  //         the stage would shrink below half size and its text would be unreadable
  function fit() {
    const s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    const reflow = s < 0.5;
    stage.style.transform = reflow ? '' : 'translate(-50%, -50%) scale(' + s + ')';
    if (reflow !== window.REFLOW) {
      window.REFLOW = reflow;
      document.documentElement.classList.toggle('reflow', reflow);
      window.dispatchEvent(new CustomEvent('deckmode', { detail: { reflow: reflow } }));
    }
  }
  window.REFLOW = null;
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', fit);
  fit();

  slides.forEach(() => progress.appendChild(document.createElement('i')));
  const pips = Array.from(progress.children);
  const maxStep = (el) => parseInt(el.dataset.steps || '0', 10);
  const scene = (el) => Scenes[el.dataset.scene] || {};

  // ------------------------------------------------------------ builds
  function applySteps(el, k, instant) {
    if (instant) el.classList.add('no-anim');
    el.querySelectorAll('[data-step]').forEach((n) => {
      n.classList.toggle('on', parseInt(n.dataset.step, 10) <= k);
    });
    if (instant) { void el.offsetWidth; el.classList.remove('no-anim'); }
  }

  // ------------------------------------------------------------ the transition: a band of RGB perturbation sweeps across
  const fg = getComputedStyle(document.documentElement).getPropertyValue('--fg-rgb').split(',').map(Number);
  const NOISE = [[255, 77, 109], [61, 220, 151], [91, 132, 255], fg, [255, 77, 109], [91, 132, 255]];
  function drawBand(edge, half) {
    const W = wipe.width, H = wipe.height;
    const img = wctx.createImageData(W, H);
    const d = img.data;
    const cx = edge * W, hw = half * W;
    const x0 = Math.max(0, Math.floor(cx - hw)), x1 = Math.min(W, Math.ceil(cx + hw));
    for (let x = x0; x < x1; x++) {
      const a = 1 - Math.abs(x - cx) / hw;
      const dens = a * a * 0.95;
      for (let y = 0; y < H; y++) {
        if (Math.random() < dens) {
          const c = NOISE[(Math.random() * NOISE.length) | 0];
          const i = (y * W + x) * 4;
          d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
        }
      }
    }
    wctx.putImageData(img, 0, 0);
  }

  function finishWipe() {
    if (!wipeJob) return;
    cancelAnimationFrame(wipeJob.raf);
    wipeJob.old.classList.remove('is-leaving');
    wipeJob.old.style.clipPath = '';
    wctx.clearRect(0, 0, wipe.width, wipe.height);
    wipeJob = null;
  }

  function transition(oldEl, newEl, dir) {
    finishWipe();
    newEl.classList.add('is-current');
    if (!oldEl) return;
    oldEl.classList.remove('is-current');
    if (reduce) return;
    oldEl.classList.add('is-leaving');
    const D = 680, half = 0.09, t0 = performance.now();
    const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
    const job = (wipeJob = { old: oldEl, raf: 0 });
    const frame = (t) => {
      if (wipeJob !== job) return;
      const p = Math.min(1, (t - t0) / D);
      const x = -half + ease(p) * (1 + 2 * half);
      const edge = dir > 0 ? x : 1 - x;
      const pct = Math.max(0, Math.min(100, edge * 100));
      oldEl.style.clipPath = dir > 0 ? 'inset(0 0 0 ' + pct + '%)' : 'inset(0 ' + (100 - pct) + '% 0 0)';
      drawBand(edge, half);
      if (p < 1) job.raf = requestAnimationFrame(frame);
      else finishWipe();
    };
    job.raf = requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------ navigation
  function go(i, k, dir) {
    if (i < 0 || i >= slides.length) return;
    const el = slides[i];
    k = Math.max(0, Math.min(k, maxStep(el)));
    if (i !== cur) {
      const old = cur >= 0 ? slides[cur] : null;
      if (old && scene(old).leave) scene(old).leave(old);
      transition(old, el, dir || 1);
      el.scrollTop = 0;
      cur = i; step = k;
      applySteps(el, k, true);
      if (scene(el).enter) scene(el).enter(el, k);
    } else if (k !== step) {
      const back = k < step;
      step = k;
      applySteps(el, k, back);
      if (scene(el).step) scene(el).step(el, k, back);
    }
    stage.classList.toggle('is-title', i === 0);
    pips.forEach((p, j) => { p.className = j === i ? 'now' : j < i ? 'seen' : ''; });
    slideNo.textContent = (i + 1) + ' / ' + slides.length;
    const n = el.querySelector('aside.notes');
    notes.innerHTML = '<h4>ملاحظات الشريحة ' + (i + 1) + ' من ' + slides.length + (maxStep(el) ? '، النقرة ' + k + ' من ' + maxStep(el) : '') + '</h4>' + (n ? n.innerHTML : '');
    history.replaceState(null, '', '#' + (i + 1) + (k ? '.' + k : ''));
  }

  function next() {
    if (cur < 0) return;
    if (step < maxStep(slides[cur])) go(cur, step + 1);
    else go(cur + 1, 0, 1);
  }
  function prev() {
    if (cur < 0) return;
    if (step > 0) go(cur, step - 1);
    else if (cur > 0) go(cur - 1, maxStep(slides[cur - 1]), -1);
  }
  window.Deck = { next, prev, go };

  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t && (t.isContentEditable || t.tagName === 'INPUT' && t.type !== 'range' || t.tagName === 'TEXTAREA')) {
      if (e.key === 'Escape' || e.key === 'Enter') { t.blur(); e.preventDefault(); }
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.key) {
      case 'ArrowRight': case 'PageDown': case ' ': case 'Enter':
        if (t && t.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return;
        e.preventDefault(); next(); break;
      case 'ArrowLeft': case 'PageUp': case 'Backspace':
        e.preventDefault(); prev(); break;
      case 'ArrowDown': case 'ArrowUp':
        if (t && t.type === 'range') return;
        e.preventDefault(); e.key === 'ArrowDown' ? next() : prev(); break;
      case 'Home': go(0, 0, -1); break;
      case 'End': go(slides.length - 1, 0, 1); break;
      case 'n': case 'N': notes.classList.toggle('open'); break;
      case 'f': case 'F':
        if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
        else document.exitFullscreen();
        break;
    }
  });
  // range sliders: let arrows reach the deck again after use
  document.addEventListener('change', (e) => { if (e.target.type === 'range') e.target.blur(); });
  document.getElementById('navPrev').addEventListener('click', prev);
  document.getElementById('navNext').addEventListener('click', next);

  // swipe left or right to move; drawing, sliders and vertical scrolling are left alone
  let touch = null;
  stage.addEventListener('touchstart', (e) => {
    const t = e.target;
    if (e.touches.length !== 1 || t.closest('#drawPad, input, button, [contenteditable]')) { touch = null; return; }
    touch = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: performance.now() };
  }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.x, dy = e.changedTouches[0].clientY - touch.y;
    const quick = performance.now() - touch.t < 700;
    touch = null;
    if (quick && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) (dx < 0 ? next : prev)();
  }, { passive: true });

  let mouseT;
  document.addEventListener('mousemove', () => {
    document.body.classList.add('mouse');
    clearTimeout(mouseT);
    mouseT = setTimeout(() => document.body.classList.remove('mouse'), 2200);
  });

  // presenter name, remembered on this computer
  const who = document.getElementById('presenter');
  try { const s = localStorage.getItem('adv-presenter-name'); if (s) who.textContent = s; } catch (e) {}
  who.addEventListener('input', () => { try { localStorage.setItem('adv-presenter-name', who.textContent.trim()); } catch (e) {} });

  // ------------------------------------------------------------ start
  function start() {
    const m = /^#(\d+)(?:\.(\d+))?$/.exec(location.hash);
    const i = m ? Math.min(slides.length, Math.max(1, +m[1])) - 1 : 0;
    go(i, m && m[2] ? +m[2] : 0, 1);
  }
  window.addEventListener('DOMContentLoaded', () => {
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(start);
  });
})();
