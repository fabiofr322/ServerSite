// 2FA enforcement test against the REAL Supabase project (database level, no browser).
// Proves that a password-only (aal1) session of a 2FA account cannot write anything, which is exactly what
// "log in, then close the 2FA window" would try. Run it against a staging/test project, never production data.
//
// Needs a throwaway CONFIRMED user that is also in public.staff_roles (create it in the Supabase SQL editor), then:
//   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_ANON_KEY=sb_publishable_... E2E_EMAIL=... E2E_PASSWORD=... node tools/security/mfa-db-test.cjs
// The user must start WITHOUT a 2FA factor. Delete the user afterwards.
const crypto = require('crypto');
const URL_ = process.env.SUPABASE_URL;
const ANON = process.env.SUPABASE_ANON_KEY;
const EMAIL = process.env.E2E_EMAIL;
const PASSWORD = process.env.E2E_PASSWORD;
if (!URL_ || !ANON || !EMAIL || !PASSWORD) { console.error('Defina SUPABASE_URL, SUPABASE_ANON_KEY, E2E_EMAIL e E2E_PASSWORD (veja o topo do arquivo).'); process.exit(2); }

const results = [];
const check = (name, ok, extra = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  -> ' + extra : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(path, { method = 'GET', token, body, headers = {} } = {}) {
  const res = await fetch(URL_ + path, {
    method,
    headers: { apikey: ANON, authorization: `Bearer ${token || ANON}`, 'content-type': 'application/json', prefer: 'return=representation', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await res.text();
  let data; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: res.status, data };
}

const login = async () => {
  const r = await api('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: EMAIL, password: PASSWORD } });
  if (!r.data?.access_token) throw new Error('login failed: ' + JSON.stringify(r.data).slice(0, 200));
  return r.data.access_token;
};
const claim = (token, name) => JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())[name];

function base32decode(s) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = ''; const out = [];
  for (const c of s.replace(/=+$/, '').toUpperCase()) bits += alphabet.indexOf(c).toString(2).padStart(5, '0');
  for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(out);
}
function totp(secret, offset = 0) {
  const counter = Math.floor(Date.now() / 1000 / 30) + offset;
  const buf = Buffer.alloc(8); buf.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac('sha1', base32decode(secret)).update(buf).digest();
  const o = h[19] & 0xf;
  return String(((h.readUInt32BE(o) & 0x7fffffff) % 1e6)).padStart(6, '0');
}

const isBlocked = (r) => r.status >= 400 || (Array.isArray(r.data) && r.data.length === 0);
const announcement = { type: 'news', title: 'e2e teste', tag: 'e2e', content: 'registro temporario do teste' };

(async () => {
  const photo = (await api('/rest/v1/photos?select=id&limit=1')).data[0];

  console.log('--- A) sem 2FA ativado (sessao aal1) ---');
  let t = await login();
  check('login por senha gera sessao aal1', claim(t, 'aal') === 'aal1');
  check('admin NAO consegue escrever em aal1 (admin exige 2FA)', isBlocked(await api('/rest/v1/announcements', { method: 'POST', token: t, body: announcement })));
  let r = await api('/rest/v1/likes', { method: 'POST', token: t, body: { photo_id: photo.id } });
  check('usuario sem 2FA pode curtir normalmente', r.status === 201, String(r.status));
  await api(`/rest/v1/likes?photo_id=eq.${photo.id}`, { method: 'DELETE', token: t });

  console.log('--- B) ativando o 2FA ---');
  r = await api('/auth/v1/factors', { method: 'POST', token: t, body: { factor_type: 'totp', friendly_name: 'e2e' } });
  const factorId = r.data?.id; const secret = r.data?.totp?.secret;
  check('cadastro do autenticador devolve segredo e QR', Boolean(factorId && secret && String(r.data.totp.qr_code).trim().startsWith('<?xml') || String(r.data.totp.qr_code).trim().startsWith('<svg')));
  const ch = await api(`/auth/v1/factors/${factorId}/challenge`, { method: 'POST', token: t, body: {} });
  const bad = await api(`/auth/v1/factors/${factorId}/verify`, { method: 'POST', token: t, body: { challenge_id: ch.data.id, code: '000000' } });
  check('codigo errado e recusado', bad.status >= 400, String(bad.status));
  const ch2 = await api(`/auth/v1/factors/${factorId}/challenge`, { method: 'POST', token: t, body: {} });
  const ok = await api(`/auth/v1/factors/${factorId}/verify`, { method: 'POST', token: t, body: { challenge_id: ch2.data.id, code: totp(secret) } });
  const aal2 = ok.data?.access_token;
  check('codigo correto ativa o 2FA e devolve sessao aal2', claim(aal2 || '', 'aal') === 'aal2');

  console.log('--- C) com o codigo (sessao aal2) ---');
  r = await api('/rest/v1/announcements', { method: 'POST', token: aal2, body: announcement });
  check('admin com 2FA consegue escrever', r.status === 201, String(r.status));
  if (r.data?.[0]?.id) await api(`/rest/v1/announcements?id=eq.${r.data[0].id}`, { method: 'DELETE', token: aal2 });
  r = await api('/rest/v1/likes', { method: 'POST', token: aal2, body: { photo_id: photo.id } });
  check('usuario com 2FA e aal2 consegue curtir', r.status === 201, String(r.status));
  await api(`/rest/v1/likes?photo_id=eq.${photo.id}`, { method: 'DELETE', token: aal2 });

  console.log('--- D) O ATAQUE: entrou so com a senha e "fechou o X" (aal1, conta COM 2FA) ---');
  t = await login();
  check('nova sessao so de senha e aal1', claim(t, 'aal') === 'aal1');
  check('admin so com senha NAO escreve', isBlocked(await api('/rest/v1/announcements', { method: 'POST', token: t, body: announcement })));
  r = await api('/rest/v1/likes', { method: 'POST', token: t, body: { photo_id: photo.id } });
  check('so com senha NAO consegue curtir', r.status >= 400, String(r.status));
  r = await api('/rest/v1/comments', { method: 'POST', token: t, body: { photo_id: photo.id, content: 'invasor' } });
  check('so com senha NAO consegue comentar', r.status >= 400, String(r.status));
  r = await api(`/rest/v1/profiles?id=eq.${claim(t, 'sub')}`, { method: 'PATCH', token: t, body: { minecraft_username: 'invasor1' } });
  check('so com senha NAO consegue alterar o perfil', isBlocked(r));
  r = await api('/rest/v1/audit_log?select=id&limit=1', { token: t });
  check('so com senha NAO le o log de auditoria', Array.isArray(r.data) ? r.data.length === 0 : r.status >= 400);
  r = await api(`/auth/v1/factors/${factorId}`, { method: 'DELETE', token: t });
  check('so com senha NAO consegue DESATIVAR o 2FA', r.status >= 400, String(r.status));
  r = await api('/rest/v1/photos?select=id&limit=1', { token: t });
  check('leitura publica continua funcionando', r.status === 200 && r.data.length === 1);

  console.log('--- E) volta ao normal depois do codigo ---');
  const ch3 = await api(`/auth/v1/factors/${factorId}/challenge`, { method: 'POST', token: t, body: {} });
  let verified = await api(`/auth/v1/factors/${factorId}/verify`, { method: 'POST', token: t, body: { challenge_id: ch3.data.id, code: totp(secret) } });
  if (!verified.data?.access_token) { await sleep(31000); const c4 = await api(`/auth/v1/factors/${factorId}/challenge`, { method: 'POST', token: t, body: {} }); verified = await api(`/auth/v1/factors/${factorId}/verify`, { method: 'POST', token: t, body: { challenge_id: c4.data.id, code: totp(secret) } }); }
  const aal2b = verified.data?.access_token;
  check('depois de digitar o codigo a sessao vira aal2', claim(aal2b || '', 'aal') === 'aal2');
  r = await api('/rest/v1/announcements', { method: 'POST', token: aal2b, body: announcement });
  check('e o admin volta a conseguir escrever', r.status === 201, String(r.status));
  if (r.data?.[0]?.id) await api(`/rest/v1/announcements?id=eq.${r.data[0].id}`, { method: 'DELETE', token: aal2b });

  const passed = results.filter(Boolean).length;
  console.log(`\n${passed}/${results.length} verificacoes passaram`);
  process.exit(passed === results.length ? 0 : 1);
})().catch((e) => { console.error('ERRO NO TESTE:', e.message); process.exit(2); });
