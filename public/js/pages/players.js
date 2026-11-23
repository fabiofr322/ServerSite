import { supabase, must, currentSession } from '../supabase.js';
import { h, mount, empty, notice, number, duration, date, relative, head, body, copyText, safeImage } from '../ui.js';
import { skin3d, skinKey } from '../skin3d.js';
import { icon } from '../icons.js';
import { setCount } from '../motion.js';
import { pageHero, reveal, emptyState } from './common.js';

// "_" and "%" are wildcards in LIKE; nicknames may contain "_".
const escapeLike = (value) => String(value).replace(/[\\%_]/g, '\\$&');
const BANNERS = ['Images/7_Temporada/templo_lxzin.png', 'Images/7_Temporada/lago_do_vale_yneeo.png', 'Images/8_Temporada/Teddit3.png', 'Images/9_Temporada/junin_Boss2.png', 'Images/7_Temporada/Master_house.png'];

export async function renderPlayers(root, params) {
  if (params[0]) return renderProfile(root, params[0]);
  return renderSearch(root);
}

function renderSearch(root) {
  const input = h('input', { type: 'search', placeholder: 'Digite o nick de um jogador...', autocomplete: 'off', 'aria-label': 'Nick do jogador', maxlength: '17', spellcheck: 'false' });
  const results = h('ul', { class: 'suggestions', hidden: true, role: 'listbox' });
  const recent = h('div', { class: 'grid' }, h('div', { class: 'skeleton', style: 'min-height:90px' }), h('div', { class: 'skeleton', style: 'min-height:90px' }));

  const form = h('form', { class: 'search-box' }, icon('search'), input, results);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (q) location.hash = `#/jogador/${encodeURIComponent(q)}`;
  });

  mount(root,
    pageHero({
      eyebrow: 'Jogadores', title: 'Encontre qualquer', accent: 'jogador',
      lead: 'Perfis com estatísticas, conquistas e histórico. Verifique o seu para personalizar a biografia.',
      image: '/img/1600/Images/7_Temporada/vale_yneoo_up.webp',
      extra: form
    }),
    h('section', { style: 'padding-bottom:96px' }, h('div', { class: 'container' },
      reveal(h('div', { class: 'section-head' }, h('div', {}, h('span', { class: 'eyebrow' }, 'Atividade'), h('h2', {}, 'Jogaram recentemente')))),
      recent)));

  let timer;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    const q = input.value.trim().replace(/[^A-Za-z0-9_.]/g, '');
    if (q.length < 2) { results.hidden = true; return; }
    timer = setTimeout(async () => {
      const { data } = await supabase.from('players').select('username, minecraft_uuid, is_online')
        .ilike('username', `${escapeLike(q)}%`).order('username').limit(8);
      results.hidden = !data?.length;
      mount(results, (data || []).map((p) => h('li', {}, h('a', { href: `#/jogador/${encodeURIComponent(p.username)}` },
        h('img', { src: head(p.minecraft_uuid, 28), alt: '' }), p.username,
        p.is_online ? h('span', { class: 'dot on', style: 'margin-left:auto' }) : null))));
    }, 180);
  });
  input.addEventListener('blur', () => setTimeout(() => { results.hidden = true; }, 200));

  supabase.from('players').select('username, minecraft_uuid, is_online, last_login_at')
    .order('is_online', { ascending: false }).order('last_login_at', { ascending: false, nullsFirst: false }).limit(12)
    .then(({ data }) => {
      if (!data?.length) {
        return mount(recent, h('div', { style: 'grid-column:1/-1' }, emptyState('Nenhum jogador sincronizado ainda', 'Os perfis aparecem aqui assim que o servidor enviar os primeiros dados.')));
      }
      mount(recent, data.map((p, i) => reveal(h('a', { class: 'card spot lift player-card', href: `#/jogador/${encodeURIComponent(p.username)}` },
        h('img', { src: head(p.minecraft_uuid, 56), alt: '', loading: 'lazy' }),
        h('div', {}, h('b', {}, p.username),
          h('small', {}, p.is_online ? [h('span', { class: 'dot on' }), 'Online agora'] : [icon('clock'), relative(p.last_login_at)]))), (i % 4) * 70)));
    });
}

