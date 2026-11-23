import { supabase, must } from '../supabase.js';
import { SERVER } from '../config.js';
import { h, mount, notice, date, body as skinBody } from '../ui.js';
import { skin3d, skinKey } from '../skin3d.js';
import { icon } from '../icons.js';
import { pageHero, reveal, emptyState } from './common.js';

const section = (...children) => h('section', { style: 'padding-bottom:96px' }, h('div', { class: 'container' }, ...children));

// ---------------------------------------------------------------- Regras + FAQ
export async function renderRules(root) {
  const body = h('div', {}, h('div', { class: 'skeleton', style: 'min-height:300px' }));
  mount(root,
    pageHero({
      eyebrow: 'Regras e FAQ', title: 'Jogue com', accent: 'respeito',
      lead: 'O básico para todo mundo se divertir. Ao entrar no servidor você concorda com as regras abaixo.',
      image: '/img/1600/Images/8_Temporada/Teddit3.webp'
    }),
    section(body));

  try {
    const [rules, faq] = await Promise.all([
      must(supabase.from('rules').select('*').eq('is_published', true).order('sort_order').order('id')),
      must(supabase.from('faq').select('*').eq('is_published', true).order('sort_order').order('id'))
    ]);
    const groups = [...rules.reduce((map, r) => map.set(r.category, [...(map.get(r.category) || []), r]), new Map())];
    let n = 0;
    mount(body,
      groups.length ? h('div', { class: 'rules-grid' }, groups.map(([category, items], gi) => reveal(h('div', { class: 'card spot' },
        h('span', { class: 'badge gold', style: 'margin-bottom:14px' }, icon('shield'), category),
        h('ol', { class: 'rule-list' }, items.map((r) => h('li', {}, h('span', { class: 'rule-n' }, String(++n).padStart(2, '0')),
          h('div', {}, h('b', {}, r.title), h('p', {}, r.body)))))), gi * 80)))
        : emptyState('Regras em breve', 'A staff ainda está escrevendo as regras do servidor.'),
      faq.length ? h('div', { style: 'margin-top:56px' },
        reveal(h('div', { class: 'section-head' }, h('div', {}, h('span', { class: 'eyebrow' }, 'FAQ'), h('h2', {}, 'Perguntas ', h('span', { class: 'grad-text' }, 'frequentes'))))),
        h('div', { class: 'faq' }, faq.map((f, i) => reveal(h('details', { class: 'card spot faq-item' },
          h('summary', {}, f.question, icon('chevron')), h('p', {}, f.answer)), (i % 5) * 50)))) : null);
  } catch {
    mount(body, notice('Não foi possível carregar as regras.', 'error'));
  }
}

// ---------------------------------------------------------------- Equipe
export async function renderTeam(root) {
  const body = h('div', { class: 'team' }, h('div', { class: 'skeleton' }), h('div', { class: 'skeleton' }), h('div', { class: 'skeleton' }));
  mount(root,
    pageHero({
      eyebrow: 'Equipe', title: 'Quem cuida do', accent: 'servidor',
      lead: 'Precisa de ajuda ou quer denunciar algo? Chame a equipe no Discord.',
      image: '/img/1600/Images/7_Temporada/templo_lxzin.webp',
      extra: h('a', { class: 'btn btn-primary', href: SERVER.discord, target: '_blank', rel: 'noopener' }, icon('message'), 'Falar com a staff')
    }),
    section(body));

  try {
    const [staff, online] = await Promise.all([
      must(supabase.from('staff_members').select('*').eq('is_published', true).order('sort_order').order('id')),
      supabase.from('players').select('username, is_online')
    ]);
    const onlineNames = new Set((online.data || []).filter((p) => p.is_online).map((p) => p.username.toLowerCase()));
    if (!staff.length) return mount(body, emptyState('Equipe em breve', 'A lista da staff ainda não foi cadastrada.'));
    mount(body, staff.map((s, i) => reveal(h('a', { class: 'card spot lift staff-card', href: `#/jogador/${encodeURIComponent(s.minecraft_username)}`, 'data-tilt': '6' },
      skin3d({ who: s.minecraft_username, width: 200, height: 240, className: 'staff-skin',
        fallback: h('img', { src: skinBody(s.minecraft_username, 200), alt: '', loading: 'lazy' }) }),
      h('span', { class: 'badge gold' }, icon('crown'), s.role),
      h('h3', {}, s.minecraft_username),
      s.description ? h('p', { class: 'muted' }, s.description) : null,
      onlineNames.has(s.minecraft_username.toLowerCase()) ? h('span', { class: 'badge ok' }, h('span', { class: 'dot on' }), 'Online agora') : null), (i % 3) * 90)));
  } catch {
    mount(body, notice('Não foi possível carregar a equipe.', 'error'));
  }
}

