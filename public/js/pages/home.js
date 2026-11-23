import { supabase, must } from '../supabase.js';
import { SERVER } from '../config.js';
import { h, mount, copyText, date, safeImage, head } from '../ui.js';
import { icon } from '../icons.js';
import { particles, setCount } from '../motion.js';
import { mascot } from '../mascot.js';

const HERO_IMAGE = '/img/1600/Images/7_Temporada/iamgem_fundo.webp';
const BENTO_IMAGE = '/img/1600/Images/7_Temporada/vila_grega_kell_fabio.webp';
const CTA_IMAGE = '/img/1600/eventos/medieval/Castelo_Master.webp';

const reveal = (el, delay = 0, kind = '') => {
  el.dataset.reveal = kind;
  if (delay) el.style.setProperty('--d', `${delay}ms`);
  return el;
};

export async function renderHome(root) {
  const canvas = h('canvas', { 'aria-hidden': 'true' });
  const status = statusCard();
  const counters = {
    seasons: h('b', {}, '0'), photos: h('b', {}, '0'), veterans: h('b', {}, '0'), players: h('b', {}, '0')
  };
  const marqueeA = h('div', { class: 'marquee' });
  const marqueeB = h('div', { class: 'marquee reverse' });
  const news = h('div', { class: 'news' }, h('div', { class: 'skeleton' }), h('div', { class: 'skeleton' }));
  const veterans = h('div', { class: 'veterans' });

  mount(root,
    // ---------------------------------------------------------------- hero
    h('section', { class: 'hero' },
      h('div', { class: 'hero-bg' }, h('img', { src: HERO_IMAGE, alt: '', fetchpriority: 'high' })),
      h('div', { class: 'hero-shade' }),
      canvas,
      h('div', { class: 'container hero-inner' },
        h('div', {},
          h('span', { class: 'chip fade-up', style: '--d:100ms' }, h('span', { class: 'dot on' }), 'Temporada 10 em criação', h('b', {}, '· Java + Bedrock')),
          h('h1', {},
            h('span', { class: 'line' }, h('span', { class: 'grad-text', style: '--d:150ms' }, 'FR32')),
            h('span', { class: 'line' }, h('span', { style: '--d:300ms' }, 'SURVIVAL'))),
          h('p', { class: 'lead fade-up', style: '--d:500ms' },
            'Construa sua base, forme um clan, domine a economia e entre para os rankings. Um survival 1.21+ com comunidade de verdade.'),
          h('div', { class: 'hero-actions fade-up', style: '--d:650ms' },
            copyButton('btn btn-primary btn-lg ip-btn', SERVER.javaIp),
            h('a', { class: 'btn btn-lg', href: SERVER.discord, target: '_blank', rel: 'noopener' }, icon('message'), 'Entrar no Discord'))),
        h('div', { class: 'hero-side fade-up', style: '--d:800ms' }, h('div', { class: 'hero-mascot' }, mascot({ size: 300 })), status.node)),
      h('div', { class: 'scroll-cue', 'aria-hidden': 'true' }, h('i'), 'Role')),

    // ---------------------------------------------------------------- counters
    h('div', { class: 'container' },
      reveal(h('div', { class: 'stats-strip' },
        h('div', {}, counters.seasons, h('span', {}, icon('calendar'), 'temporadas')),
        h('div', {}, counters.photos, h('span', {}, icon('image'), 'fotos na galeria')),
        h('div', {}, counters.players, h('span', {}, icon('users'), 'jogadores registrados')),
        h('div', {}, counters.veterans, h('span', {}, icon('crown'), 'veteranos no mural'))))),

    // ---------------------------------------------------------------- features
    h('section', { class: 'section' },
      h('div', { class: 'container' },
        reveal(h('div', { class: 'section-head' },
          h('div', {}, h('span', { class: 'eyebrow' }, 'O servidor'), h('h2', {}, 'Tudo que um survival ', h('span', { class: 'grad-text' }, 'precisa ter'))),
          h('p', {}, 'Sem pay-to-win, sem mapa vazio. Cada temporada começa do zero e cada jogador deixa sua marca.'))),
        h('div', { class: 'bento' },
          reveal(h('article', { class: 'card spot b-1' },
            h('div', { class: 'media' }, h('img', { src: BENTO_IMAGE, alt: '', loading: 'lazy' })),
            h('span', { class: 'badge ok', style: 'align-self:flex-start;margin-bottom:auto' }, icon('sparkles'), 'Construções da comunidade'),
            h('h3', { style: 'font-size:clamp(1.4rem,3vw,2.2rem)' }, 'Vilas, castelos e templos feitos pelos jogadores'),
            h('p', {}, 'Cada temporada vira história. Os melhores projetos ficam guardados na galeria.'),
            h('a', { class: 'btn', href: '#/galeria', style: 'align-self:flex-start;margin-top:18px' }, 'Ver galeria', icon('arrow')))),
          feature('b-2', 'coins', 'amber', 'Economia viva', 'Loja de jogadores, trocas e um mercado que muda a cada temporada.', 80),
          feature('b-3', 'swords', 'pink', 'Clans e PvP', 'Monte seu clan, defenda seu território e dispute o topo.', 160),
          feature('b-4', 'trophy', 'sky', 'Rankings ao vivo', 'Kills, mineração, construção e tempo de jogo, atualizados pelo servidor.', 80),
          feature('b-5', 'calendar', '', 'Temporadas', 'Recomeço periódico com novidades e premiação para os destaques.', 160),
          feature('b-6', 'zap', 'amber', 'Eventos', 'Eventos temáticos, bosses e desafios organizados pela staff.', 240)))),

    // ---------------------------------------------------------------- how to join
    h('section', { class: 'section', style: 'padding-top:0' },
      h('div', { class: 'container' },
        reveal(h('div', { class: 'section-head' },
          h('div', {}, h('span', { class: 'eyebrow' }, 'Como entrar'), h('h2', {}, 'Em menos de ', h('span', { class: 'warm-text' }, 'um minuto'))))),
        h('div', { class: 'steps' },
          step('Abra o Minecraft', 'Java 1.21.1 ou superior, ou Bedrock na última versão (celular, console ou PC).', 0),
          step('Adicione o servidor', 'Em Multiplayer (Java) ou Servidores (Bedrock), clique em Adicionar servidor.', 100),
          step('Cole o IP e jogue', 'Use os dados abaixo. Java e Bedrock jogam juntos no mesmo mundo.', 200)),
        h('div', { class: 'connect' },
          reveal(h('div', { class: 'card spot' },
            h('div', { class: 'connect-title' }, h('span', { class: 'feature-icon', style: 'margin:0' }, icon('monitor')), h('div', {}, h('h3', { style: 'margin:0' }, 'Java Edition'), h('small', { class: 'muted' }, 'PC · 1.21.1+'))),
            copyField('IP', SERVER.javaIp)), 0, 'left'),
          reveal(h('div', { class: 'card spot' },
            h('div', { class: 'connect-title' }, h('span', { class: 'feature-icon pink', style: 'margin:0' }, icon('phone')), h('div', {}, h('h3', { style: 'margin:0' }, 'Bedrock Edition'), h('small', { class: 'muted' }, 'Celular, console e Windows'))),
            copyField('IP', SERVER.bedrockIp), copyField('Porta', SERVER.bedrockPort)), 100, 'right')))),

    // ---------------------------------------------------------------- gallery marquee
    h('section', { class: 'section', style: 'padding-top:0' },
      h('div', { class: 'container' },
        reveal(h('div', { class: 'section-head' },
          h('div', {}, h('span', { class: 'eyebrow' }, 'Galeria'), h('h2', {}, 'Feito pela ', h('span', { class: 'grad-text' }, 'comunidade'))),
          h('a', { class: 'btn', href: '#/galeria' }, 'Abrir galeria', icon('arrow'))))),
      h('div', { style: 'display:grid;gap:18px' }, marqueeA, marqueeB)),

    // ---------------------------------------------------------------- news
    h('section', { class: 'section', style: 'padding-top:0' },
      h('div', { class: 'container' },
        reveal(h('div', { class: 'section-head' },
          h('div', {}, h('span', { class: 'eyebrow' }, 'Novidades'), h('h2', {}, 'Avisos e eventos')))),
        news)),

    // ---------------------------------------------------------------- veterans
    h('section', { class: 'section', style: 'padding-top:0' },
      h('div', { class: 'container' },
        reveal(h('div', { class: 'section-head' },
          h('div', {}, h('span', { class: 'eyebrow' }, 'Mural'), h('h2', {}, 'Veteranos ', h('span', { class: 'warm-text' }, 'lendários'))),
          h('p', {}, 'Quem ajudou a construir a história do FR32SURVIVAL.'))),
        veterans)),

    // ---------------------------------------------------------------- CTA
    h('section', { class: 'section', style: 'padding-top:0' },
      h('div', { class: 'container' },
        reveal(h('div', { class: 'cta' },
          h('div', { class: 'media' }, h('img', { src: CTA_IMAGE, alt: '', loading: 'lazy' })),
          h('div', { class: 'cta-mascot' }, mascot({ size: 170, pose: 'crown' })),
          h('span', { class: 'eyebrow' }, 'Sua vez'),
          h('h2', {}, 'O mundo está esperando o seu ', h('span', { class: 'grad-text' }, 'primeiro bloco'), '.'),
          h('p', { class: 'lead' }, 'Entre agora, chame seus amigos e comece a temporada com a gente.'),
          h('div', { class: 'hero-actions' },
            copyButton('btn btn-primary btn-lg ip-btn', SERVER.javaIp),
            h('a', { class: 'btn btn-lg', href: '#/vip' }, icon('gem'), 'Ver planos VIP'))), 0, 'zoom'))));

  particles(canvas);
  status.load();
  loadCounters(counters);
  loadMarquee(marqueeA, marqueeB);
  loadNews(news);
  loadVeterans(veterans);
}

