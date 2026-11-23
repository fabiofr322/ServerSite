import { supabase, must, isAdmin, currentSession } from '/js/supabase.js';
import { h, mount, loading, empty, notice, date } from '/js/ui.js';

const root = document.getElementById('admin');
const nav = document.getElementById('admin-nav');

const lines = {
  parse: (text) => text.split('\n').map((s) => s.trim()).filter(Boolean),
  show: (value) => (Array.isArray(value) ? value.join('\n') : '')
};

// Each resource drives a generic list + form. Types: text, textarea, number, bool, select, lines, datetime, file.
const RESOURCES = {
  announcements: {
    title: 'Anuncios', table: 'announcements', order: ['created_at', false], cols: ['title', 'type', 'is_published'],
    fields: [
      { key: 'type', label: 'Tipo', type: 'select', options: ['news', 'event'], required: true },
      { key: 'title', label: 'Titulo', required: true },
      { key: 'tag', label: 'Etiqueta', required: true },
      { key: 'event_at', label: 'Data do evento', type: 'datetime' },
      { key: 'content', label: 'Texto (ate 280)', type: 'textarea', required: true },
      { key: 'sort_order', label: 'Ordem', type: 'number' },
      { key: 'is_published', label: 'Publicado', type: 'bool', default: true }
    ]
  },
  seasons: {
    title: 'Temporadas', table: 'seasons', order: ['number', false], cols: ['number', 'name'],
    fields: [
      { key: 'number', label: 'Numero', type: 'number', required: true },
      { key: 'name', label: 'Nome', required: true },
      { key: 'description', label: 'Descricao', type: 'textarea' }
    ]
  },
  photos: {
    title: 'Fotos', table: 'photos', order: ['created_at', false], cols: ['title', 'author_name'],
    fields: [
      { key: 'season_id', label: 'Temporada', type: 'select', required: true, from: { table: 'seasons', value: 'id', label: 'name' } },
      { key: 'title', label: 'Titulo', required: true },
      { key: 'author_name', label: 'Autor', required: true },
      { key: 'image_url', label: 'Imagem (envie um arquivo)', type: 'file', required: true },
      { key: 'description', label: 'Descricao', type: 'textarea' }
    ]
  },
  veterans: {
    title: 'Veteranos', table: 'veterans', order: ['created_at', true], cols: ['minecraft_username', 'title'],
    fields: [
      { key: 'minecraft_username', label: 'Nick', required: true },
      { key: 'title', label: 'Titulo', required: true },
      { key: 'description', label: 'Descricao', type: 'textarea' }
    ]
  },
  products: {
    title: 'Produtos VIP', table: 'products', order: ['sort_order', true], cols: ['name', 'price', 'is_published'],
    fields: [
      { key: 'type', label: 'Tipo', type: 'select', options: ['vip', 'kit', 'product'], required: true },
      { key: 'name', label: 'Nome', required: true },
      { key: 'slug', label: 'Slug (a-z, 0-9, hifen)', required: true },
      { key: 'price', label: 'Preco (R$)', type: 'number', required: true },
      { key: 'duration_text', label: 'Duracao' },
      { key: 'tier', label: 'Nivel' },
      { key: 'subtitle', label: 'Subtitulo' },
      { key: 'ribbon', label: 'Faixa (ex: Mais vendido)' },
      { key: 'image_url', label: 'URL da imagem (https ou Images/...)' },
      { key: 'features', label: 'Beneficios (um por linha)', type: 'lines' },
      { key: 'sort_order', label: 'Ordem', type: 'number' },
      { key: 'is_featured', label: 'Destaque', type: 'bool' },
      { key: 'is_published', label: 'Publicado', type: 'bool', default: true }
    ]
  }
};

Object.assign(RESOURCES, {
  rules: {
    title: 'Regras', table: 'rules', order: ['sort_order', true], cols: ['category', 'title', 'is_published'],
    fields: [
      { key: 'category', label: 'Categoria (agrupa as regras)', required: true },
      { key: 'title', label: 'Título', required: true },
      { key: 'body', label: 'Descrição (até 600)', type: 'textarea', required: true },
      { key: 'sort_order', label: 'Ordem', type: 'number' },
      { key: 'is_published', label: 'Publicada', type: 'bool', default: true }
    ]
  },
  faq: {
    title: 'FAQ', table: 'faq', order: ['sort_order', true], cols: ['question', 'is_published'],
    fields: [
      { key: 'question', label: 'Pergunta', required: true },
      { key: 'answer', label: 'Resposta (até 800)', type: 'textarea', required: true },
      { key: 'sort_order', label: 'Ordem', type: 'number' },
      { key: 'is_published', label: 'Publicada', type: 'bool', default: true }
    ]
  },
  staff_members: {
    title: 'Equipe', table: 'staff_members', order: ['sort_order', true], cols: ['minecraft_username', 'role', 'is_published'],
    fields: [
      { key: 'minecraft_username', label: 'Nick', required: true },
      { key: 'role', label: 'Cargo (Dono, Admin, Moderador...)', required: true },
      { key: 'description', label: 'Descrição (até 200)', type: 'textarea' },
      { key: 'sort_order', label: 'Ordem', type: 'number' },
      { key: 'is_published', label: 'Visível', type: 'bool', default: true }
    ]
  },
  vote_links: {
    title: 'Votação', table: 'vote_links', order: ['sort_order', true], cols: ['name', 'url', 'is_published'],
    fields: [
      { key: 'name', label: 'Nome da lista', required: true },
      { key: 'url', label: 'Link de votação (https://...)', required: true },
      { key: 'sort_order', label: 'Ordem', type: 'number' },
      { key: 'is_published', label: 'Visível', type: 'bool', default: true }
    ]
  }
});