// ---------------------------------------------------------------- Votar
export async function renderVote(root) {
  const body = h('div', { class: 'vote-list' }, h('div', { class: 'skeleton', style: 'min-height:90px' }));
  mount(root,
    pageHero({
      eyebrow: 'Votar', title: 'Ajude o servidor a', accent: 'crescer',
      lead: 'Votar leva menos de um minuto e ajuda novos jogadores a nos encontrar nas listas de servidores.',
      image: '/img/1600/Images/9_Temporada/junin_Boss2.webp'
    }),
    section(body));

  try {
    const links = await must(supabase.from('vote_links').select('*').eq('is_published', true).order('sort_order').order('id'));
    if (!links.length) {
      return mount(body, emptyState('Votação em breve', 'Ainda não cadastramos as listas de votação. Enquanto isso, convide amigos pelo Discord!',
        { action: h('a', { class: 'btn', style: 'margin-top:14px', href: SERVER.discord, target: '_blank', rel: 'noopener' }, 'Abrir Discord') }));
    }
    mount(body, links.map((l, i) => reveal(h('a', { class: 'card spot lift vote-row', href: l.url, target: '_blank', rel: 'noopener noreferrer' },
      h('span', { class: 'vote-n' }, String(i + 1).padStart(2, '0')),
      h('b', {}, l.name),
      h('span', { class: 'btn btn-primary btn-sm' }, 'Votar', icon('arrow'))), i * 70)));
  } catch {
    mount(body, notice('Não foi possível carregar os links de votação.', 'error'));
  }
}

// ---------------------------------------------------------------- Novidades (arquivo)
export async function renderNews(root) {
  const body = h('div', { class: 'timeline-news' }, h('div', { class: 'skeleton' }));
  mount(root,
    pageHero({
      eyebrow: 'Novidades', title: 'Avisos, eventos e', accent: 'atualizações',
      lead: 'Tudo o que aconteceu e o que vem por aí no FR32SURVIVAL.',
      image: '/img/1600/eventos/medieval/Torre_yneoo.webp'
    }),
    section(body));

  try {
    const rows = await must(supabase.from('announcements').select('*').eq('is_published', true).order('created_at', { ascending: false }).limit(60));
    if (!rows.length) return mount(body, emptyState('Nenhuma novidade ainda', 'Quando a staff publicar avisos e eventos, eles aparecem aqui.'));
    mount(body, rows.map((row, i) => reveal(h('article', { class: 'card spot news-item' },
      h('div', { class: 'news-meta' },
        h('span', { class: `badge ${row.type === 'event' ? 'gold' : 'ok'}` }, icon(row.type === 'event' ? 'calendar' : 'sparkles'), row.tag),
        h('small', { class: 'muted' }, new Date(row.created_at).toLocaleDateString('pt-BR'))),
      h('h3', {}, row.title),
      row.event_at ? h('div', { class: 'date' }, icon('clock'), date(row.event_at)) : null,
      h('p', { class: 'muted', style: 'margin:0' }, row.content)), (i % 4) * 60)));
  } catch {
    mount(body, notice('Não foi possível carregar as novidades.', 'error'));
  }
}

