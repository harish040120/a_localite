/* a_localite //  — small, dependency-free motion layer */
(() => {
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---------------------------------------------- page curtain (arrive) */
  const arriving = root.classList.contains('is-arriving');
  const start = () => root.classList.add('is-ready');
  const fontsReady = document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]) : Promise.resolve();

  fontsReady.then(() => {
    if (arriving) {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        root.classList.add('is-lifting');
        setTimeout(start, 260);
        setTimeout(() => root.classList.remove('is-arriving', 'is-lifting'), 1000);
      }));
    } else {
      start();
    }
  });

  /* ---------------------------------------------- page curtain (leave) */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-page]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname) return;  // same page: let the anchor scroll
    if (reduce) return;
    e.preventDefault();
    try { sessionStorage.setItem('al-nav', '1'); } catch (_) {}
    root.classList.add('is-leaving');
    setTimeout(() => { location.href = url.href; }, 720);
  });
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) root.classList.remove('is-leaving', 'is-arriving', 'is-lifting');
  });

  /* ---------------------------------------------- statement: words light up */
  const stmt = $('[data-words]');
  let words = [];
  if (stmt) {
    const html = stmt.innerHTML.trim();
    // keep <em> groups intact while wrapping each word
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    const out = [];
    tmp.childNodes.forEach((node) => {
      const isEm = node.nodeType === 1;
      const text = node.textContent;
      text.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { out.push(' '); return; }
        out.push(`<span class="w${isEm ? ' w-em' : ''}">${isEm ? `<em>${part}</em>` : part}</span>`);
      });
    });
    stmt.innerHTML = out.join('');
    words = $$('.w', stmt);
  }
  const stmtSection = stmt && stmt.closest('.statement');

  /* ---------------------------------------------- scroll-driven bits */
  const nav = $('.nav');
  const hero = $('.hero, .ahero');
  const progress = $('.progress');
  const listItems = $$('.about-list li');
  const portrait = $('.portrait');
  let ticking = false;

  function onScroll() {
    ticking = false;
    const y = window.scrollY;
    const vh = window.innerHeight;

    if (nav && hero) nav.classList.toggle('is-solid', y > hero.offsetHeight * 0.55);

    if (progress) {
      const max = document.documentElement.scrollHeight - vh;
      progress.style.setProperty('--sp', max > 0 ? (y / max).toFixed(4) : 0);
    }

    if (stmtSection && words.length && !reduce) {
      const r = stmtSection.getBoundingClientRect();
      const total = r.height - vh;
      const p = Math.min(1, Math.max(0, (-r.top + vh * 0.15) / (total * 0.85)));
      const lit = Math.round(p * words.length);
      words.forEach((w, i) => {
        w.classList.toggle('is-lit', i < lit);
        w.classList.toggle('is-dim', i >= lit && i < lit + 3);
      });
    }

    if (listItems.length && !reduce) {
      listItems.forEach((li) => {
        const r = li.getBoundingClientRect();
        li.classList.toggle('is-lit', r.top + r.height / 2 < vh * 0.62);
      });
    }

    if (portrait && !reduce) {
      const r = portrait.getBoundingClientRect();
      // 0 when the frame's top enters the bottom of the screen, 1 when its middle reaches 40%
      const p = Math.min(1, Math.max(0, (vh - r.top) / (vh - vh * 0.4 + r.height * 0.5)));
      portrait.style.setProperty('--p', (p * p * (3 - 2 * p)).toFixed(4));
    }
  }
  const requestTick = () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } };
  window.addEventListener('scroll', requestTick, { passive: true });
  window.addEventListener('resize', requestTick);
  onScroll();

  /* ---------------------------------------------- reveal once in view */
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target;
      el.classList.add(el.dataset.reveal === 'draw' ? 'is-drawn' : 'is-in');
      io.unobserve(el);
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 }) : null;

  $$('[data-reveal]').forEach((el) => {
    if (!io || reduce) el.classList.add(el.dataset.reveal === 'draw' ? 'is-drawn' : 'is-in');
    else io.observe(el);
  });

  /* ---------------------------------------------- lightbox */
  const box = $('.lightbox');
  if (box && typeof box.showModal === 'function') {
    const sheets = $$('.sheet');
    const img = $('img', box);
    const title = $('[data-lb-title]', box);
    const meta = $('[data-lb-meta]', box);
    const count = $('[data-lb-count]', box);
    let idx = 0;
    let lastFocus = null;

    const show = (i) => {
      idx = (i + sheets.length) % sheets.length;
      const s = sheets[idx];
      const im = $('img', s);
      img.src = im.currentSrc || im.src;
      img.alt = im.alt;
      title.textContent = s.dataset.title || '';
      meta.textContent = s.dataset.meta || '';
      count.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(sheets.length).padStart(2, '0')}`;
    };
    const open = (i) => {
      lastFocus = document.activeElement;
      show(i);
      box.showModal();
      requestAnimationFrame(() => box.classList.add('is-open'));
      document.body.style.overflow = 'hidden';
    };
    const close = () => {
      box.classList.remove('is-open');
      setTimeout(() => { box.close(); document.body.style.overflow = ''; lastFocus && lastFocus.focus(); }, reduce ? 0 : 220);
    };
    const step = (d) => {
      box.classList.remove('is-open');
      setTimeout(() => { show(idx + d); box.classList.add('is-open'); }, reduce ? 0 : 160);
    };

    sheets.forEach((s, i) => $('.sheet__open', s).addEventListener('click', () => open(i)));
    $('[data-lb-close]', box).addEventListener('click', close);
    $('[data-lb-prev]', box).addEventListener('click', () => step(-1));
    $('[data-lb-next]', box).addEventListener('click', () => step(1));
    box.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    box.addEventListener('click', (e) => { if (e.target === box || e.target.classList.contains('lightbox__stage') || e.target.classList.contains('lightbox__figure')) close(); });
    box.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    });
    // swipe
    let sx = 0, sy = 0, st = 0;
    box.addEventListener('touchstart', (e) => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; st = Date.now(); }, { passive: true });
    box.addEventListener('touchend', (e) => {
      const t = e.changedTouches[0];
      const dx = t.clientX - sx, dy = t.clientY - sy;
      const v = Math.abs(dx) / Math.max(1, Date.now() - st);
      if (Math.abs(dx) > Math.abs(dy) && (Math.abs(dx) > 60 || v > 0.4)) step(dx < 0 ? 1 : -1);
    }, { passive: true });
  }

  /* ---------------------------------------------- cursor */
  const cur = $('.cursor');
  if (cur && fine && !reduce) {
    const label = $('span', cur);
    let x = -100, y = -100, cx = -100, cy = -100;
    window.addEventListener('pointermove', (e) => { x = e.clientX; y = e.clientY; cur.classList.add('is-on'); }, { passive: true });
    document.addEventListener('pointerleave', () => cur.classList.remove('is-on'));
    const loop = () => {
      cx += (x - cx) * 0.2; cy += (y - cy) * 0.2;
      cur.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
      requestAnimationFrame(loop);
    };
    loop();
    document.addEventListener('pointerover', (e) => {
      const t = e.target.closest('[data-cursor]');
      cur.classList.toggle('is-big', !!t);
      if (t) label.textContent = t.dataset.cursor;
    });
  }

  /* ---------------------------------------------- year */
  $$('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });
})();
