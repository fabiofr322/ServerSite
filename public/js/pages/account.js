import { supabase, currentSession, isAdmin } from '../supabase.js';
import { h, mount, notice, head } from '../ui.js';
import { icon } from '../icons.js';
import { mascot } from '../mascot.js';
import { redeemCode, normalizeCode } from '../link.js';
import { needsChallenge, verifiedFactor, verifyCode, startEnrollment, disable, translateMfa } from '../mfa.js';

const ART = '/img/1600/Images/7_Temporada/vila_grega3_kell_fabio.webp';

export async function renderAccount(root) {
  mount(root, h('section', { class: 'page' }, h('div', { class: 'container' }, h('div', { class: 'skeleton', style: 'min-height:420px' }))));
  const session = await currentSession();
  if (!session) return renderAuth(root);
  // Password was accepted but the 2FA code was not given yet: the ONLY thing available is the code screen.
  if (await needsChallenge()) return renderChallenge(root);
  return renderDashboard(root, session);
}

function shell(root, ...content) {
  mount(root, h('section', { class: 'page' }, h('div', { class: 'container' },
    h('div', { class: 'auth fade-up' },
      h('div', { class: 'art' },
        h('img', { src: ART, alt: '' }),
        mascot({ size: 130 }),
        h('span', { class: 'eyebrow' }, 'Sua conta'),
        h('h2', { style: 'font-size:clamp(1.6rem,3vw,2.4rem)' }, 'Faça parte da ', h('span', { class: 'grad-text' }, 'comunidade')),
        h('p', { class: 'muted', style: 'margin:0' }, 'Curta e comente fotos, verifique seu perfil de jogador e personalize sua biografia.')),
      ...content))));
}

function renderAuth(root) {
  let mode = 'login';
  const email = h('input', { type: 'email', required: true, autocomplete: 'email', placeholder: 'voce@email.com' });
  const password = h('input', { type: 'password', required: true, minlength: '8', autocomplete: 'current-password', placeholder: 'Mínimo de 8 caracteres' });
  const nick = h('input', { maxlength: '16', pattern: '[A-Za-z0-9_.]{3,16}', placeholder: 'Seu nick no Minecraft (opcional)', autocomplete: 'username' });
  const nickRow = h('div', { hidden: true }, h('label', {}, 'Nick do Minecraft'), nick);
  const out = h('div', {});
  const title = h('h2', { style: 'font-size:1.6rem' }, 'Bem-vindo de volta');
  const submit = h('button', { class: 'btn btn-primary btn-lg', type: 'submit', style: 'margin-top:20px;width:100%' }, icon('login'), 'Entrar');
  const loginTab = h('button', { type: 'button', 'aria-pressed': 'true' }, 'Entrar');
  const signupTab = h('button', { type: 'button', 'aria-pressed': 'false' }, 'Criar conta');

  const setMode = (next) => {
    mode = next;
    loginTab.setAttribute('aria-pressed', String(mode === 'login'));
    signupTab.setAttribute('aria-pressed', String(mode === 'signup'));
    nickRow.hidden = mode === 'login';
    title.textContent = mode === 'login' ? 'Bem-vindo de volta' : 'Criar sua conta';
    submit.replaceChildren(icon(mode === 'login' ? 'login' : 'sparkles'), mode === 'login' ? 'Entrar' : 'Criar conta');
    password.autocomplete = mode === 'login' ? 'current-password' : 'new-password';
    mount(out);
  };
  loginTab.addEventListener('click', () => setMode('login'));
  signupTab.addEventListener('click', () => setMode('signup'));

  const form = h('form', {},
    h('div', { class: 'switch' }, loginTab, signupTab),
    title,
    h('label', {}, 'E-mail'), email, h('label', {}, 'Senha'), password, nickRow, submit, out);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    submit.disabled = true;
    const credentials = { email: email.value.trim(), password: password.value };
    const { data, error } = mode === 'login'
      ? await supabase.auth.signInWithPassword(credentials)
      : await supabase.auth.signUp({ ...credentials, options: { data: nick.value.trim() ? { minecraft_username: nick.value.trim() } : {} } });
    submit.disabled = false;
    if (error) return mount(out, notice(translate(error.message), 'error'));
    if (mode === 'signup' && !data.session) return mount(out, notice('Conta criada! Confirme pelo link que enviamos para o seu e-mail.', 'ok'));
    renderAccount(root); // decides between the 2FA code screen and the dashboard
  });
  shell(root, form);
}

