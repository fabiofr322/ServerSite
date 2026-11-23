// Motion layer: smooth scroll, reveal-on-scroll, counters, tilt, pointer spotlight, particles.
// Everything degrades to static content when the user prefers reduced motion.
export const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fineHover = matchMedia('(hover: hover) and (pointer: fine)').matches;
const fmt = new Intl.NumberFormat('pt-BR');

let lenis = null;
let counterObserver = null;
const waitingCounters = new Set();

export async function initMotion() {
  const root = document.documentElement;

  // Scroll position as a CSS variable for parallax + header style.
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      root.style.setProperty('--sy', String(Math.round(window.scrollY)));
      document.querySelector('.site-header')?.classList.toggle('is-scrolled', window.scrollY > 24);
      ticking = false;
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Reveal-on-scroll. Everything here is synchronous (no network) so content can never be left hidden
  // by a slow or blocked CDN. The .motion-ready class is what actually hides un-revealed elements.
  const pending = new Set();
  const show = (el) => { el.classList.add('is-visible'); pending.delete(el); reveal.unobserve(el); };
  const reveal = new IntersectionObserver((entries) => {
    for (const entry of entries) if (entry.isIntersecting) show(entry.target);
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  // Catches elements an observer misses (fast jumps, hidden tabs, layout shifts).
  const sweep = () => {
    for (const el of pending) {
      if (!el.isConnected) { pending.delete(el); continue; }
      if (el.getBoundingClientRect().top < innerHeight * 0.92) show(el);
    }
  };
  window.addEventListener('scroll', () => requestAnimationFrame(sweep), { passive: true });
  window.addEventListener('resize', sweep, { passive: true });
  setInterval(() => { if (pending.size) sweep(); }, 600);

  counterObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      counterObserver.unobserve(entry.target);
      runCounter(entry.target);
    }
  }, { threshold: 0.2 });
  waitingCounters.forEach((el) => counterObserver.observe(el));
  waitingCounters.clear();

  const scan = (node) => {
    if (!(node instanceof Element)) return;
    const pick = (sel) => [...(node.matches(sel) ? [node] : []), ...node.querySelectorAll(sel)];
    pick('[data-reveal]:not(.is-visible)').forEach((el) => {
      if (reduceMotion) return el.classList.add('is-visible');
      pending.add(el);
      reveal.observe(el);
    });
  };
  scan(document.body);
  new MutationObserver((records) => records.forEach((r) => r.addedNodes.forEach(scan)))
    .observe(document.body, { childList: true, subtree: true });
  if (!reduceMotion) root.classList.add('motion-ready');

  if (fineHover && !reduceMotion) bindPointerEffects();

  // Smooth scrolling is a nicety: load it last and never wait on it for more than a few seconds.
  if (!reduceMotion) {
    try {
      const load = import('https://cdn.jsdelivr.net/npm/lenis@1.1.13/+esm');
      const { default: Lenis } = await Promise.race([load, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000))]);
      lenis = new Lenis({ duration: 1.1, smoothWheel: true });
      const raf = (time) => { lenis.raf(time); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    } catch {
      lenis = null; // native scroll is fine
    }
  }
}

export function scrollToTop() {
  if (lenis) lenis.scrollTo(0, { immediate: true });
  else window.scrollTo({ top: 0 });
}

// Pause smooth scrolling while a modal is open so the modal itself can scroll.
export function lockScroll(locked) {
  if (lenis) locked ? lenis.stop() : lenis.start();
  document.documentElement.style.overflow = locked ? 'hidden' : '';
}

