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
      setTimeout(() => root.classList.add('is-inking'), reduce ? 0 : 500);   // the drawing inks in while the name is written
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

  /* ------------------------------------------------ a loupe over the drawings (mouse only) */
  if (fine && !reduce) $$('.plate__frame').forEach((frame) => {
    const img = $('img', frame), lens = $('.lens', frame);
    const Z = 2.4;
    let rect = null;
    const enter = () => {
      rect = frame.getBoundingClientRect();
      lens.style.backgroundImage = `url("${frame.dataset.zoom}")`;
      lens.style.backgroundSize = `${rect.width * Z}px ${rect.height * Z}px`;
      frame.classList.add('is-looking');
    };
    frame.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') enter(); });
    frame.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      if (!rect) enter();
      const x = e.clientX - rect.left, y = e.clientY - rect.top, r = lens.offsetWidth / 2;
      lens.style.translate = `${x}px ${y}px`;                         // the lens is the pointer: no easing
      lens.style.backgroundPosition = `${r - x * Z}px ${r - y * Z}px`;
    });
    frame.addEventListener('pointerleave', () => { frame.classList.remove('is-looking'); rect = null; });
    addEventListener('scroll', () => { rect = null; }, { passive: true });
    img.draggable = false;
  });

  /* ------------------------------------------------ a drawing, full size */
  const viewer = $('.viewer');
  if (viewer) {
    const vImg = $('.viewer__img', viewer), vScroll = $('.viewer__scroll', viewer), vClose = $('.viewer__close', viewer);
    let opener = null;
    const close = () => {
      viewer.classList.remove('is-open');
      root.style.overflow = '';
      setTimeout(() => { viewer.hidden = true; vImg.src = ''; vImg.style.width = ''; }, reduce ? 0 : 240);
      if (opener) opener.focus({ preventScroll: true });
    };
    $$('[data-zoom]').forEach((btn) => btn.addEventListener('click', () => {
      opener = btn;
      vImg.src = btn.dataset.zoom;
      vImg.width = +btn.dataset.w; vImg.height = +btn.dataset.h;
      vImg.alt = $('img', btn).alt;
      viewer.classList.add('is-fit');
      viewer.hidden = false;
      root.style.overflow = 'hidden';
      requestAnimationFrame(() => viewer.classList.add('is-open'));
      vClose.focus({ preventScroll: true });
    }));
    // tap the drawing: from fit to full size, centred on the spot that was tapped
    vImg.addEventListener('click', (e) => {
      const r = vImg.getBoundingClientRect();
      const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
      const fit = viewer.classList.toggle('is-fit');
      if (!fit) {
        const w = +vImg.getAttribute('width');
        vImg.style.width = Math.round(innerWidth < 700 ? Math.min(w * 2, Math.max(w, innerWidth * 3)) : w) + 'px';
        requestAnimationFrame(() => {
          vScroll.scrollLeft = vImg.offsetLeft + fx * vImg.offsetWidth - vScroll.clientWidth / 2;
          vScroll.scrollTop = vImg.offsetTop + fy * vImg.offsetHeight - vScroll.clientHeight / 2;
        });
      } else vImg.style.width = '';
    });
    vClose.addEventListener('click', close);
    viewer.addEventListener('click', (e) => { if (e.target === vScroll) close(); });
    addEventListener('keydown', (e) => {
      if (viewer.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'Tab') { e.preventDefault(); vClose.focus(); }      // the close button is the only stop
    });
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
