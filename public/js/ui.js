// DOM helpers. Always use textContent (never innerHTML) for data coming from the database.
export function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === false || value == null) continue;
    if (key === 'class') node.className = value;
    // CSSOM instead of the style attribute, which the CSP (no 'unsafe-inline') would block.
    else if (key === 'style') node.style.cssText = value;
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  append(node, children);
  return node;
}

function append(node, children) {
  for (const child of children.flat(Infinity)) {
    if (child == null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

export function mount(root, ...nodes) {
  root.replaceChildren();
  append(root, nodes);
}

export const loading = (label = 'Carregando...') => h('div', { class: 'loading' }, label);
export const empty = (label) => h('div', { class: 'empty' }, label);
export const notice = (message, kind = '') => h('div', { class: `notice ${kind}`, role: kind === 'error' ? 'alert' : 'status' }, message);

export const fmt = new Intl.NumberFormat('pt-BR');
export const number = (n) => fmt.format(Number(n) || 0);

export function duration(seconds) {
  const s = Number(seconds) || 0;
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  return hours ? `${number(hours)}h ${minutes}min` : `${minutes}min`;
}

export function date(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

export function relative(value) {
  if (!value) return '—';
  const diff = (Date.now() - new Date(value).getTime()) / 1000;
  if (diff < 60) return 'agora';
  if (diff < 3600) return `${Math.floor(diff / 60)} min atras`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h atras`;
  return `${Math.floor(diff / 86400)} d atras`;
}

// Only allow https images or site-relative paths in <img src>.
// Local originals are big PNGs, so they map to the WebP copies made by tools/optimize-images.py.
export function safeImage(url, size = 1600) {
  const value = String(url || '');
  if (/^https:\/\//i.test(value)) return normalizeSkinUrl(value);
  if (/^(Images|eventos)\/.+\.(png|jpe?g)$/i.test(value)) {
    return `/img/${size}/${value.replace(/\.(png|jpe?g)$/i, '.webp')}`.split('/').map(encodeURIComponent).join('/');
  }
  if (/^(Images|icon|eventos)\//.test(value)) return `/${value}`;
  return '';
}

// Skin images come from minotar.net (it shows the real skins). If it ever fails for an image, main.js
// retries once with mc-heads.net. Accepts a Minecraft name or a UUID.
const SKIN_HOST = 'https://minotar.net';
export const head = (who, size = 96) => `${SKIN_HOST}/helm/${encodeURIComponent(who)}/${size}.png`;
export const body = (who, size = 240) => `${SKIN_HOST}/armor/body/${encodeURIComponent(who)}/${size}.png`;

// mc-heads.net URLs saved in the database (e.g. VIP product images) are converted to the same source.
export function normalizeSkinUrl(url) {
  const m = String(url).match(/^https:\/\/mc-heads\.net\/(avatar|head|body|player)\/([^/?#]+)(?:\/(\d+))?/i);
  if (!m) return url;
  const who = decodeURIComponent(m[2]);
  return /^(body|player)$/i.test(m[1]) ? body(who, m[3] || 240) : head(who, m[3] || 96);
}

export function toast(message) {
  document.querySelector('.toast')?.remove();
  const node = h('div', { class: 'toast', role: 'status' }, message);
  document.body.append(node);
  setTimeout(() => node.remove(), 2500);
  return node;
}

export async function copyText(text, button) {
  try {
    await navigator.clipboard.writeText(text);
    toast(`Copiado: ${text}`);
    if (button) {
      button.classList.add('is-copied');
      setTimeout(() => button.classList.remove('is-copied'), 1600);
    }
  } catch {
    window.prompt('Copie manualmente:', text);
  }
}