async function renderProfile(root, name) {
  mount(root, h('section', { class: 'page' }, h('div', { class: 'container' }, h('div', { class: 'skeleton', style: 'min-height:320px' }))));
  let player;
  try {
    player = await must(supabase.from('players').select('*, player_stats(*)').ilike('username', escapeLike(name)).maybeSingle());
  } catch {
    return mount(root, h('section', { class: 'page' }, h('div', { class: 'container' }, notice('Não foi possível carregar o perfil.', 'error'))));
  }
  if (!player) {
    return mount(root, h('section', { class: 'page' }, h('div', { class: 'container' },
      h('div', { class: 'card empty' },
        h('img', { src: head(name, 96), alt: '', style: 'margin:0 auto 16px;border-radius:14px;image-rendering:pixelated' }),
        h('h2', {}, 'Jogador não encontrado'),
        h('p', { class: 'muted' }, `Ninguém chamado "${name}" entrou no servidor ainda.`),
        h('a', { class: 'btn', href: '#/jogadores' }, 'Voltar para jogadores')))));
  }

  document.title = `${player.username} — FR32SURVIVAL`;
  const stats = (Array.isArray(player.player_stats) ? player.player_stats[0] : player.player_stats) || {};
  const session = await currentSession();
  const isOwner = session && player.verified_user_id === session.user.id;
  const activity = h('ul', { class: 'timeline' });
  const slot = h('div', {});
  const banner = safeImage(player.banner_url || BANNERS[hash(player.username) % BANNERS.length], 1600);

  const statCards = [
    ['clock', '', 'Tempo jogado', null, duration(player.playtime_seconds)],
    ['swords', 'pink', 'Kills', stats.kills],
    ['skull', '', 'Mortes', stats.deaths],
    ['zap', 'amber', 'Mobs derrotados', stats.mobs_killed],
    ['pickaxe', 'sky', 'Blocos quebrados', stats.blocks_broken],
    ['box', 'amber', 'Blocos colocados', stats.blocks_placed],
    ['map', 'sky', 'Distância (km)', Math.round(Number(stats.distance_walked) || 0)],
    ['home', '', 'Homes', stats.homes],
    ['flag', 'pink', 'Claims', stats.claims],
    ['star', 'amber', 'Conquistas', stats.achievements],
    ['trophy', 'sky', 'Eventos vencidos', stats.events_won]
  ].map(([ic, tone, label, value, text], i) => {
    const valueEl = h('b', {}, text ?? '0');
    if (text == null) setTimeout(() => setCount(valueEl, Number(value) || 0), 50);
    return reveal(h('div', { class: 'card spot stat' }, h('span', { class: `feature-icon ${tone}` }, icon(ic)), h('div', {}, valueEl, h('span', {}, label))), (i % 4) * 60);
  });

  mount(root, h('section', { class: 'page' }, h('div', { class: 'container' },
    h('a', { href: '#/jogadores', class: 'btn btn-sm', style: 'margin-bottom:18px' }, '← Jogadores'),
    h('div', { class: 'profile-hero fade-up' },
      h('div', { class: 'media' }, h('img', { src: banner, alt: '' })),
      skin3d({ who: skinKey(player.username, player.minecraft_uuid), width: 210, height: 300, className: 'profile-skin',
        fallback: h('img', { class: 'skin', src: body(player.minecraft_uuid, 240), alt: `Skin de ${player.username}` }) }),
      h('div', {},
        h('div', { class: 'profile-tags' },
          h('span', { class: `badge ${player.is_online ? 'ok' : ''}` }, h('span', { class: `dot ${player.is_online ? 'on' : ''}` }), player.is_online ? 'Online agora' : `Visto ${relative(player.last_login_at)}`),
          player.verified_user_id ? h('span', { class: 'badge ok' }, icon('verified'), 'Conta verificada') : null,
          stats.rank ? h('span', { class: 'badge gold' }, icon('crown'), stats.rank) : null,
          stats.clan ? h('span', { class: 'badge pink' }, icon('shield'), `Clan ${stats.clan}${stats.clan_role ? ` · ${stats.clan_role}` : ''}`) : null),
        h('h1', {}, player.username),
        h('p', { class: 'lead', style: 'margin:0' }, player.bio),
        h('p', { class: 'muted', style: 'margin:14px 0 0;font-size:.9rem' }, `Primeira entrada ${date(player.first_join_at)} · Último login ${date(player.last_login_at)}`),
        slot)),
    h('div', { class: 'stats-grid' }, statCards),
    h('div', { class: 'two-col' },
      reveal(h('div', { class: 'card' }, h('h3', {}, 'Atividade recente'), activity)),
      reveal(h('div', { class: 'card' },
        h('h3', {}, 'Resumo'),
        h('p', { class: 'muted' }, `K/D: ${((Number(stats.kills) || 0) / Math.max(1, Number(stats.deaths) || 0)).toFixed(2)}`),
        h('p', { class: 'muted' }, `Blocos por hora: ${number(Math.round((Number(stats.blocks_broken) || 0) / Math.max(1, (player.playtime_seconds || 0) / 3600)))}`),
        h('p', { class: 'muted', style: 'margin:0' }, `UUID: ${player.minecraft_uuid}`)), 100)))));

  if (isOwner) renderOwnerTools(slot, player);
  else if (!player.verified_user_id) renderVerifyBox(slot, player, session);

  const { data } = await supabase.from('player_activity').select('type, title, created_at').eq('player_id', player.id)
    .order('created_at', { ascending: false }).limit(12);
  mount(activity, data?.length
    ? data.map((a) => h('li', { class: a.type }, h('span', {}, a.title), h('span', { class: 'muted' }, relative(a.created_at))))
    : h('li', { class: 'muted' }, 'Sem atividade registrada.'));
}

