/* a_localite — the motion layer. No libraries. */
(() => {
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const isHome = root.classList.contains('page-home');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const fonts = document.fonts ? Promise.race([document.fonts.ready, wait(1800)]) : Promise.resolve();
  const totalOf = (svg) => (svg ? parseFloat(getComputedStyle(svg).getPropertyValue('--total')) * 1000 || 1500 : 0);

  /* ------------------------------------------------ page turn: leaving */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-turn]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.pathname === location.pathname) return;
    if (reduce) return;
    e.preventDefault();
    try { sessionStorage.setItem('al-turn', '1'); } catch (_) {}
    root.classList.add('is-turning-out');
    setTimeout(() => { location.href = url.href; }, 640);
  });
  addEventListener('pageshow', (e) => { if (e.persisted) root.classList.remove('is-turning-out', 'is-turning-in', 'is-turn-go'); });

  /* ------------------------------------------------ page turn: arriving */
  const arrived = new Promise((resolve) => {
    if (!root.classList.contains('is-turning-in')) return resolve(false);
    fonts.then(() => requestAnimationFrame(() => requestAnimationFrame(() => {
      root.classList.add('is-turn-go');
      setTimeout(() => resolve(true), 380);       // the page underneath starts as the leaf passes half way
      setTimeout(() => root.classList.remove('is-turning-in', 'is-turn-go'), 860);
    })));
  });

  /* ------------------------------------------------ write things in as they arrive */
  const writeIO = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add('is-written');
      writeIO.unobserve(en.target);
    });
  }, { rootMargin: '0px 0px -18% 0px', threshold: 0.2 }) : null;
  const watchWrite = (el) => { if (writeIO && !reduce) writeIO.observe(el); else el.classList.add('is-written'); };
  $$('[data-write]').forEach(watchWrite);
  // the big ringed links draw their ring when they come into view
  $$('.ringed--big').forEach((el) => {
    const io = new IntersectionObserver(([en]) => { if (en.isIntersecting) { el.classList.add('is-ringed'); io.disconnect(); } }, { threshold: 0.8 });
    io.observe(el);
  });

  /* ------------------------------------------------ home: the cover opens, the name is written */
  if (isHome) {
    const stage = $('.cover-stage');
    const cover = $('.cover');
    const name = $('.p-hero__name');
    const cue = $('.p-hero__cue');
    const skipCover = reduce || root.classList.contains('is-returning') || root.classList.contains('is-turning-in') || location.hash;

    const writeName = () => {
      name.classList.add('is-written');
      const t = reduce ? 0 : totalOf($('svg', name));
      setTimeout(() => { root.classList.add('is-intro-done'); cue && cue.classList.add('is-written'); }, Math.max(0, t - 500));
    };

    if (skipCover) {
      stage && stage.classList.add('is-gone');
      arrived.then(() => fonts).then(() => setTimeout(writeName, reduce ? 0 : 150));
    } else {
      let opened = false;
      const open = () => {
        if (opened) return;
        opened = true;
        try { sessionStorage.setItem('al-opened', '1'); } catch (_) {}
        cover.classList.add('is-open');
        setTimeout(writeName, 820);            // the pen starts while the cover is still settling
        setTimeout(() => stage.classList.add('is-gone'), 1400);
      };
      cover.addEventListener('click', open);
      addEventListener('keydown', (e) => { if (!opened && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown')) open(); });
      addEventListener('wheel', open, { once: true, passive: true });
      addEventListener('touchmove', open, { once: true, passive: true });
      fonts.then(() => setTimeout(open, 900));
    }
  }

  /* ------------------------------------------------ about: the portrait develops */
  const dev = $('[data-develop]');
  if (dev) {
    arrived.then(() => fonts).then(() => {
      root.classList.add('is-ready');
      if (reduce) { dev.classList.add('is-developed'); $('.develop__note', dev).classList.add('is-written'); return; }
      const frame = $('.develop__frame', dev);
      dev.style.setProperty('--fh', frame.offsetHeight + 'px');
      setTimeout(() => {
        dev.classList.add('is-developing');
        requestAnimationFrame(() => dev.classList.add('is-developed'));
        setTimeout(() => $('.develop__note', dev).classList.add('is-written'), 2300);
      }, 450);
    });
  } else {
    arrived.then(() => root.classList.add('is-ready'));
  }

  /* ------------------------------------------------ the statement inks in as you read */
  const ink = $('[data-ink]');
  let inkWords = [];
  if (ink) {
    const tmp = document.createElement('div');
    tmp.innerHTML = ink.innerHTML;
    const out = [];
    tmp.childNodes.forEach((node) => {
      const em = node.nodeType === 1;
      node.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) return out.push(' ');
        out.push(em ? `<em class="w">${part}</em>` : `<span class="w">${part}</span>`);
      });
    });
    ink.innerHTML = out.join('');
    inkWords = $$('.w', ink);
  }
  const inkSection = ink && ink.closest('.p-ink');

  /* ------------------------------------------------ timeline on the about page */
  const tl = $('[data-timeline]');
  const tlInk = tl && $('.ink', tl);
  const chapters = tl ? $$('.chapter', tl) : [];

  /* ------------------------------------------------ nav: paper or dark, hides on the way down */
  const nav = $('.nav');
  const darkZones = $$('.desk, .cover-back');
  let lastY = scrollY;

  let ticking = false;
  function onScroll() {
    ticking = false;
    const y = scrollY, vh = innerHeight;

    if (nav) {
      const probe = nav.offsetHeight / 2;
      const dark = darkZones.some((z) => { const r = z.getBoundingClientRect(); return r.top <= probe && r.bottom >= probe; });
      nav.classList.toggle('is-dark', dark);
      nav.classList.toggle('is-paper', !dark && y > 30);
      const goingDown = y > lastY + 4, goingUp = y < lastY - 4;
      if (goingDown && y > vh * 0.9) nav.classList.add('is-hidden');
      else if (goingUp || y < vh * 0.5) nav.classList.remove('is-hidden');
      lastY = y;
    }

    if (inkSection && inkWords.length && !reduce) {
      const r = inkSection.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (-r.top + vh * 0.2) / (r.height - vh * 0.9)));
      const lit = Math.round(p * inkWords.length);
      inkWords.forEach((w, i) => w.classList.toggle('is-in', i < lit));
    }

    if (tl && !reduce) {
      const r = tl.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (vh * 0.62 - r.top) / r.height));
      tlInk.style.strokeDashoffset = String(1 - p);
      const reach = r.top + p * r.height;
      chapters.forEach((c) => c.classList.toggle('is-reached', c.getBoundingClientRect().top + 14 <= reach));
    }
  }
  const tick = () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } };
  addEventListener('scroll', tick, { passive: true });
  addEventListener('resize', tick);
  onScroll();
  if (reduce && tl) { tlInk.style.strokeDashoffset = '0'; chapters.forEach((c) => c.classList.add('is-reached')); }

  /* ------------------------------------------------ the sketchbook: pages you can turn */
  const book = $('[data-book]');
  if (book) {
    const leaves = $$('.leaf', book);
    const n = leaves.length;
    const angle = leaves.map(() => 0);           // 0 = lying on the right, -180 = turned to the left
    const springs = new Map();                   // leaf index -> { v, target, zeta }
    const titleEl = $('[data-book-title]');
    const countEl = $('[data-book-count]');
    const prevBtn = $('[data-prev]');
    const nextBtn = $('[data-next]');
    const thumbs = $$('[data-go]');
    const single = () => matchMedia('(max-width: 700px)').matches;
    const pageW = () => leaves[0].offsetWidth;

    const shades = leaves.map((l) => $$('.leaf__shade', l));
    function paint(i) {
      const a = angle[i];
      leaves[i].style.transform = `rotateY(${a.toFixed(2)}deg)`;
      const t = Math.min(1, Math.abs(a) / 180);
      shades[i][0].style.opacity = (Math.sin(t * Math.PI) * 0.28 * (t < 0.5 ? 1 : 0)).toFixed(3);
      shades[i][1].style.opacity = (Math.sin(t * Math.PI) * 0.28 * (t >= 0.5 ? 1 : 0)).toFixed(3);
    }
    function current() { return angle.filter((a) => a < -90).length; }
    function stack() {
      const moving = new Set(springs.keys());
      if (drag) moving.add(drag.i);
      leaves.forEach((l, i) => {
        const turned = angle[i] < -90;
        l.style.zIndex = moving.has(i) ? 2 * n + 2 : (turned ? n + i : 2 * n - i);
      });
    }
    function label() {
      const c = current();
      const leaf = leaves[Math.min(c, n - 1)];
      if (c >= n) { titleEl.textContent = 'The last page, for now'; countEl.textContent = `${n} of ${n}`; }
      else { titleEl.textContent = leaf.dataset.title; countEl.textContent = `${c + 1} of ${n}`; }
      prevBtn.disabled = c === 0;
      nextBtn.disabled = c >= n;
      thumbs.forEach((b, i) => b.setAttribute('aria-current', String(i === Math.min(c, n - 1))));
      leaves.forEach((l, i) => {
        const visibleFront = i === c, visibleBack = i === c - 1;
        $('.leaf__front', l).setAttribute('aria-hidden', String(!visibleFront));
        $('.leaf__back', l).setAttribute('aria-hidden', String(!visibleBack || single()));
      });
    }

    // a small spring engine: angle in degrees, time in seconds
    let raf = 0, last = 0;
    function run(now) {
      const dt = Math.min(0.032, (now - last) / 1000 || 0.016);
      last = now;
      springs.forEach((s, i) => {
        const k = reduce ? 600 : 170;
        const c = 2 * Math.sqrt(k) * s.zeta;
        const steps = 4, h = dt / steps;
        for (let j = 0; j < steps; j++) {
          const f = -k * (angle[i] - s.target) - c * s.v;
          s.v += f * h;
          angle[i] += s.v * h;
        }
        angle[i] = Math.max(-183, Math.min(3, angle[i]));
        if (Math.abs(angle[i] - s.target) < 0.25 && Math.abs(s.v) < 6) { angle[i] = s.target; springs.delete(i); }
        paint(i);
      });
      stack();
      if (springs.size) raf = requestAnimationFrame(run);
      else { raf = 0; label(); }
    }
    function springTo(i, target, v = 0, zeta = 1) {
      springs.set(i, { target, v, zeta });
      stack();
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(run); }
    }
    function turn(dir) {
      const c = current();
      if (dir > 0 && c < n) springTo(c, -180, 0, 1);
      if (dir < 0 && c > 0) springTo(c - 1, 0, 0, 1);
      label();
    }
    function goTo(target) {
      const c = current();
      if (target === c) return;
      const dir = target > c ? 1 : -1;
      const list = [];
      if (dir > 0) for (let i = c; i < target; i++) list.push(i); else for (let i = c - 1; i >= target; i--) list.push(i);
      list.forEach((i, k) => setTimeout(() => springTo(i, dir > 0 ? -180 : 0, 0, 1), k * 110));
    }

    prevBtn.addEventListener('click', () => turn(-1));
    nextBtn.addEventListener('click', () => turn(1));
    thumbs.forEach((b) => b.addEventListener('click', () => goTo(+b.dataset.go)));
    book.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); turn(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); turn(-1); }
    });

    // dragging: while the finger is down the page is the finger; on release a spring takes over
    let drag = null;
    book.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      drag = { x0: e.clientX, y0: e.clientY, id: e.pointerId, decided: false, i: -1, base: 0, hist: [] };
    });
    book.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
      if (!drag.decided) {
        if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return;
        if (Math.abs(dy) > Math.abs(dx)) { drag = null; return; }          // a scroll, not a turn
        // catch a page that is still moving, otherwise pick by direction
        let i = -1;
        const movingIdx = [...springs.keys()];
        if (movingIdx.length) i = dx < 0 ? Math.min(...movingIdx) : Math.max(...movingIdx);
        if (i < 0) { const c = current(); i = dx < 0 ? (c < n ? c : -1) : (c > 0 ? c - 1 : -1); }
        if (i < 0) { drag = null; return; }
        springs.delete(i);
        drag.decided = true; drag.i = i; drag.base = angle[i]; drag.x0 = e.clientX;
        book.setPointerCapture(e.pointerId);
        book.classList.add('is-dragging');
      }
      const scale = pageW() * (single() ? 0.95 : 1.55);
      let a = drag.base + ((e.clientX - drag.x0) / scale) * 180;
      if (a > 0) a = a * 0.2; if (a < -180) a = -180 + (a + 180) * 0.2;   // rubber band past the ends
      angle[drag.i] = a;
      paint(drag.i); stack();
      drag.hist.push([e.timeStamp, e.clientX]);
      if (drag.hist.length > 6) drag.hist.shift();
    });
    const release = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      book.classList.remove('is-dragging');
      if (!drag.decided) {                                          // a tap turns the page
        const r = book.getBoundingClientRect();
        const forward = single() ? e.clientX > r.left + r.width * 0.4 : e.clientX > r.left + r.width / 2;
        drag = null;
        if (e.type === 'pointerup') turn(forward ? 1 : -1);
        return;
      }
      const h = drag.hist, scale = pageW() * (single() ? 0.95 : 1.55);
      let v = 0;
      if (h.length > 1) { const [t0, x0] = h[0], [t1, x1] = h[h.length - 1]; v = ((x1 - x0) / Math.max(1, t1 - t0)) * 1000 / scale * 180; }
      const i = drag.i, a = angle[i];
      let target = a < -90 ? -180 : 0;
      if (v < -260) target = -180;                                  // a flick is enough
      if (v > 260) target = 0;
      drag = null;
      springTo(i, target, v, 0.78);
    };
    book.addEventListener('pointerup', release);
    book.addEventListener('pointercancel', release);

    leaves.forEach((_, i) => paint(i));
    stack(); label();
  }

  /* ------------------------------------------------ pencil marks under the pointer (desktop, first page) */
  const canvas = $('.doodle');
  if (canvas && fine && !reduce) {
    const hero = canvas.parentElement;
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0, dpr = 1, lastPt = null, mid = null, fadeRaf = 0, idle = 0;
    const size = () => {
      dpr = Math.min(2, devicePixelRatio || 1);
      w = hero.offsetWidth; h = hero.offsetHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    };
    size(); addEventListener('resize', size);
    const fade = () => {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,0.028)';
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
      if (++idle < 260) fadeRaf = requestAnimationFrame(fade); else { fadeRaf = 0; ctx.clearRect(0, 0, w, h); }
    };
    hero.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = hero.getBoundingClientRect();
      const p = { x: e.clientX - r.left, y: e.clientY - r.top };
      if (lastPt) {
        const m = { x: (lastPt.x + p.x) / 2, y: (lastPt.y + p.y) / 2 };
        const speed = Math.hypot(p.x - lastPt.x, p.y - lastPt.y);
        ctx.strokeStyle = `rgba(23,23,23,${Math.max(0.14, 0.42 - speed / 160).toFixed(2)})`;
        ctx.lineWidth = Math.max(0.6, 1.5 - speed / 90);
        ctx.beginPath();
        ctx.moveTo((mid || lastPt).x, (mid || lastPt).y);
        ctx.quadraticCurveTo(lastPt.x, lastPt.y, m.x, m.y);
        ctx.stroke();
        mid = m;
      }
      lastPt = p; idle = 0;
      if (!fadeRaf) fadeRaf = requestAnimationFrame(fade);
    });
    hero.addEventListener('pointerleave', () => { lastPt = null; mid = null; });
  }

  /* ------------------------------------------------ year */
  $$('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });
})();
