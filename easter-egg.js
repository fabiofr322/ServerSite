(() => {
 'use strict';
 document.addEventListener('DOMContentLoaded', () => {
  const key = 'fr32_amethyst_hunt_v1';
  let state = { started: false, found: [] };
  try {
   const saved = JSON.parse(localStorage.getItem(key));
   if (saved?.started === true && Array.isArray(saved.found)) state = { started: true, found: [...new Set(saved.found.filter(id => [1, 2, 3].includes(id)))] };
  } catch { /* The challenge still works without storage. */ }
  const dialog = document.createElement('dialog');
  dialog.id = 'huntDialog'; dialog.className = 'hunt-dialog'; dialog.setAttribute('aria-labelledby', 'huntTitle');
  dialog.innerHTML = `<button class="hunt-close" type="button" aria-label="Fechar segredo">×</button><span class="hunt-eyebrow">UMA DESCOBERTA FR32</span><div class="hunt-emblem" aria-hidden="true">✦</div><h2 id="huntTitle">O segredo da ametista</h2><div id="huntIntro"><p>O axolote guardou três cristais pelo site. Explore o início, a comunidade e a galeria para encontrá-los.</p><button id="huntStart" type="button" class="hunt-primary">Aceitar o desafio</button></div><div id="huntProgress" hidden><p>Uma aventura entre blocos e histórias.</p><ol><li>Início: onde tudo começa.</li><li>Comunidade: quem constrói esse mundo.</li><li>Galeria: memórias que merecem brilhar.</li></ol><p id="huntCount" role="status" aria-live="polite"></p><button class="hunt-primary hunt-continue" type="button">Continuar explorando</button></div><div id="huntReward" hidden><span class="hunt-achievement">CONQUISTA DESBLOQUEADA</span><h3>Guardião da Ametista</h3><p>Você encontrou os três cristais. O maior segredo do FR32 é quem faz parte dele: você.</p><p class="hunt-local">Conquista salva neste navegador. Obrigado por explorar nosso mundo.</p><button class="hunt-primary hunt-continue" type="button">Voltar à aventura</button></div>`;
  document.body.append(dialog);
  const tracker = document.createElement('button');
  tracker.type = 'button'; tracker.className = 'hunt-tracker'; tracker.hidden = true;
  document.body.append(tracker);
  let opener;
  function open() { opener = document.activeElement; render(); if (!dialog.open) dialog.showModal(); }
  function close() { dialog.close(); }
  dialog.addEventListener('close', () => opener?.focus());
  dialog.querySelector('.hunt-close').addEventListener('click', close);
  dialog.querySelectorAll('.hunt-continue').forEach(button => button.addEventListener('click', close));
  dialog.addEventListener('click', event => {
   const rect = dialog.getBoundingClientRect();
   if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) close();
  });
  const crystals = [
   { id: 1, section: 'home', label: 'Cristal do início' },
   { id: 2, section: 'comunidade', label: 'Cristal da comunidade' },
   { id: 3, section: 'galeria', label: 'Cristal das memórias' }
  ].map(item => {
   const button = document.createElement('button');
   button.type = 'button'; button.className = 'hunt-crystal'; button.dataset.huntCrystal = item.id;
   button.setAttribute('aria-label', item.label); button.setAttribute('aria-pressed', 'false');
   button.innerHTML = '<span aria-hidden="true">✦</span>';
   document.getElementById(item.section).append(button);
   button.addEventListener('click', () => {
    if (!state.started || state.found.includes(item.id)) return;
    state.found.push(item.id); save(); render(); emit('crystal_found', item.id);
    if (state.found.length === 3) { emit('easter_completed'); open(); }
    else window.showToast?.(`Cristal encontrado! ${state.found.length} de 3 ametistas.`);
   });
   return button;
  });
  function emit(type, crystal_id) { document.dispatchEvent(new CustomEvent('fr32:secret', { detail: { type, crystal_id } })); }
  function save() { try { localStorage.setItem(key, JSON.stringify(state)); } catch { /* Local-only, best effort. */ } }
  function render() {
   const complete = state.found.length === 3;
   dialog.querySelector('#huntIntro').hidden = state.started;
   dialog.querySelector('#huntProgress').hidden = !state.started || complete;
   dialog.querySelector('#huntReward').hidden = !complete;
   dialog.querySelector('#huntCount').textContent = `${state.found.length} de 3 cristais encontrados`;
   tracker.hidden = !state.started || complete;
   tracker.textContent = `✦ ${state.found.length}/3 · Ametistas`;
   tracker.setAttribute('aria-label', `Ver pistas do desafio: ${state.found.length} de 3 cristais`);
   crystals.forEach(button => {
    button.hidden = !state.started;
    const found = state.found.includes(Number(button.dataset.huntCrystal));
    button.setAttribute('aria-pressed', String(found));
    button.classList.toggle('is-found', found);
   });
  }
  dialog.querySelector('#huntStart').addEventListener('click', () => { state.started = true; save(); render(); emit('easter_started'); close(); });
  tracker.addEventListener('click', open);
  document.getElementById('mascotTrigger').addEventListener('click', open);
  render();
 });
})();