// ------------------------------------------------------------------ pieces
function copyButton(className, value) {
  const button = h('button', { class: className, type: 'button' }, icon('copy'), value, h('small', {}, 'copiar IP'));
  button.addEventListener('click', () => copyText(value, button));
  return button;
}

function copyField(label, value) {
  const button = h('button', { class: 'copy-field', type: 'button' },
    h('span', {}, h('small', {}, `${label}  `), value), icon('copy'));
  button.addEventListener('click', () => copyText(value, button));
  return button;
}

function feature(cls, iconName, tone, title, text, delay) {
  return reveal(h('article', { class: `card spot lift ${cls}` },
    h('span', { class: `feature-icon ${tone}` }, icon(iconName)),
    h('h3', {}, title), h('p', {}, text)), delay);
}

function step(title, text, delay) {
  return reveal(h('div', { class: 'card spot step' }, h('h3', {}, title), h('p', { class: 'muted', style: 'margin:0' }, text)), delay);
}

function statusCard() {
  const dot = h('span', { class: 'dot' });
  const label = h('span', {}, 'Verificando servidor...');
  const big = h('div', { class: 'big' }, '—');
  const sub = h('div', { class: 'muted' }, 'jogadores online agora');
  const heads = h('div', { class: 'heads' });
  const version = h('small', { class: 'muted' });
  const node = h('aside', { class: 'status-card glow-border', 'aria-live': 'polite' },
    h('div', { class: 'status-row' }, dot, label), big, sub, heads, h('div', { style: 'margin-top:14px' }, version));

  async function load() {
    try {
      const response = await fetch(`https://api.mcsrvstat.us/3/${SERVER.javaIp}`);
      const info = await response.json();
      if (!info.online) {
        node.classList.add('is-offline');
        label.textContent = 'Servidor offline no momento';
        big.textContent = 'Voltamos em breve';
        sub.textContent = 'Enquanto isso, explore a galeria, os rankings e os perfis dos jogadores.';
        return;
      }
      dot.classList.add('on');
      label.textContent = 'Servidor online';
      big.textContent = '0';
      setCount(big, info.players?.online ?? 0);
      if (info.players?.max) sub.textContent = `jogadores online agora · ${info.players.max} vagas`;
      const list = (info.players?.list || []).slice(0, 8);
      mount(heads, list.map((p) => h('img', { src: head(p.name || p.uuid, 40), alt: p.name, title: p.name, loading: 'lazy' })));
      if (info.version) version.textContent = `Versão ${String(info.version).slice(0, 40)}`;
    } catch {
      node.classList.add('is-offline');
      label.textContent = 'Status indisponível';
      big.textContent = 'Confira no Discord';
      sub.textContent = 'Não conseguimos consultar o servidor agora.';
    }
  }
  return { node, load };
}

