// 2FA UI test in a real headless Chrome: login, enable 2FA (QR), code screen without a close button, trying to
// navigate away, wrong/right code, and "Cancel" really signing out. Run `node tools/preview.cjs` first.
//   E2E_EMAIL=... E2E_PASSWORD=... node tools/security/mfa-ui-test.cjs
// Same throwaway user rules as mfa-db-test.cjs (confirmed user in public.staff_roles, starting WITHOUT 2FA).
const { spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const BASE = 'http://127.0.0.1:4173';
const EMAIL = process.env.E2E_EMAIL;
const PASSWORD = process.env.E2E_PASSWORD;
if (!EMAIL || !PASSWORD) { console.error('Defina E2E_EMAIL e E2E_PASSWORD (veja o topo do arquivo).'); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, extra = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  -> ' + extra : ''}`); };

function base32decode(s) { const a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = ''; const out = []; for (const c of s.toUpperCase()) bits += a.indexOf(c).toString(2).padStart(5, '0'); for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2)); return Buffer.from(out); }
function totp(secret) { const buf = Buffer.alloc(8); buf.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000))); const h = crypto.createHmac('sha1', base32decode(secret)).update(buf).digest(); const o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0'); }

(async () => {
  const proc = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', ['--remote-debugging-port=9446', `--user-data-dir=${fs.mkdtempSync(path.join(os.tmpdir(), 'cdp-'))}`, '--headless=new', '--disable-gpu', '--no-first-run', '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
  let t; for (let i = 0; i < 50 && !t; i++) { await sleep(200); try { t = (await (await fetch('http://127.0.0.1:9446/json')).json()).find((x) => x.type === 'page'); } catch { /* wait */ } }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener('open', r));
  let id = 0; const pend = new Map(); const errors = [];
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); });
  const send = (method, params = {}) => new Promise((r) => { const n = ++id; pend.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  const ev = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

  const fill = (sel, value) => ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); el.value = ${JSON.stringify(value)}; el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  const click = (sel) => ev(`document.querySelector(${JSON.stringify(sel)}).click(); true`);
  const clickText = (text) => ev(`(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes(${JSON.stringify(text)})); if (!b) return false; b.click(); return true; })()`);
  const text = () => ev(`document.getElementById('app').innerText`);
  const submit = () => ev(`document.querySelector('#app form').requestSubmit(); true`);
  const goto = async (hash) => { await ev(`location.hash = ${JSON.stringify(hash)}; true`); await sleep(1800); };
  const login = async () => { await goto('#/conta'); await fill('input[type=email]', EMAIL); await fill('input[type=password]', PASSWORD); await submit(); await sleep(3000); };

  await send('Page.navigate', { url: `${BASE}/#/conta` }); await sleep(3500);
  await ev('localStorage.clear(); true'); await send('Page.reload'); await sleep(3000);

  console.log('--- 1) login sem 2FA e ativacao pela tela ---');
  await login();
  let body = await text();
  check('entra na conta e mostra o convite para ativar o 2FA', /Ativar 2FA/.test(body));
  await clickText('Ativar 2FA'); await sleep(2500);
  const qrOk = await ev(`(() => { const i = document.querySelector('.mfa-qr'); return Boolean(i && i.src.startsWith('data:image/svg+xml') && i.naturalWidth > 0); })()`);
  check('QR code aparece na tela', qrOk);
  const secret = await ev(`document.querySelector('.mfa-box code').textContent`);
  check('chave manual aparece', Boolean(secret && secret.length >= 16));
  await fill('#mfa-code', totp(secret)); await submit(); await sleep(3500);
  body = await text();
  check('depois do codigo o 2FA fica ATIVO', /ativa/.test(body) && /Desativar 2FA/.test(body));

  console.log('--- 2) sair e entrar de novo: tela do codigo ---');
  await clickText('Sair'); await sleep(2000);
  await login();
  body = await text();
  check('mostra a tela "Verificacao em duas etapas"', /Verificação em duas etapas/.test(body));
  const hasClose = await ev(`document.querySelectorAll('.close, .close-modal, [aria-label=Fechar]').length`);
  check('a tela do codigo NAO tem botao X/fechar', hasClose === 0);
  const dashboardHidden = !(await text()).includes('Desativar 2FA') && !(await text()).includes('Painel administrativo');
  check('o painel da conta NAO aparece antes do codigo', dashboardHidden);

  console.log('--- 3) tentando "pular": ir para outra pagina ---');
  await goto('#/galeria');
  const route = await ev('location.hash');
  check('navegar para outra pagina manda de volta para o codigo', route === '#/conta', route);
  body = await text();
  check('continua na tela do codigo', /Verificação em duas etapas/.test(body));
  const adminMsg = await (async () => { await send('Page.navigate', { url: `${BASE}/admin/` }); await sleep(3500); return ev(`document.getElementById('admin').innerText`); })();
  check('o painel admin recusa sessao sem 2FA', /2FA/.test(adminMsg) && !/Anuncios/.test(adminMsg), adminMsg.slice(0, 70).replace(/\n/g, ' '));
  await send('Page.navigate', { url: `${BASE}/#/conta` }); await sleep(3000);

  console.log('--- 4) codigo errado, depois certo ---');
  await fill('#mfa-code', '000000'); await submit(); await sleep(2500);
  body = await text();
  check('codigo errado mostra erro e continua pedindo', /incorreto|expirado/i.test(body) && /Verificação em duas etapas/.test(body));
  await fill('#mfa-code', totp(secret)); await submit(); await sleep(3500);
  body = await text();
  check('codigo certo libera a conta', /Desativar 2FA/.test(body));

  console.log('--- 5) "Cancelar e sair" realmente encerra a sessao ---');
  await clickText('Sair'); await sleep(1500);
  await login();
  await clickText('Cancelar e sair'); await sleep(2500);
  body = await text();
  const hasToken = await ev(`Object.keys(localStorage).some((k) => k.includes('auth-token') && localStorage.getItem(k))`);
  check('volta para o login e a sessao some do navegador', /Bem-vindo de volta/.test(body) && !hasToken);

  check('nenhum erro de JavaScript durante o teste', errors.length === 0, errors[0] || '');
  const passed = results.filter(Boolean).length;
  console.log(`\n${passed}/${results.length} verificacoes passaram`);
  ws.close(); proc.kill(); process.exit(passed === results.length ? 0 : 1);
})().catch((e) => { console.error('ERRO NO TESTE:', e.message); process.exit(2); });
