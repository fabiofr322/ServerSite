import { route, start, parseHash } from './router.js';
import { needsChallenge } from './mfa.js';
import { supabase } from './supabase.js';
import { h } from './ui.js';
import { icon } from './icons.js';
import { emptyState } from './pages/common.js';
import { initMotion } from './motion.js';
import { mascot } from './mascot.js';
import { renderHome } from './pages/home.js';
import { renderGallery } from './pages/gallery.js';
import { renderPlayers } from './pages/players.js';
import { renderRankings } from './pages/rankings.js';
import { renderVip } from './pages/vip.js';
import { renderAccount } from './pages/account.js';
import { renderRules, renderTeam, renderVote, renderNews } from './pages/info.js';
import { SERVER } from './config.js';
import { copyText } from './ui.js';

// Local photos are served only as optimized WebP copies (/img/640|1600/...); the original PNGs live in
// source-images/ and are NOT published. If a copy is missing, fade the broken image out instead of showing an icon.
document.addEventListener('error', (event) => {
  const img = event.target;
  if (!(img instanceof HTMLImageElement)) return;
  // Skins: minotar.net failed -> try mc-heads.net once with the same name and size.
  const skin = img.src.match(/^https:\/\/minotar\.net\/(helm|armor\/body)\/([^/]+)\/(\d+)\.png/);
  if (skin && !img.dataset.skinFallback) {
    img.dataset.skinFallback = '1';
    img.src = `https://mc-heads.net/${skin[1] === 'helm' ? 'avatar' : 'body'}/${skin[2]}/${skin[3]}`;
    return;
  }
  if (/\/img\/(?:640|1600)\//.test(img.src)) img.style.visibility = 'hidden';
}, true);

const root = document.getElementById('app');
const header = document.querySelector('.site-header');
const nav = document.getElementById('nav');
const toggle = document.getElementById('nav-toggle');

route('', renderHome);
route('galeria', renderGallery);
route('jogadores', renderPlayers);
route('jogador', renderPlayers);
route('rankings', renderRankings);
route('vip', renderVip);
route('conta', renderAccount);
route('regras', renderRules);
route('equipe', renderTeam);
route('votar', renderVote);
route('novidades', renderNews);
route('404', (el) => el.replaceChildren(h('section', { class: 'page' }, h('div', { class: 'container' },
  emptyState('Página não encontrada', 'O axolote procurou em todo canto e não achou essa página.',
    { size: 200, action: h('a', { class: 'btn btn-primary', style: 'margin-top:14px', href: '#/' }, 'Voltar ao início') })))));

// Mobile menu
const setMenu = (open) => {
  nav.classList.toggle('is-open', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.replaceChildren(icon(open ? 'x' : 'menu'));
  toggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
};
toggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
nav.addEventListener('click', (e) => e.target.closest('a') && setMenu(false));
document.addEventListener('keydown', (e) => e.key === 'Escape' && setMenu(false));
setMenu(false);

function onRoute(name) {
  const active = name === 'jogador' ? 'jogadores' : name;
  nav.querySelectorAll('a').forEach((a) => {
    if (a.dataset.route === active) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  const inMore = ['novidades', 'regras', 'equipe', 'votar'].includes(active);
  moreBtn.classList.toggle('is-active', inMore);
  // The home hero sits under a transparent header; every other page gets the solid one.
  header.classList.toggle('is-solid', name !== '');
  guardMfa(); // on every page change: a password-only session of a 2FA account goes back to the code screen
}

function markAccount(session) {
  document.getElementById('nav-account').textContent = session ? 'Minha conta' : 'Entrar';
}

// A password-only session whose account has 2FA must finish the code step: send the visitor to it.
// (The database already refuses their writes; this is just the friendly part.)
async function guardMfa() {
  if (parseHash().name !== 'conta' && await needsChallenge()) location.hash = '#/conta';
}

supabase.auth.getSession().then(({ data }) => { markAccount(data.session); if (data.session) guardMfa(); });
supabase.auth.onAuthStateChange((event, session) => {
  markAccount(session);
  if (event === 'SIGNED_IN' && session) setTimeout(guardMfa, 0); // not inside the callback: avoids a supabase-js deadlock
});

// "Comunidade" dropdown (click/keyboard friendly; hover handled in CSS)
const more = document.getElementById('nav-more');
const moreBtn = document.getElementById('nav-more-btn');
const setMore = (open) => { more.classList.toggle('is-open', open); moreBtn.setAttribute('aria-expanded', String(open)); };
moreBtn.addEventListener('click', () => setMore(!more.classList.contains('is-open')));
document.addEventListener('click', (e) => { if (!more.contains(e.target)) setMore(false); });
document.addEventListener('keydown', (e) => e.key === 'Escape' && setMore(false));
more.addEventListener('click', (e) => e.target.closest('.nav-more-menu a') && setMore(false));

// Persistent "copy IP" button in the header
const ipPill = document.getElementById('ip-pill');
ipPill.querySelector('.ip-pill-copy').append(icon('copy'));
ipPill.addEventListener('click', () => copyText(SERVER.javaIp, ipPill));

document.getElementById('footer-mascot').append(mascot({ size: 84, pose: 'plain' }));
initMotion();
start(root, onRoute);