// ------------------------------------------------------------------ data
async function loadCounters(counters) {
  const count = async (table) => {
    const { count: n } = await supabase.from(table).select('*', { count: 'exact', head: true });
    return n || 0;
  };
  const [seasons, photos, players, veterans] = await Promise.all(['seasons', 'photos', 'players', 'veterans'].map((t) => count(t).catch(() => 0)));
  setCount(counters.seasons, seasons);
  setCount(counters.photos, photos);
  setCount(counters.veterans, veterans);
  if (players > 0) setCount(counters.players, players);
  else {
    counters.players.textContent = 'Crossplay';
    counters.players.nextElementSibling.lastChild.textContent = 'Java + Bedrock juntos';
  }
}

async function loadMarquee(a, b) {
  try {
    const photos = await must(supabase.from('photos').select('title, image_url, author_name').order('created_at', { ascending: false }).limit(24));
    if (photos.length < 4) return a.parentElement.parentElement.remove();
    const half = Math.ceil(photos.length / 2);
    const fill = (el, list, dur) => {
      const items = list.map((p) => h('figure', {},
        h('img', { src: safeImage(p.image_url, 640), alt: p.title, loading: 'lazy' }),
        h('figcaption', {}, `${p.title} · ${p.author_name}`)));
      // Duplicate the row so the -50% translate loops seamlessly.
      const track = h('div', { class: 'marquee-track', style: `--dur:${dur}s` }, items, items.map((n) => {
        const clone = n.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        return clone;
      }));
      mount(el, track);
    };
    fill(a, photos.slice(0, half), 70);
    fill(b, photos.slice(half), 80);
  } catch {
    a.parentElement.parentElement.remove();
  }
}