const hash = (s) => [...s].reduce((acc, c) => (acc * 31 + c.charCodeAt(0)) >>> 0, 7);

function renderVerifyBox(slot, player, session) {
  if (!session) {
    return mount(slot, h('p', { class: 'muted', style: 'margin:18px 0 0' },
      'Este perfil é seu? ', h('a', { href: '#/conta', style: 'color:var(--pink)' }, 'Entre na sua conta'), ' para verificá-lo.'));
  }
  const out = h('div', {});
  const button = h('button', { class: 'btn btn-primary btn-sm', type: 'button' }, icon('verified'), 'Este perfil é meu');
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      const response = await fetch('/api/player-verification/start', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ player_id: player.id })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Falha ao gerar código.');
      const copy = h('button', { class: 'btn btn-sm', type: 'button' }, icon('copy'), 'Copiar');
      copy.addEventListener('click', () => copyText(result.command, copy));
      mount(out, notice(`Entre no servidor com ${result.username} e digite o comando abaixo em até ${Math.round(result.expires_in_seconds / 60)} minutos:`, 'ok'),
        h('div', { style: 'display:flex;gap:10px;align-items:center;flex-wrap:wrap' }, h('code', {}, result.command), copy));
    } catch (error) {
      mount(out, notice(error.message, 'error'));
      button.disabled = false;
    }
  });
  mount(slot, h('div', { style: 'margin-top:18px' }, button, out));
}

function renderOwnerTools(slot, player) {
  const bio = h('textarea', { maxlength: '300', rows: '3', 'aria-label': 'Biografia' }, player.bio);
  const isPublic = h('input', { type: 'checkbox' });
  isPublic.checked = player.is_public;
  const out = h('div', {});
  const form = h('form', { style: 'margin-top:18px' },
    h('label', {}, 'Sua biografia'), bio,
    h('label', { style: 'display:flex;gap:8px;align-items:center' }, isPublic, 'Perfil público'),
    h('button', { class: 'btn btn-primary btn-sm', type: 'submit', style: 'margin-top:10px' }, 'Salvar'), out);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { error } = await supabase.from('players').update({ bio: bio.value.trim(), is_public: isPublic.checked }).eq('id', player.id);
    mount(out, error ? notice('Não foi possível salvar.', 'error') : notice('Perfil atualizado.', 'ok'));
  });
  mount(slot, form);
}