const TABS = [...Object.keys(RESOURCES), 'comments', 'audit'];
const LABELS = { ...Object.fromEntries(Object.entries(RESOURCES).map(([k, r]) => [k, r.title])), comments: 'Comentarios', audit: 'Auditoria' };

async function boot() {
  mount(root, loading());
  const session = await currentSession();
  if (!session) return mount(root, notice('Entre na sua conta no site para acessar o painel.', 'error'), h('a', { class: 'btn', href: '/#/conta' }, 'Ir para o login'));
  // Staff must be on a 2FA-verified (aal2) session; the database enforces this too (is_admin()).
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel !== 'aal2') {
    return mount(root,
      notice('O painel exige verificacao em duas etapas (2FA). Ative ou confirme o 2FA em Minha conta e volte aqui.', 'error'),
      h('a', { class: 'btn btn-primary', href: '/#/conta' }, 'Ir para Minha conta'));
  }
  if (!(await isAdmin())) return mount(root, notice('Sua conta nao tem permissao de administrador.', 'error'));

  nav.replaceChildren(...TABS.map((tab) => h('a', { href: `#${tab}`, dataset: { tab } }, LABELS[tab])));
  window.addEventListener('hashchange', show);
  show();
}

async function show() {
  const tab = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : TABS[0];
  nav.querySelectorAll('a').forEach((a) => (a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  mount(root, loading());
  try {
    if (tab === 'comments') await showComments();
    else if (tab === 'audit') await showAudit();
    else await showResource(RESOURCES[tab]);
  } catch (error) {
    mount(root, notice(`Erro: ${error.message}`, 'error'));
  }
}

async function showResource(res) {
  const [column, ascending] = res.order;
  const rows = await must(supabase.from(res.table).select('*').order(column, { ascending }).limit(200));
  const list = h('div', { class: 'card pad-0' });
  const formBox = h('div', {});

  const redraw = async () => {
    const fresh = await must(supabase.from(res.table).select('*').order(column, { ascending }).limit(200));
    drawList(fresh);
  };

  function drawList(data) {
    mount(list, data.length ? h('table', {},
      h('thead', {}, h('tr', {}, res.cols.map((c) => h('th', {}, c)), h('th', {}))),
      h('tbody', {}, data.map((row) => h('tr', {},
        res.cols.map((c) => h('td', {}, String(row[c] ?? ''))),
        h('td', { class: 'num' },
          h('button', { class: 'btn btn-sm', type: 'button', onclick: () => openForm(row) }, 'Editar'), ' ',
          h('button', { class: 'btn btn-sm btn-danger', type: 'button', onclick: () => remove(row) }, 'Excluir')))))) : empty('Nada cadastrado.'));
  }

  async function remove(row) {
    if (!confirm('Excluir este item? Esta acao nao pode ser desfeita.')) return;
    const { error } = await supabase.from(res.table).delete().eq('id', row.id);
    if (error) return alert(error.message);
    redraw();
  }

  async function openForm(row = null) {
    const inputs = {};
    const form = h('form', { class: 'card', style: 'margin-bottom:20px' }, h('h3', {}, row ? 'Editar' : 'Novo'));
    for (const f of res.fields) {
      const value = row ? row[f.key] : f.default;
      let input;
      if (f.type === 'textarea') input = h('textarea', { rows: '3' }, value ?? '');
      else if (f.type === 'lines') input = h('textarea', { rows: '4' }, lines.show(value));
      else if (f.type === 'bool') { input = h('input', { type: 'checkbox', style: 'width:auto' }); input.checked = Boolean(value); }
      else if (f.type === 'number') input = h('input', { type: 'number', step: 'any', value: value ?? '' });
      else if (f.type === 'datetime') input = h('input', { type: 'datetime-local', value: value ? new Date(value).toISOString().slice(0, 16) : '' });
      else if (f.type === 'file') input = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif' });
      else if (f.type === 'select') {
        input = h('select', {});
        const options = f.from
          ? (await must(supabase.from(f.from.table).select(`${f.from.value}, ${f.from.label}`).order(f.from.value, { ascending: false }))).map((o) => [o[f.from.value], o[f.from.label]])
          : f.options.map((o) => [o, o]);
        options.forEach(([v, label]) => input.append(h('option', { value: v, selected: String(v) === String(value) }, label)));
      } else input = h('input', { value: value ?? '' });
      if (f.required && !(f.type === 'file' && row)) input.required = true;
      inputs[f.key] = input;
      form.append(h('label', {}, f.label), input);
    }
    const out = h('div', {});
    form.append(h('div', { style: 'margin-top:16px' },
      h('button', { class: 'btn btn-primary', type: 'submit' }, 'Salvar'), ' ',
      h('button', { class: 'btn', type: 'button', onclick: () => mount(formBox) }, 'Cancelar')), out);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const payload = {};
        for (const f of res.fields) {
          const el = inputs[f.key];
          if (f.type === 'bool') payload[f.key] = el.checked;
          else if (f.type === 'number') { if (el.value !== '') payload[f.key] = Number(el.value); }
          else if (f.type === 'lines') payload[f.key] = lines.parse(el.value);
          else if (f.type === 'datetime') payload[f.key] = el.value ? new Date(el.value).toISOString() : null;
          else if (f.type === 'file') {
            const file = el.files[0];
            if (file) payload[f.key] = await upload(file);
          } else payload[f.key] = el.value.trim() === '' ? null : el.value.trim();
        }
        const query = row ? supabase.from(res.table).update(payload).eq('id', row.id) : supabase.from(res.table).insert(payload);
        const { error } = await query;
        if (error) throw error;
        mount(formBox);
        redraw();
      } catch (error) {
        mount(out, notice(error.message, 'error'));
      }
    });
    mount(formBox, form);
    form.scrollIntoView({ behavior: 'smooth' });
  }

  mount(root,
    h('div', { class: 'section-head' }, h('h2', {}, res.title), h('button', { class: 'btn btn-primary', type: 'button', onclick: () => openForm() }, 'Novo')),
    formBox, list);
  drawList(rows);
}