function translate(message) {
  if (/invalid login/i.test(message)) return 'E-mail ou senha incorretos.';
  if (/already registered/i.test(message)) return 'Este e-mail já tem uma conta.';
  if (/email not confirmed/i.test(message)) return 'Confirme seu e-mail antes de entrar.';
  return message;
}

// -------------------------------------------------------------------- 2FA code screen (no way to skip it)
async function renderChallenge(root) {
  const factor = await verifiedFactor();
  const out = h('div', {});
  const input = codeInput();
  const submit = h('button', { class: 'btn btn-primary btn-lg', type: 'submit', style: 'margin-top:20px;width:100%' }, icon('shield'), 'Verificar código');
  const cancel = h('button', { class: 'btn', type: 'button', style: 'margin-top:10px;width:100%' }, 'Cancelar e sair');

  const form = h('form', {},
    h('h2', { style: 'font-size:1.6rem' }, 'Verificação em duas etapas'),
    h('p', { class: 'muted' }, 'Digite o código de 6 dígitos do seu app autenticador para concluir o login. Enquanto isso, sua conta continua protegida.'),
    h('label', { for: 'mfa-code' }, 'Código'), input, submit, cancel, out);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!factor) return mount(out, notice('Nenhum autenticador encontrado. Saia e entre de novo.', 'error'));
    submit.disabled = true;
    const error = await verifyCode(factor.id, input.value);
    submit.disabled = false;
    if (error) { input.value = ''; input.focus(); return mount(out, notice(translateMfa(error), 'error')); }
    renderAccount(root);
  });
  // "Cancel" really logs out: the password-only session is destroyed, not hidden.
  cancel.addEventListener('click', async () => { await supabase.auth.signOut(); renderAccount(root); });
  shell(root, form);
  input.focus();
}

const codeInput = () => h('input', { id: 'mfa-code', inputmode: 'numeric', autocomplete: 'one-time-code', pattern: '[0-9 ]{6,7}', maxlength: '7', required: true, placeholder: '000 000', class: 'mfa-code' });

// -------------------------------------------------------------------- dashboard
async function renderDashboard(root, session) {
  const [{ data: profile }, { data: linked }, admin, factor] = await Promise.all([
    supabase.from('profiles').select('minecraft_username').eq('id', session.user.id).maybeSingle(),
    supabase.from('players').select('username, minecraft_uuid').eq('verified_user_id', session.user.id).order('verified_at', { ascending: true }),
    isAdmin(),
    verifiedFactor()
  ]);
  const players = linked || [];
  const player = players[0];
  const displayName = player?.username || profile?.minecraft_username || session.user.email.split('@')[0];
  const security = h('div', {});
  const linkBox = h('div', {});

  shell(root, h('div', { style: 'padding:44px;display:flex;flex-direction:column;gap:16px;justify-content:center' },
    h('div', { style: 'display:flex;gap:16px;align-items:center' },
      h('img', { src: head(player?.minecraft_uuid || displayName, 64), alt: '', width: '64', height: '64', style: 'border-radius:14px;image-rendering:pixelated' }),
      h('div', {}, h('h2', { style: 'font-size:1.5rem;margin:0' }, displayName), h('span', { class: 'muted' }, session.user.email))),
    players.length
      ? h('div', { class: 'notice ok' }, icon('verified'), players.length > 1 ? ' Perfis verificados: ' : ' Perfil verificado: ',
          ...players.flatMap((p, i) => [i ? ', ' : '', h('a', { href: `#/jogador/${encodeURIComponent(p.username)}`, style: 'font-weight:700' }, p.username)]))
      : h('div', { class: 'notice' }, 'Nenhum jogador vinculado. Use o formulário abaixo (comando ', h('b', {}, '/vincular'), ' no jogo), ou abra seu perfil em ', h('a', { href: '#/jogadores', style: 'color:var(--pink)' }, 'Jogadores'), ' e clique em "Este perfil é meu".'),
    linkBox,
    security,
    h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' },
      admin ? h('a', { class: 'btn btn-primary', href: '/admin/' }, icon('shield'), 'Painel administrativo') : null,
      h('button', { class: 'btn btn-danger', type: 'button', onclick: async () => { await supabase.auth.signOut(); renderAccount(root); } }, 'Sair'))));

  renderLink(linkBox, root);
  renderSecurity(security, root, factor);
}

