import { h } from '../ui.js';
import { mascot } from '../mascot.js';

// Friendly empty state led by the axolotl.
export function emptyState(title, text, { pose = 'idle', size = 150, action } = {}) {
  return h('div', { class: 'card mascot-empty' },
    mascot({ size, pose }), h('h3', {}, title), text ? h('p', {}, text) : null, action || null);
}

// Replaces the plain skeleton while a whole page loads.
export const mascotLoader = () => h('div', { class: 'loader-mascot', role: 'status', 'aria-label': 'Carregando' }, mascot({ size: 110, pose: 'plain' }));

// Shared hero for inner pages: blurred screenshot behind a big title.
export function pageHero({ eyebrow, title, accent, lead, image, extra }) {
  return h('section', { class: 'page-hero' },
    h('div', { class: 'bg' }, h('img', { src: image, alt: '' })),
    h('div', { class: 'container' },
      h('span', { class: 'eyebrow fade-up' }, eyebrow),
      h('h1', { class: 'fade-up', style: '--d:100ms' }, title, ' ', accent ? h('span', { class: 'grad-text' }, accent) : null),
      lead ? h('p', { class: 'lead fade-up', style: '--d:200ms' }, lead) : null,
      extra ? h('div', { class: 'fade-up', style: '--d:300ms;margin-top:26px' }, extra) : null));
}

export function reveal(el, delay = 0, kind = '') {
  el.dataset.reveal = kind;
  if (delay) el.style.setProperty('--d', `${delay}ms`);
  return el;
}

// Segmented tabs with a sliding indicator.
export function segmented(items, { label, current, onSelect, key = (i) => i.id, text = (i) => i.label }) {
  const bar = h('span', { class: 'tab-indicator', 'aria-hidden': 'true' });
  const wrap = h('div', { class: 'tabs', role: 'group', 'aria-label': label }, bar);
  const buttons = items.map((item) => {
    const b = h('button', { class: 'tab', type: 'button', 'aria-pressed': 'false', dataset: { key: String(key(item)) } }, text(item));
    b.addEventListener('click', () => select(item));
    return b;
  });
  wrap.append(...buttons);
  const place = () => {
    const active = wrap.querySelector('[aria-pressed="true"]');
    if (!active) return;
    bar.style.width = `${active.offsetWidth}px`;
    bar.style.height = `${active.offsetHeight}px`;
    bar.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
  };
  function select(item) {
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.key === String(key(item)))));
    requestAnimationFrame(place);
    onSelect(item);
  }
  window.addEventListener('resize', () => wrap.isConnected && place());
  return { node: wrap, select: () => select(current) };
}
