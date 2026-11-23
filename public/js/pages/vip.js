import { supabase, must } from '../supabase.js';
import { SERVER } from '../config.js';
import { h, mount, empty, notice, safeImage } from '../ui.js';
import { skin3d, skinKey } from '../skin3d.js';
import { icon } from '../icons.js';
import { pageHero, reveal } from './common.js';

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export async function renderVip(root) {
  const list = h('div', { class: 'products' }, h('div', { class: 'skeleton', style: 'min-height:520px' }), h('div', { class: 'skeleton', style: 'min-height:520px' }), h('div', { class: 'skeleton', style: 'min-height:520px' }));
  mount(root,
    pageHero({
      eyebrow: 'Loja VIP', title: 'Apoie o servidor e', accent: 'jogue com estilo',
      lead: 'Todo apoio mantém o FR32SURVIVAL online. Os planos valem por 30 dias e incluem tag, comandos extras e kits.',
      image: '/img/1600/Images/7_Temporada/Kraken_kellcerejinha.webp',
      extra: h('a', { class: 'btn btn-primary', href: SERVER.discord, target: '_blank', rel: 'noopener' }, icon('message'), 'Comprar pelo Discord')
    }),
    h('section', { style: 'padding-bottom:96px' }, h('div', { class: 'container' }, list)));

  try {
    const rows = await must(supabase.from('products').select('*').eq('is_published', true).order('sort_order').order('price'));
    if (!rows.length) return mount(list, empty('Nenhum plano disponível agora.'));
    mount(list, rows.map((p, i) => product(p, i)));
  } catch {
    mount(list, notice('Não foi possível carregar os planos.', 'error'));
  }
}

function product(p, i) {
  const skin = safeImage(p.image_url, 640);
  const kits = [['Kit inicial', p.initial_kit], ['Kit semanal', p.weekly_kit]].filter(([, items]) => items?.length);
  return reveal(h('article', { class: `card spot product ${p.is_featured ? 'featured glow-border' : ''}`, dataset: { theme: p.theme }, 'data-tilt': '4' },
    p.ribbon ? h('span', { class: 'ribbon' }, p.ribbon) : null,
    h('div', {}, h('div', { class: 'tier' }, p.tier), h('h3', {}, p.name)),
    skin ? h('div', { class: 'skin-wrap' }, vipSkin(p, skin)) : null,
    p.subtitle ? h('p', { class: 'muted', style: 'margin:0' }, p.subtitle) : null,
    h('div', { class: 'price' }, money.format(Number(p.price)), h('small', {}, ` / ${p.duration_text}`)),
    h('ul', { class: 'features' }, (p.features || []).map((f) => h('li', {}, icon('check'), String(f)))),
    kits.map(([title, items]) => h('details', { class: 'kit' },
      h('summary', {}, title, icon('chevron')),
      h('ul', {}, items.map((item) => h('li', {}, String(item)))))),
    h('a', { class: `btn ${p.is_featured ? 'btn-primary' : ''}`, href: SERVER.discord, target: '_blank', rel: 'noopener' }, 'Quero este plano', icon('arrow'))), (i % 3) * 100);
}

// The product image is a skin render of some player (e.g. mc-heads.net/body/NAME). When that is the case show the
// player in 3D instead; any other image is shown as is.
function vipSkin(p, skin) {
  const flat = h('img', { src: skin, alt: '', loading: 'lazy' });
  const m = String(p.image_url || '').match(/^https:\/\/mc-heads\.net\/(?:body|player)\/([^/?#]+)/i);
  return m ? skin3d({ who: decodeURIComponent(m[1]), width: 150, height: 190, className: 'vip-skin', fallback: flat }) : flat;
}