// -------------------------------------------------------------------- 2FA settings (enable / disable)
function renderSecurity(box, root, factor) {
  const out = h('div', {});
  if (factor) {
    const disableBtn = h('button', { class: 'btn btn-sm btn-danger', type: 'button' }, 'Desativar 2FA');
    disableBtn.addEventListener('click', () => {
      // Turning 2FA off requires a fresh code, so a stolen password alone cannot remove it.
      const input = codeInput();
      const confirm = h('button', { class: 'btn btn-sm btn-danger', type: 'submit' }, 'Confirmar desativação');
      const form = h('form', { class: 'mfa-box' }, h('label', { for: 'mfa-code' }, 'Digite o código atual para desativar'), input, confirm);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const err = await verifyCode(factor.id, input.value) || await disable(factor.id);
        if (err) return mount(out, notice(translateMfa(err), 'error'));
        await supabase.auth.refreshSession();
        renderAccount(root);
      });
      mount(out, form);
      input.focus();
    });
    return mount(box, h('div', { class: 'notice ok' }, icon('shield'), ' Verificação em duas etapas ', h('b', {}, 'ativa'), '. ', disableBtn), out);
  }

  const enable = h('button', { class: 'btn btn-sm btn-primary', type: 'button' }, 'Ativar 2FA');
  enable.addEventListener('click', async () => {
    enable.disabled = true;
    try {
      const enrollment = await startEnrollment();
      const input = codeInput();
      const confirm = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Confirmar e ativar');
      const form = h('form', { class: 'mfa-box' },
        h('ol', { class: 'mfa-steps' },
          h('li', {}, 'Abra um app autenticador (Google Authenticator, Authy, Microsoft Authenticator...).'),
          h('li', {}, 'Escaneie o QR code ou digite a chave manualmente.'),
          h('li', {}, 'Digite o código de 6 dígitos que aparecer.')),
        enrollment.qr ? h('img', { class: 'mfa-qr', src: enrollment.qr, alt: 'QR code para o app autenticador', width: '180', height: '180' }) : null,
        h('p', { class: 'muted' }, 'Chave manual: ', h('code', {}, enrollment.secret)),
        h('label', { for: 'mfa-code' }, 'Código'), input, confirm);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const err = await verifyCode(enrollment.factorId, input.value);
        if (err) return mount(out, form, notice(translateMfa(err), 'error'));
        renderAccount(root);
      });
      mount(out, form);
      input.focus();
    } catch (error) {
      mount(out, notice(translateMfa(error.message), 'error'));
      enable.disabled = false;
    }
  });
  mount(box, h('div', { class: 'notice' }, icon('shield'), ' Proteja sua conta com verificação em duas etapas (2FA). ', enable), out);
}

// -------------------------------------------------------------------- vincular jogador (Java ou Bedrock) por codigo do jogo
export function renderLink(box, root) {
  const out = h('div', {});
  const input = h('input', { id: 'link-code', class: 'mfa-code', maxlength: '8', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', required: true, placeholder: 'K7M2QX', 'aria-describedby': 'link-help' });
  const submit = h('button', { class: 'btn btn-primary', type: 'submit' }, icon('verified'), 'Vincular jogador');
  const form = h('form', { class: 'mfa-box' },
    h('p', { id: 'link-help', class: 'muted', style: 'margin-top:0' },
      'Entre no servidor (Java ou Bedrock), digite ', h('b', {}, '/vincular'), ' e informe aqui o código de 6 caracteres. Vale por 10 minutos e só pode ser usado uma vez. Você pode vincular mais de um jogador (ex.: Java e Bedrock).'),
    h('label', { for: 'link-code' }, 'Código do jogo'), input, submit);
  input.addEventListener('input', () => { const p = input.selectionStart; input.value = normalizeCode(input.value).slice(0, 6); input.setSelectionRange(p, p); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    submit.disabled = true;
    const result = await redeemCode(supabase, input.value);
    submit.disabled = false;
    if (result.kind === 'ok') return renderAccount(root);
    input.value = '';
    input.focus();
    mount(out, notice(result.message, 'error'));
  });
  mount(box, h('div', { class: 'notice' }, icon('verified'), ' Vincule seu jogador ao site para comprar tags e aparecer no seu perfil.'), form, out);
}
