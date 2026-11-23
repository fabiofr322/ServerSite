// 3D Minecraft skin viewer (skinview3d / three.js, MIT) with progressive enhancement:
//  - the flat skin image is shown first (and stays if WebGL or the library is unavailable);
//  - the 3D model is created only while the element is on screen, and destroyed when it leaves, so many
//    viewers on one page never exceed the browser's WebGL context limit (about 16);
//  - it spins slowly, breathes (idle), walks while hovered, and can be dragged to rotate (mouse only,
//    so touch scrolling keeps working).
import { h } from './ui.js';
import { reduceMotion } from './motion.js';

const LIB = 'https://cdn.jsdelivr.net/npm/skinview3d@3.4.2/+esm';
const SKIN = (who) => `https://minotar.net/skin/${encodeURIComponent(who)}`; // original Mojang skin PNG (CORS enabled)
const MAX_ACTIVE = 8;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

let libPromise = null;
const loadLib = () => (libPromise ||= import(LIB).catch((error) => { libPromise = null; throw error; }));
let active = 0;

// Premium accounts have version-4 UUIDs (the skin can be found by UUID); offline-mode UUIDs are version 3,
// so for those the name is the better key.
export const skinKey = (name, uuid) => (/^[0-9a-f]{8}-[0-9a-f]{4}-4/i.test(uuid || '') ? uuid : name);

const observer = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    const viewer = entry.target._skin3d;
    if (!viewer) continue;
    viewer.visible = entry.isIntersecting;
    if (entry.isIntersecting) viewer.start(); else viewer.stop();
  }
}, { rootMargin: '150px' });

/**
 * @param {object} o
 * @param {string} o.who       Minecraft name or UUID used to fetch the skin
 * @param {number} o.width
 * @param {number} o.height
 * @param {Element} [o.fallback] flat image shown until (or instead of) the 3D model
 * @param {string} [o.className]
 */
export function skin3d({ who, width = 200, height = 260, fallback = null, className = '' }) {
  const box = h('div', { class: `skin3d ${className}`.trim(), style: `width:${width}px;height:${height}px` }, fallback);
  const state = { viewer: null, canvas: null, loading: false, visible: false, lib: null };

  state.start = async () => {
    if (state.viewer || state.loading || active >= MAX_ACTIVE || !state.visible) return;
    state.loading = true;
    try {
      const lib = await loadLib();
      if (!box.isConnected || !state.visible || state.viewer) return;
      const canvas = document.createElement('canvas');
      canvas.className = 'skin3d-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      const viewer = new lib.SkinViewer({ canvas, width, height });
      await viewer.loadSkin(SKIN(who), { model: 'auto-detect' });
      if (!box.isConnected || !state.visible) { viewer.dispose(); return; }
      viewer.fov = 38;
      viewer.zoom = 0.92;
      viewer.autoRotate = !reduceMotion;
      viewer.autoRotateSpeed = 0.7;
      viewer.animation = reduceMotion ? null : new lib.IdleAnimation();
      viewer.controls.enableZoom = false;
      viewer.controls.enablePan = false;
      viewer.controls.enableRotate = finePointer; // on touch screens the page must keep scrolling
      state.lib = lib;
      state.viewer = viewer;
      state.canvas = canvas;
      active += 1;
      box.append(canvas);
      if (fallback) fallback.style.visibility = 'hidden';
    } catch {
      // WebGL or the library is unavailable, or the skin could not be loaded: keep the flat image.
    } finally {
      state.loading = false;
    }
  };

  state.stop = () => {
    if (!state.viewer) return;
    state.viewer.dispose();
    state.canvas.remove();
    state.viewer = null;
    state.canvas = null;
    active -= 1;
    if (fallback) fallback.style.visibility = '';
  };

  if (!reduceMotion) {
    box.addEventListener('pointerenter', () => { if (state.viewer) state.viewer.animation = new state.lib.WalkingAnimation(); });
    box.addEventListener('pointerleave', () => { if (state.viewer) state.viewer.animation = new state.lib.IdleAnimation(); });
  }

  box._skin3d = state;
  observer.observe(box);
  return box;
}
