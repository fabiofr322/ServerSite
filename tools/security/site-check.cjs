// Security checks against a PUBLISHED site (default: the official one). Read-only: only GET/HEAD and a few
// harmless POSTs with invalid data that must be refused. Usage: node tools/security/site-check.cjs [baseUrl]
const BASE = (process.argv[2] || 'https://www.fr32survival.com').replace(/\/$/, '');
const SUPABASE = process.env.SUPABASE_URL || 'https://vjyiqxhlkypuuzgalbya.supabase.co';
const ANON = process.env.SUPABASE_ANON_KEY || 'sb_publishable_GPwm03Bm_-4K96SV-93AJw_3pWXJHH7';

let failures = 0;
const ok = (name, pass, detail = '') => { if (!pass) failures += 1; console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  -> ' + detail : ''}`); };
const get = (path, init = {}) => fetch(BASE + path, { redirect: 'manual', ...init });

(async () => {
  console.log(`Alvo: ${BASE}\n`);

  console.log('--- 1) Arquivos privados NAO podem ser publicos (esperado 404) ---');
  const privatePaths = ['/README.md', '/package.json', '/netlify.toml', '/.env', '/.env.example', '/.git/config', '/.gitignore',
    '/supabase/migrations/001_core_auth_roles.sql', '/supabase/migrations/007_enforce_mfa.sql', '/netlify/functions/player-sync.js',
    '/netlify/lib/supabase.js', '/docs/PLUGIN_API.md', '/tools/preview.cjs', '/tools/security/site-check.cjs', '/tests/validate.test.js',
    '/source-images/Images/7_Temporada/iamgem_fundo.png', '/Images/7_Temporada/iamgem_fundo.png', '/_headers', '/_redirects',
    '/SECURITY_SETUP.md', '/NETLIFY_GUIDE.md', '/player_hub_schema.sql', '/security_hardening.sql', '/admin_schema.sql', '/ranks.json',
    '/script.js', '/style.css', '/public/index.html', '/node_modules/', '/.netlify/functions/', '/.well-known/../README.md'];
  for (const p of privatePaths) {
    const r = await get(p);
    const body = r.status === 200 ? (await r.text()).slice(0, 200) : '';
    // Netlify serves the SPA fallback only if a redirect rule exists; we have none, so anything but 404 is a leak.
    ok(p, r.status === 404 || r.status === 403, String(r.status) + (r.status === 200 ? ` ("${body.replace(/\s+/g, ' ').slice(0, 50)}")` : ''));
  }

  console.log('\n--- 2) Site publico funciona (esperado 200) ---');
  for (const p of ['/', '/js/main.js', '/css/style.css', '/admin/', '/icon/Fr32_Icon.png', '/img/640/Images/7_Temporada/iamgem_fundo.webp']) {
    const r = await get(p); ok(p, r.status === 200, String(r.status));
  }

  console.log('\n--- 3) Cabecalhos de seguranca ---');
  const home = await get('/');
  const h = (name) => home.headers.get(name) || '';
  const csp = h('content-security-policy');
  ok('Content-Security-Policy presente', csp.length > 0);
  ok('CSP sem script inline/eval (script-src nao tem unsafe-inline/unsafe-eval)', !/script-src[^;]*'unsafe-(inline|eval)'/.test(csp));
  ok("CSP: default-src 'self'", /default-src 'self'/.test(csp));
  ok('CSP: frame-ancestors none (anti clickjacking)', /frame-ancestors 'none'/.test(csp));
  ok('CSP: object-src none', /object-src 'none'/.test(csp));
  ok('Strict-Transport-Security (HTTPS forcado)', /max-age=\d{7,}/.test(h('strict-transport-security')), h('strict-transport-security'));
  ok('X-Content-Type-Options: nosniff', h('x-content-type-options') === 'nosniff');
  ok('Referrer-Policy definida', h('referrer-policy').length > 0, h('referrer-policy'));
  ok('Permissions-Policy bloqueia camera/microfone/geolocalizacao', /camera=\(\)/.test(h('permissions-policy')));
  ok('Cross-Origin-Opener-Policy', h('cross-origin-opener-policy').length > 0, h('cross-origin-opener-policy'));
  const admin = await get('/admin/');
  ok('/admin/ com noindex e sem cache', /noindex/.test(admin.headers.get('x-robots-tag') || '') && /no-store/.test(admin.headers.get('cache-control') || ''));
  const http = await fetch(BASE.replace('https://', 'http://') + '/', { redirect: 'manual' }).catch(() => null);
  if (http) ok('HTTP redireciona para HTTPS', [301, 302, 307, 308].includes(http.status) && /^https:/.test(http.headers.get('location') || ''), `${http.status} ${http.headers.get('location') || ''}`);
  ok('Nenhuma chave service_role / segredo no HTML nem em /js/config.js',
    !/service_role|sb_secret_|SUPABASE_SERVICE_ROLE/i.test(await home.clone().text() + await (await get('/js/config.js')).text()));

  console.log('\n--- 4) API do plugin (deve recusar tudo sem o token certo) ---');
  const json = { 'content-type': 'application/json' };
  let r = await get('/api/player-sync');
  ok('GET /api/player-sync recusado (405)', r.status === 405, String(r.status));
  r = await get('/api/player-sync', { method: 'POST', headers: json, body: JSON.stringify({ player: { uuid: '069a79f4-44e9-4726-a5be-fca90e38aaf5', username: 'invasor' } }) });
  ok('POST player-sync sem token recusado (401/500, nunca 200)', [401, 500].includes(r.status), String(r.status));
  r = await get('/api/player-sync', { method: 'POST', headers: { ...json, 'x-bridge-token': 'frgroup' }, body: JSON.stringify({ player: { uuid: '069a79f4-44e9-4726-a5be-fca90e38aaf5', username: 'invasor' } }) });
  ok('token antigo fraco ("frgroup") NAO funciona mais', r.status !== 200, String(r.status));
  r = await get('/api/player-sync', { method: 'POST', headers: { ...json, 'x-bridge-token': '' }, body: 'nao-e-json' });
  ok('corpo invalido recusado sem vazar erro interno', r.status >= 400 && !/stack|at .*\.js|supabase\.co|service_role/i.test(await r.text()), String(r.status));
  r = await get('/api/player-verification/confirm', { method: 'POST', headers: json, body: JSON.stringify({ uuid: '069a79f4-44e9-4726-a5be-fca90e38aaf5', code: 'FR32-AAAA-BBBB-CCCC' }) });
  ok('confirm sem token recusado', [401, 500].includes(r.status), String(r.status));
  r = await get('/api/player-verification/start', { method: 'POST', headers: json, body: JSON.stringify({ player_id: '069a79f4-44e9-4726-a5be-fca90e38aaf5' }) });
  ok('start sem login recusado (401)', r.status === 401, String(r.status));
  r = await get('/api/player-verification/start', { method: 'POST', headers: { ...json, authorization: 'Bearer token.falso.aqui' }, body: JSON.stringify({ player_id: '069a79f4-44e9-4726-a5be-fca90e38aaf5' }) });
  ok('start com sessao falsa recusado', [401, 500].includes(r.status), String(r.status));
  for (const route of ['/api/ranks', '/api/clans', '/api/player-search', '/api/player-profile']) {
    r = await get(route); ok(`rota antiga removida: ${route}`, r.status === 404, String(r.status));
  }
  r = await get('/api/player-sync', { method: 'OPTIONS', headers: { origin: 'https://site-malicioso.example', 'access-control-request-method': 'POST' } });
  ok('API nao libera CORS para qualquer site', (r.headers.get('access-control-allow-origin') || '') !== '*', r.headers.get('access-control-allow-origin') || 'sem cabecalho');

  console.log('\n--- 5) Banco (Supabase) com a chave publica ---');
  const sb = (path, init = {}) => fetch(`${SUPABASE}/rest/v1/${path}`, { ...init, headers: { apikey: ANON, authorization: `Bearer ${ANON}`, 'content-type': 'application/json', ...(init.headers || {}) } });
  for (const t of ['photos', 'products', 'rules', 'staff_members']) { r = await sb(`${t}?select=id&limit=1`); ok(`leitura publica de ${t}`, r.status === 200, String(r.status)); }
  for (const [t, body] of [['photos', { season_id: 1, title: 'x', image_url: 'https://x.co/a.png', author_name: 'h' }], ['rules', { title: 'hack', body: 'hackhack' }], ['staff_roles', { user_id: '00000000-0000-0000-0000-000000000000', role: 'super_admin' }], ['staff_members', { minecraft_username: 'invasor', role: 'Dono' }]]) {
    r = await sb(t, { method: 'POST', body: JSON.stringify(body), headers: { prefer: 'return=minimal' } }); ok(`escrita anonima em ${t} bloqueada`, r.status === 401 || r.status === 403, String(r.status));
  }
  for (const t of ['player_verifications', 'audit_log', 'monitor_snapshots']) { r = await sb(`${t}?select=*`); const d = await r.json().catch(() => []); ok(`${t} nao expoe dados`, r.status >= 400 || (Array.isArray(d) && d.length === 0), `${r.status}`); }
  r = await sb('rpc/is_admin', { method: 'POST', body: '{}' }); ok('anonimo nao e admin (is_admin = false)', (await r.text()) === 'false');
  r = await sb('products?slug=eq.onix', { method: 'PATCH', body: JSON.stringify({ price: 0 }), headers: { prefer: 'return=representation' } });
  const patched = await r.json().catch(() => []); ok('anonimo nao altera precos', !Array.isArray(patched) || patched.length === 0, String(r.status));

  console.log(`\n${failures === 0 ? 'Tudo certo.' : failures + ' verificacao(oes) falharam.'}`);
  process.exit(failures === 0 ? 0 : 1);
})().catch((e) => { console.error('ERRO NO TESTE:', e.message); process.exit(2); });
