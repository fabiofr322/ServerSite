import { supabase, must } from '../supabase.js';
import { h, mount, empty, notice, number, duration, head, body } from '../ui.js';
import { skin3d, skinKey } from '../skin3d.js';
import { icon } from '../icons.js';
import { pageHero, reveal, segmented, emptyState } from './common.js';
import { mascot } from '../mascot.js';

const CATEGORIES = [
  { id: 'playtime', label: 'Tempo jogado', icon: 'clock', table: 'players', column: 'playtime_seconds', format: duration },
  { id: 'kills', label: 'PvP', icon: 'swords', table: 'player_stats', column: 'kills', format: (v) => `${number(v)} kills` },
  { id: 'mobs', label: 'Caçador', icon: 'skull', table: 'player_stats', column: 'mobs_killed', format: (v) => `${number(v)} mobs` },
  { id: 'broken', label: 'Minerador', icon: 'pickaxe', table: 'player_stats', column: 'blocks_broken', format: (v) => `${number(v)} blocos` },
  { id: 'placed', label: 'Construtor', icon: 'box', table: 'player_stats', column: 'blocks_placed', format: (v) => `${number(v)} blocos` },
  { id: 'distance', label: 'Explorador', icon: 'map', table: 'player_stats', column: 'distance_walked', format: (v) => `${number(Math.round(v))} km` }
];

export async function renderRankings(root, _params, query) {
  const board = h('div', {});
  const tabs = segmented(CATEGORIES, {
    label: 'Categorias',
    current: CATEGORIES.find((c) => c.id === query.get('c')) || CATEGORIES[0],
    text: (c) => h('span', { style: 'display:inline-flex;align-items:center;gap:8px' }, icon(c.icon), c.label),
    onSelect: (category) => load(board, category)
  });

  mount(root,
    pageHero({
      eyebrow: 'Rankings', title: 'Os melhores do', accent: 'servidor',
      lead: 'Atualizados automaticamente pelo servidor. Jogue, suba de posição e garanta seu lugar no pódio.',
      image: '/img/1600/eventos/medieval/Reino_Cazoca.webp'
    }),
    h('section', { style: 'padding-bottom:96px' }, h('div', { class: 'container' }, tabs.node, board)));
  tabs.select();
}

async function load(board, category) {
  mount(board, h('div', { class: 'skeleton', style: 'min-height:360px' }));
  try {
    const rows = category.table === 'players'
      ? await must(supabase.from('players').select('username, minecraft_uuid, value:playtime_seconds').order('playtime_seconds', { ascending: false }).limit(10))
      : await must(supabase.from('player_stats').select(`value:${category.column}, players!inner(username, minecraft_uuid)`).order(category.column, { ascending: false }).limit(10));
    const list = rows
      .map((r) => ({ username: r.username ?? r.players.username, uuid: r.minecraft_uuid ?? r.players.minecraft_uuid, value: Number(r.value) }))
      .filter((r) => r.value > 0);
    if (!list.length) {
      return mount(board, emptyState('O pódio está vazio', 'Assim que o servidor sincronizar as estatísticas, os primeiros colocados aparecem aqui.', { pose: 'crown', size: 190 }));
    }

    const top = list[0].value;
    const [first, second, third] = list;
    const podium = h('div', { class: 'podium' },
      place(second, 2, category, 300), place(first, 1, category, 0), place(third, 3, category, 500));
    const rest = h('div', { class: 'rank-list' }, list.slice(3).map((r, i) => reveal(h('a', { class: 'card spot rank-row', href: `#/jogador/${encodeURIComponent(r.username)}` },
      h('span', { class: 'pos' }, `#${i + 4}`),
      h('img', { src: head(r.uuid, 40), alt: '' }),
      h('div', {}, h('b', {}, r.username), h('div', { class: 'bar' }, h('i', { style: `--w:${Math.max(4, (r.value / top) * 100)}%;--d:${i * 80}ms` }))),
      h('span', { class: 'val' }, category.format(r.value))), i * 60)));
    mount(board, podium, rest);
  } catch {
    mount(board, notice('Não foi possível carregar o ranking.', 'error'));
  }
}

function place(row, pos, category, delay) {
  if (!row) return h('div', {});
  return h('a', { class: `place p-${pos}`, href: `#/jogador/${encodeURIComponent(row.username)}` },
    pos === 1 ? h('div', { class: 'crown-mascot' }, mascot({ size: 70, pose: 'crown' })) : null,
    skin3d({ who: skinKey(row.username, row.uuid), width: pos === 1 ? 150 : 120, height: pos === 1 ? 210 : 170, className: 'podium-skin',
      fallback: h('img', { class: 'body', src: body(row.uuid, 180), alt: '' }) }),
    h('div', { class: 'block', style: `--d:${delay}ms` },
      h('div', { class: 'medal' }, pos === 1 ? icon('crown') : `${pos}º`),
      h('div', { class: 'name' }, row.username),
      h('div', { class: 'muted' }, category.format(row.value))));
}