function runCounter(el) {
  if (el.dataset.ran === '1') return;
  el.dataset.ran = '1';
  const target = Number(el.dataset.count) || 0;
  const suffix = el.dataset.suffix || '';
  if (reduceMotion || target === 0) { el.textContent = fmt.format(target) + suffix; return; }
  const start = performance.now();
  const duration = 1600;
  const tick = (now) => {
    const t = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(2, -10 * t);
    el.textContent = fmt.format(Math.round(target * (t === 1 ? 1 : eased))) + suffix;
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// Sets a counter value later (after data arrives) and animates it when it scrolls into view.
// A fallback guarantees the final number is shown even if the element is never intersected.
export function setCount(el, value, suffix = '') {
  el.dataset.suffix = suffix;
  el.dataset.count = String(value);
  delete el.dataset.ran;
  const r = el.getBoundingClientRect();
  if (r.top < innerHeight && r.bottom > 0) runCounter(el);
  else if (counterObserver) counterObserver.observe(el);
  else waitingCounters.add(el);
  setTimeout(() => {
    if (el.isConnected && el.dataset.ran !== '1') { el.dataset.ran = '1'; el.textContent = fmt.format(Number(el.dataset.count) || 0) + (el.dataset.suffix || ''); }
  }, 12000);
}

function bindPointerEffects() {
  document.addEventListener('pointermove', (e) => {
    const spot = e.target.closest?.('.spot');
    if (spot) {
      const r = spot.getBoundingClientRect();
      spot.style.setProperty('--mx', `${e.clientX - r.left}px`);
      spot.style.setProperty('--my', `${e.clientY - r.top}px`);
    }
    const tilt = e.target.closest?.('[data-tilt]');
    if (tilt) {
      const r = tilt.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      const max = Number(tilt.dataset.tilt) || 8;
      tilt.classList.add('is-tilting');
      tilt.style.setProperty('--rx', `${(-py * max).toFixed(2)}deg`);
      tilt.style.setProperty('--ry', `${(px * max).toFixed(2)}deg`);
    }
  }, { passive: true });
  document.addEventListener('pointerout', (e) => {
    const tilt = e.target.closest?.('[data-tilt]');
    if (tilt && !tilt.contains(e.relatedTarget)) {
      tilt.classList.remove('is-tilting');
      tilt.style.setProperty('--rx', '0deg');
      tilt.style.setProperty('--ry', '0deg');
    }
  });
}

// Floating embers / fireflies. Stops by itself when the canvas leaves the page.
export function particles(canvas) {
  if (reduceMotion) return;
  const ctx = canvas.getContext('2d');
  const colors = ['255,79,163', '245,196,81', '168,85,247', '251,134,202', '255,255,255'];
  let w = 0; let h = 0; let dots = [];
  let visible = true;
  const dpr = Math.min(devicePixelRatio || 1, 2);

  const resize = () => {
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(70, Math.round((w * h) / 22000));
    dots = Array.from({ length: count }, () => spawn(true));
  };
  const spawn = (anywhere) => ({
    x: Math.random() * w,
    y: anywhere ? Math.random() * h : h + 10,
    r: Math.random() * 2.2 + 0.6,
    vy: -(Math.random() * 0.35 + 0.12),
    vx: (Math.random() - 0.5) * 0.2,
    phase: Math.random() * Math.PI * 2,
    c: colors[Math.floor(Math.random() * colors.length)]
  });

  const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
  io.observe(canvas);
  const onResize = () => resize();
  window.addEventListener('resize', onResize);
  resize();

  const frame = (t) => {
    if (!canvas.isConnected) { io.disconnect(); window.removeEventListener('resize', onResize); return; }
    requestAnimationFrame(frame);
    if (!visible) return;
    ctx.clearRect(0, 0, w, h);
    for (const d of dots) {
      d.y += d.vy; d.x += d.vx + Math.sin(t / 1400 + d.phase) * 0.15;
      if (d.y < -10) Object.assign(d, spawn(false));
      const alpha = 0.35 + Math.sin(t / 600 + d.phase) * 0.3;
      const g = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r * 5);
      g.addColorStop(0, `rgba(${d.c},${alpha})`);
      g.addColorStop(1, `rgba(${d.c},0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 5, 0, Math.PI * 2); ctx.fill();
    }
  };
  requestAnimationFrame(frame);
}

// Sliding pill behind the active tab.
export function moveIndicator(tabs) {
  const active = tabs.querySelector('[aria-pressed="true"]');
  const bar = tabs.querySelector('.tab-indicator');
  if (!active || !bar) return;
  bar.style.width = `${active.offsetWidth}px`;
  bar.style.height = `${active.offsetHeight}px`;
  bar.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
}
