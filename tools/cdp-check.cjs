// Drives a real headless Chrome through the Chrome DevTools Protocol (no dependencies).
// Usage: node tools/cdp-check.cjs [baseUrl]   (needs Node 22+ and Chrome installed; start `node tools/preview.cjs` first)
// It opens each page at a real viewport, records console errors / failed requests, scrolls through the page
// and reports whether content ended up visible. Exit code 1 if anything looks broken.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const BASE = process.argv.slice(2).find((a) => a.startsWith('http')) || 'http://127.0.0.1:4173';
const CHROME = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium'
].find((p) => p && fs.existsSync(p));
if (!CHROME) { console.error('Chrome not found. Set CHROME_PATH.'); process.exit(2); }

const PORT = 9333;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function connect() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'cdp-'));
  const proc = spawn(CHROME, [`--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--headless=new', '--disable-gpu', '--no-first-run', '--window-size=1366,900', 'about:blank'], { stdio: 'ignore' });
  let target;
  for (let i = 0; i < 50 && !target; i++) {
    await sleep(200);
    try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === 'page'); } catch { /* not up yet */ }
  }
  if (!target) throw new Error('Chrome did not start');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve) => ws.addEventListener('open', resolve));
  let id = 0; const pending = new Map(); const listeners = [];
  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); } else listeners.forEach((fn) => fn(msg));
  });
  const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
  return { send, on: (fn) => listeners.push(fn), close: () => { ws.close(); proc.kill(); } };
}

const PAGES = [
  { hash: '#/', expect: ['.stats-strip b', '.bento .card', '.marquee figure', '.veteran'] },
  { hash: '#/galeria', expect: ['.photo'] },
  { hash: '#/rankings', expect: ['.card'] },
  { hash: '#/vip', expect: ['.product'] },
  { hash: '#/regras', expect: ['.rule-list li', '.faq-item'] },
  { hash: '#/equipe', expect: ['.staff-card'] },
  { hash: '#/novidades', expect: ['.news-item'] },
  { hash: '#/jogadores', expect: ['.search-box'] }
];

(async () => {
  const cdp = await connect();
  const problems = [];
  let current = '';
  cdp.on((m) => {
    if (m.method === 'Runtime.exceptionThrown') problems.push(`${current}: exception ${m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text}`);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') problems.push(`${current}: console.error ${m.params.args.map((a) => a.value || a.description).join(' ').slice(0, 160)}`);
    if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) problems.push(`${current}: HTTP ${m.params.response.status} ${m.params.response.url.slice(0, 110)}`);
    if (m.method === 'Network.loadingFailed' && !m.params.canceled && !process.argv.includes('--no-lenis')) problems.push(`${current}: request failed ${m.params.errorText}`);
  });
  await cdp.send('Runtime.enable'); await cdp.send('Network.enable'); await cdp.send('Page.enable');
  // Flags: --short (768px laptop screen), --mobile, --no-lenis (smooth-scroll CDN blocked)
  const flags = process.argv.slice(2).filter((a) => a.startsWith('--'));
  const mobile = flags.includes('--mobile');
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1366, height: flags.includes('--short') ? 640 : 900 };
  await cdp.send('Emulation.setDeviceMetricsOverride', { ...viewport, deviceScaleFactor: 1, mobile });
  const blocked = [flags.includes('--no-lenis') && '*lenis*'].filter(Boolean);
  if (blocked.length) await cdp.send('Network.setBlockedURLs', { urls: blocked });
  console.log('viewport', JSON.stringify(viewport), flags.join(' '));

  const evaluate = async (expression) => (await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;

  for (const page of PAGES) {
    current = page.hash;
    await cdp.send('Page.navigate', { url: `${BASE}/${page.hash}` });
    await sleep(3500);
    // scroll down in steps like a real visitor
    const height = await evaluate('document.documentElement.scrollHeight');
    for (let y = 0; y < height; y += 500) { await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 600, y: 400, deltaX: 0, deltaY: 500 }); await sleep(250); }
    await sleep(1200);
    const report = await evaluate(`(() => {
      const out = {};
      for (const sel of ${JSON.stringify(page.expect)}) {
        const els = [...document.querySelectorAll(sel)];
        const hidden = els.filter((e) => { const s = getComputedStyle(e); const r = e.closest('[data-reveal]'); return s.visibility === 'hidden' || (r && getComputedStyle(r).opacity < 0.5); }).length;
        out[sel] = { found: els.length, hidden };
      }
      const counters = [...document.querySelectorAll('.stats-strip b')].map((b) => b.textContent);
      return { out, counters, scrollWidth: document.documentElement.scrollWidth, innerWidth };
    })()`);
    for (const [sel, r] of Object.entries(report.out)) {
      if (r.found === 0) problems.push(`${page.hash}: nada encontrado para ${sel}`);
      else if (r.hidden > 0) problems.push(`${page.hash}: ${r.hidden}/${r.found} de ${sel} ficaram invisiveis`);
    }
    if (page.hash === '#/' && report.counters.some((c) => c === '0')) problems.push(`#/: contador ficou em 0 (${report.counters.join(', ')})`);
    if (report.scrollWidth > report.innerWidth + 1) problems.push(`${page.hash}: rolagem horizontal (${report.scrollWidth} > ${report.innerWidth})`);
    console.log(page.hash.padEnd(14), JSON.stringify(report.out), 'counters:', report.counters.join('/'));
  }

  // ---- SPA navigation: change the hash inside one loaded page, like a visitor clicking the menu
  current = 'spa';
  await cdp.send('Page.navigate', { url: `${BASE}/#/` });
  await sleep(3000);
  const route = ['#/galeria', '#/', '#/rankings', '#/vip', '#/galeria', '#/regras', '#/'];
  for (const hash of route) {
    await evaluate(`location.hash = ${JSON.stringify(hash)}; 0`);
    await sleep(2600);
    const height = await evaluate('document.documentElement.scrollHeight');
    for (let y = 0; y < Math.min(height, 20000); y += 500) { await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 600, y: 400, deltaX: 0, deltaY: 500 }); await sleep(200); }
    await sleep(1000);
    const r = await evaluate(`(() => {
      const reveals = [...document.querySelectorAll('#app [data-reveal]')];
      const hidden = reveals.filter((e) => getComputedStyle(e).opacity < 0.5).length;
      const imgs = [...document.querySelectorAll('#app img')];
      const broken = imgs.filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src.slice(-70));
      return { reveals: reveals.length, hidden, imgs: imgs.length, broken, counters: [...document.querySelectorAll('.stats-strip b')].map((b) => b.textContent) };
    })()`);
    console.log('spa', hash.padEnd(11), JSON.stringify(r));
    if (r.hidden > 0) problems.push(`spa ${hash}: ${r.hidden}/${r.reveals} elementos ficaram invisiveis`);
    if (r.broken.length) problems.push(`spa ${hash}: imagens quebradas ${r.broken.slice(0, 3).join(', ')}`);
    if (hash === '#/' && r.counters.some((c) => c === '0')) problems.push(`spa #/: contador ficou em 0 (${r.counters.join(', ')})`);
  }

  cdp.close();
  if (problems.length) { console.log('\nPROBLEMAS:'); [...new Set(problems)].forEach((p) => console.log(' -', p)); process.exit(1); }
  console.log('\nTudo certo.');
})();
