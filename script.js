/* F L Ross Insurance Brokers: page motion.
   The site works without this file; it only adds the animation. */
(() => {
  'use strict';

  const root = document.documentElement;
  const motionOK = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const introDelay = root.classList.contains('no-intro') || !document.querySelector('.intro') ? 0 : 1700;

  /* ---- Small facts kept up to date ---- */

  $$('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });

  // Whole years since incorporation on 28 October 1968
  const now = new Date();
  let years = now.getFullYear() - 1968;
  if (now.getMonth() < 9 || (now.getMonth() === 9 && now.getDate() < 28)) years -= 1;
  $$('[data-years]').forEach((el) => {
    el.textContent = years;
    el.dataset.count = years;
  });

  /* ---- Header: line appears once you scroll, current section is underlined ---- */

  const bar = document.querySelector('.bar');
  const onScrollBar = () => { if (bar) bar.classList.toggle('is-scrolled', window.scrollY > 8); };
  onScrollBar();
  window.addEventListener('scroll', onScrollBar, { passive: true });

  const links = $$('.bar__link[href^="#"]');
  if (links.length && 'IntersectionObserver' in window) {
    const byId = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const link = byId.get(entry.target.id);
        if (link && entry.isIntersecting) {
          links.forEach((a) => a.classList.remove('is-current'));
          link.classList.add('is-current');
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    byId.forEach((_, id) => {
      const section = document.getElementById(id);
      if (section) spy.observe(section);
    });
  }

  if (!motionOK || !('IntersectionObserver' in window)) {
    root.classList.remove('js');   // show everything, no animation
    return;
  }

  /* ---- Counting numbers ---- */

  function countUp(el) {
    const to = Number(el.dataset.count);
    const from = Number(el.dataset.from || 0);
    const duration = 1900;
    const start = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - p, 4);
      el.textContent = Math.round(from + (to - from) * eased);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // Digits spin, then settle into place from left to right
  function rollDigits(el) {
    const target = el.dataset.roll;
    const duration = 2000;
    const start = performance.now();
    let last = 0;
    const step = (t) => {
      const p = Math.min(1, (t - start) / duration);
      if (p >= 1) { el.textContent = target; return; }
      if (t - last > 45) {
        last = t;
        const settled = Math.floor(p * target.length);
        let out = target.slice(0, settled);
        for (let i = settled; i < target.length; i += 1) out += Math.floor(Math.random() * 10);
        el.textContent = out;
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ---- Split a sentence into words so it can appear word by word ---- */

  function splitWords(el) {
    let index = 0;
    const walk = (node) => {
      Array.from(node.childNodes).forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const span = document.createElement('span');
            span.className = 'wd';
            span.style.setProperty('--i', index);
            index += 1;
            span.textContent = part;
            frag.appendChild(span);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          walk(child);
        }
      });
    };
    walk(el);
  }
  $$('[data-split]').forEach(splitWords);

  /* ---- Reveal things as they scroll into view ---- */

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      el.classList.add('in');
      io.unobserve(el);
      if (el.hasAttribute('data-count')) countUp(el);
      if (el.hasAttribute('data-roll')) rollDigits(el);
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0 });

  // Wait for the logo reveal to lift before anything starts
  window.setTimeout(() => {
    $$('[data-reveal], .deal, [data-curtain], [data-wipe], [data-count], [data-roll]').forEach((el) => io.observe(el));
  }, introDelay);

  /* ---- 3D tilt cards (mouse only) ---- */

  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    $$('[data-tilt]').forEach((card) => {
      let frame = 0;
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        card.classList.add('is-tilting');
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          card.style.setProperty('--ry', `${((x - 0.5) * 16).toFixed(2)}deg`);
          card.style.setProperty('--rx', `${((0.5 - y) * 14).toFixed(2)}deg`);
          card.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
          card.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
        });
      });
      card.addEventListener('pointerleave', () => {
        cancelAnimationFrame(frame);
        card.classList.remove('is-tilting');
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
      });
    });
  }

  /* ---- Parallax: decorative layers drift at different speeds ---- */

  const layers = $$('[data-parallax]').map((el) => ({
    el,
    speed: Number(el.dataset.parallax),
    host: el.closest('section') || el.parentElement,
  }));
  let ticking = false;
  const updateParallax = () => {
    ticking = false;
    const vh = window.innerHeight;
    layers.forEach(({ el, speed, host }) => {
      const r = host.getBoundingClientRect();
      if (r.bottom < -300 || r.top > vh + 300) return;
      const offset = (r.top + r.height / 2 - vh / 2) * speed;
      el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
    });
  };
  const requestParallax = () => {
    if (!ticking) { ticking = true; requestAnimationFrame(updateParallax); }
  };
  if (layers.length) {
    updateParallax();
    window.addEventListener('scroll', requestParallax, { passive: true });
    window.addEventListener('resize', requestParallax);
  }

  /* ---- Floating gold dust ---- */

  function startDust(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const host = canvas.closest('section') || canvas.parentElement;
    const density = Number(canvas.dataset.density || 0.00005);
    let w = 0;
    let h = 0;
    let parts = [];
    let frame = 0;
    let running = false;
    let mx = -9999;
    let my = -9999;

    const make = (anywhere) => ({
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : h + 8,
      r: 0.5 + Math.random() * 1.4,
      vy: 0.06 + Math.random() * 0.2,
      vx: (Math.random() - 0.5) * 0.1,
      a: 0.15 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
    });

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(70, Math.max(14, w * h * density)));
      parts = Array.from({ length: n }, () => make(true));
    };

    const tick = (t) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#c9a961';
      for (const p of parts) {
        p.y -= p.vy;
        p.x += p.vx + Math.sin(t / 2600 + p.phase) * 0.07;
        const dx = p.x - mx;
        const dy = p.y - my;
        const d2 = dx * dx + dy * dy;
        if (d2 < 16900) {                     // gently drift away from the pointer
          const d = Math.sqrt(d2) || 1;
          const push = (1 - d2 / 16900) * 0.5;
          p.x += (dx / d) * push;
          p.y += (dy / d) * push;
        }
        if (p.y < -8 || p.x < -8 || p.x > w + 8) Object.assign(p, make(false));
        ctx.globalAlpha = p.a * (0.7 + 0.3 * Math.sin(t / 950 + p.phase));
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (running) frame = requestAnimationFrame(tick);
    };

    host.addEventListener('pointermove', (e) => {
      const rect = canvas.getBoundingClientRect();
      mx = e.clientX - rect.left;
      my = e.clientY - rect.top;
    });
    host.addEventListener('pointerleave', () => { mx = -9999; my = -9999; });

    resize();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
    else window.addEventListener('resize', resize);

    // Only animate while the canvas is on screen
    new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && !running) {
          running = true;
          frame = requestAnimationFrame(tick);
        } else if (!entry.isIntersecting && running) {
          running = false;
          cancelAnimationFrame(frame);
        }
      });
    }).observe(canvas);
  }
  $$('canvas.dust').forEach(startDust);
})();
