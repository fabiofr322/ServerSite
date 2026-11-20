/* Only anonymous event categories and section names leave this browser. */
(() => {
 'use strict';
 if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true) return;
 const allowed = new Set(['visit', 'page_view', 'copy_ip', 'easter_started', 'crystal_found', 'easter_completed']);
 let session;
 try {
  session = JSON.parse(sessionStorage.getItem('fr32_visit'));
  if (!session || Date.now() - session.time > 30 * 60 * 1000) session = { id: crypto.randomUUID(), time: Date.now(), visited: false };
 } catch { session = { id: crypto.randomUUID(), time: Date.now(), visited: false }; }
 let unavailable = false;
 const sections = new Set(Array.from(document.querySelectorAll('main.container > section[id]'), node => node.id));
 function record(type, extra = {}) {
  if (unavailable || !allowed.has(type)) return;
  if (Date.now() - session.time > 30 * 60 * 1000) {
   session = { id: crypto.randomUUID(), time: Date.now(), visited: true };
   if (type !== 'visit') record('visit');
  }
  const section = document.body.dataset.destination;
  const event = { event_id: crypto.randomUUID(), session_id: session.id, event_type: type };
  if (sections.has(section)) event.section_id = section;
  if ([1, 2, 3].includes(extra.crystal_id)) event.crystal_id = extra.crystal_id;
  session.time = Date.now();
  try { sessionStorage.setItem('fr32_visit', JSON.stringify(session)); } catch { /* Storage is optional. */ }
  fetch('/api/analytics-events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(event), keepalive: true, credentials: 'omit' })
   .then(response => { if (response.status === 503 || response.status === 404) unavailable = true; }).catch(() => {});
 }
 document.addEventListener('DOMContentLoaded', () => {
  if (!session.visited) { session.visited = true; record('visit'); }
  record('page_view');
  document.addEventListener('site:navigate', () => record('page_view'));
  document.addEventListener('click', event => {
   if (event.target.closest('button[onclick*="copyIP("]')) record('copy_ip');
  });
  document.addEventListener('fr32:secret', event => record(event.detail.type, { crystal_id: event.detail.crystal_id }));
 });
})();