async function loadNews(container) {
  try {
    const rows = await must(supabase.from('announcements').select('*')
      .eq('is_published', true).order('sort_order').order('created_at', { ascending: false }).limit(6));
    if (!rows.length) return container.closest('section').remove();
    mount(container, rows.map((row, i) => reveal(h('article', { class: 'card spot lift' },
      h('div', { style: 'display:flex;justify-content:space-between;gap:10px;align-items:center' },
        h('span', { class: `badge ${row.type === 'event' ? 'gold' : 'ok'}` }, row.type === 'event' ? icon('calendar') : icon('sparkles'), row.tag),
        h('small', { class: 'muted' }, new Date(row.created_at).toLocaleDateString('pt-BR'))),
      h('h3', {}, row.title),
      row.event_at ? h('div', { class: 'date' }, icon('clock'), date(row.event_at)) : null,
      h('p', { class: 'muted', style: 'margin:0' }, row.content)), i * 90)));
  } catch {
    container.closest('section').remove();
  }
}

async function loadVeterans(container) {
  try {
    const rows = await must(supabase.from('veterans').select('*').order('created_at'));
    if (!rows.length) return container.closest('section').remove();
    mount(container, rows.map((row, i) => reveal(h('a', { class: 'card spot veteran', href: `#/jogador/${encodeURIComponent(row.minecraft_username)}`, 'data-tilt': '10' },
      h('img', { src: head(row.minecraft_username, 120), alt: '', loading: 'lazy' }),
      h('span', { class: 'badge gold' }, icon('crown'), row.title),
      h('b', { style: 'margin-top:12px' }, row.minecraft_username),
      row.description ? h('p', {}, row.description) : null), (i % 4) * 80)));
  } catch {
    container.closest('section').remove();
  }
}
