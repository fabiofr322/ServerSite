import { supabase, must, currentSession } from '../supabase.js';
import { h, mount, empty, notice, relative, safeImage, head } from '../ui.js';
import { icon } from '../icons.js';
import { lockScroll } from '../motion.js';
import { pageHero, reveal, segmented } from './common.js';

export async function renderGallery(root, _params, query) {
  const content = h('div', { class: 'container' }, h('div', { class: 'skeleton' }));
  mount(root,
    pageHero({
      eyebrow: 'Galeria', title: 'Momentos de cada', accent: 'temporada',
      lead: 'Construções, eventos e histórias registradas pela comunidade. Clique em uma foto para ver em tela cheia, curtir e comentar.',
      image: '/img/1600/Images/8_Temporada/Fabiofr32_%26_KellCerejinha.webp'
    }),
    h('section', { style: 'padding-bottom:96px' }, content));

  let seasons;
  try {
    seasons = await must(supabase.from('seasons').select('*').order('number', { ascending: false }));
  } catch {
    return mount(content, notice('Não foi possível carregar a galeria.', 'error'));
  }
  if (!seasons.length) return mount(content, empty('Nenhuma temporada cadastrada ainda.'));

  const wanted = Number(query.get('t'));
  const info = h('p', { class: 'muted', style: 'margin:-12px 0 26px' });
  const grid = h('div', { class: 'masonry' });

  const tabs = segmented(seasons, {
    label: 'Temporadas',
    current: seasons.find((s) => s.number === wanted) || seasons[0],
    key: (s) => s.number,
    text: (s) => s.name,
    onSelect: async (season) => {
      info.textContent = season.description || '';
      mount(grid, h('div', { class: 'skeleton' }), h('div', { class: 'skeleton' }), h('div', { class: 'skeleton' }));
      try {
        const photos = await must(supabase.from('photos').select('*').eq('season_id', season.id).order('created_at', { ascending: false }));
        if (!photos.length) return mount(grid, empty('Sem fotos nesta temporada ainda.'));
        mount(grid, photos.map((photo, i) => reveal(h('button', { class: 'photo', type: 'button', onclick: () => openPhoto(photo) },
          h('img', { src: safeImage(photo.image_url, 640), alt: photo.title, loading: 'lazy' }),
          h('div', { class: 'meta' }, h('b', {}, photo.title), h('span', {}, `por ${photo.author_name}`))), (i % 3) * 90, 'zoom')));
      } catch {
        mount(grid, notice('Não foi possível carregar as fotos.', 'error'));
      }
    }
  });

  mount(content, tabs.node, info, grid);
  tabs.select();
}

async function openPhoto(photo) {
  const session = await currentSession();
  const likeBtn = h('button', { class: 'btn btn-sm like-btn', type: 'button' }, icon('heart'), '…');
  const commentsBox = h('div', { class: 'comments', 'data-lenis-prevent': '' });
  const form = h('form', { class: 'form-row' });
  const opener = document.activeElement;

  const close = () => {
    backdrop.remove();
    lockScroll(false);
    document.removeEventListener('keydown', onKey);
    opener?.focus?.();
  };
  const onKey = (e) => e.key === 'Escape' && close();
  const closeBtn = h('button', { class: 'btn btn-sm close', type: 'button', 'aria-label': 'Fechar', onclick: close }, icon('x'));
  const backdrop = h('div', { class: 'modal-backdrop', onclick: (e) => e.target === backdrop && close() },
    h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': photo.title, 'data-lenis-prevent': '', style: 'position:relative' },
      h('div', { class: 'media' }, h('img', { src: safeImage(photo.image_url, 1600), alt: photo.title })),
      h('div', { class: 'body' },
        h('div', { style: 'padding-right:44px' },
          h('h3', { style: 'font-size:1.4rem;margin-bottom:6px' }, photo.title),
          h('div', { class: 'muted', style: 'display:flex;align-items:center;gap:8px' },
            h('img', { src: head(photo.author_name, 24), alt: '', width: '24', height: '24', style: 'border-radius:6px' }), photo.author_name)),
        photo.description ? h('p', { class: 'muted', style: 'margin:0' }, photo.description) : null,
        h('div', {}, likeBtn),
        h('h4', { style: 'margin:6px 0 0;font-size:.85rem;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)' }, 'Comentários'),
        commentsBox, form),
      closeBtn));
  document.body.append(backdrop);
  lockScroll(true);
  document.addEventListener('keydown', onKey);
  closeBtn.focus();

  async function loadLikes() {
    const { count } = await supabase.from('likes').select('*', { count: 'exact', head: true }).eq('photo_id', photo.id);
    let mine = false;
    if (session) {
      const { data } = await supabase.from('likes').select('id').eq('photo_id', photo.id).eq('user_id', session.user.id).maybeSingle();
      mine = Boolean(data);
    }
    likeBtn.classList.toggle('is-liked', mine);
    likeBtn.replaceChildren(icon('heart'), `${count ?? 0} ${count === 1 ? 'curtida' : 'curtidas'}`);
    likeBtn.onclick = async () => {
      if (!session) { close(); location.hash = '#/conta'; return; }
      likeBtn.disabled = true;
      if (mine) await supabase.from('likes').delete().eq('photo_id', photo.id).eq('user_id', session.user.id);
      else await supabase.from('likes').insert({ photo_id: photo.id });
      likeBtn.disabled = false;
      loadLikes();
    };
  }

  async function loadComments() {
    const { data } = await supabase.from('comments')
      .select('id, content, created_at, profiles(minecraft_username)')
      .eq('photo_id', photo.id).eq('is_hidden', false).order('created_at', { ascending: false }).limit(50);
    mount(commentsBox, (data || []).length
      ? data.map((c) => {
        const name = c.profiles?.minecraft_username || 'Jogador';
        return h('div', { class: 'comment' },
          h('img', { src: head(name, 32), alt: '' }),
          h('div', {}, h('b', {}, name), ' ', h('small', {}, relative(c.created_at)), h('div', {}, c.content)));
      })
      : h('p', { class: 'muted' }, 'Nenhum comentário ainda. Seja o primeiro!'));
  }

  if (session) {
    const input = h('input', { maxlength: '300', required: true, placeholder: 'Escreva um comentário...', 'aria-label': 'Comentário' });
    form.append(input, h('button', { class: 'btn btn-primary', type: 'submit', style: 'flex:0 0 auto' }, 'Enviar'));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const content = input.value.trim();
      if (!content) return;
      const { error } = await supabase.from('comments').insert({ photo_id: photo.id, content });
      if (error) return form.after(notice('Não foi possível comentar.', 'error'));
      input.value = '';
      loadComments();
    });
  } else {
    form.replaceWith(h('p', { class: 'muted', style: 'margin:0' }, h('a', { href: '#/conta', style: 'color:var(--pink)', onclick: close }, 'Entre na sua conta'), ' para curtir e comentar.'));
  }
  loadLikes();
  loadComments();
}