async function upload(file) {
  if (file.size > 8 * 1024 * 1024) throw new Error('Imagem maior que 8 MB.');
  const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const { error } = await supabase.storage.from('gallery').upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return supabase.storage.from('gallery').getPublicUrl(path).data.publicUrl;
}

async function showComments() {
  const body = h('div', { class: 'card pad-0' });
  const load = async () => {
    const rows = await must(supabase.from('comments')
      .select('id, content, is_hidden, created_at, photos(title), profiles(minecraft_username)')
      .order('created_at', { ascending: false }).limit(100));
    mount(body, rows.length ? h('table', {},
      h('thead', {}, h('tr', {}, ['Quem', 'Foto', 'Comentario', 'Quando', ''].map((t) => h('th', {}, t)))),
      h('tbody', {}, rows.map((c) => h('tr', {},
        h('td', {}, c.profiles?.minecraft_username || '—'), h('td', {}, c.photos?.title || '—'),
        h('td', {}, c.is_hidden ? '[oculto] ' : '', c.content), h('td', {}, date(c.created_at)),
        h('td', { class: 'num' },
          h('button', { class: 'btn btn-sm', type: 'button', onclick: async () => {
            await supabase.from('comments').update({ is_hidden: !c.is_hidden, moderation_reason: c.is_hidden ? null : 'Moderado pela staff' }).eq('id', c.id);
            load();
          } }, c.is_hidden ? 'Mostrar' : 'Ocultar'), ' ',
          h('button', { class: 'btn btn-sm btn-danger', type: 'button', onclick: async () => {
            if (confirm('Excluir comentario?')) { await supabase.from('comments').delete().eq('id', c.id); load(); }
          } }, 'Excluir')))))) : empty('Sem comentarios.'));
  };
  mount(root, h('div', { class: 'section-head' }, h('h2', {}, 'Comentarios')), body);
  await load();
}

async function showAudit() {
  const rows = await must(supabase.from('audit_log').select('*').order('created_at', { ascending: false }).limit(100));
  mount(root, h('div', { class: 'section-head' }, h('h2', {}, 'Auditoria')),
    h('div', { class: 'card pad-0' }, rows.length ? h('table', {},
      h('thead', {}, h('tr', {}, ['Quando', 'Acao', 'Tabela', 'Registro'].map((t) => h('th', {}, t)))),
      h('tbody', {}, rows.map((r) => h('tr', {}, h('td', {}, date(r.created_at)), h('td', {}, r.action), h('td', {}, r.table_name), h('td', {}, r.row_id ?? '')))))
      : empty('Nenhuma acao registrada.')));
}

boot();
