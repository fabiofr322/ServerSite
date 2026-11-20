const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4173';
(async () => {
 const browser = await chromium.launch({ headless: true, channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
 try {
  const page = await browser.newPage(); let available = true;
  await page.route('**/*', route => {
   const url = route.request().url();
   if (url.includes('/api/analytics-summary')) return route.fulfill({ status: available ? 200 : 503, contentType: 'application/json', body: JSON.stringify({ visits: 7, page_views: 21, copy_ip: 4, easter_started: 2, crystals: 6, easter_completed: 2, daily: [{ day: '2026-10-04', visits: 7 }], pages: [{ section_id: 'home', views: 21 }] }) });
   if (url.includes('/admin/admin.js') || !url.startsWith(base)) return route.abort();
   return route.continue();
  });
  await page.addInitScript(() => {
   window.currentUserPermission = { role: 'super_admin' };
   window.supabaseClient = { auth: { getSession: async () => ({ data: { session: { access_token: 'test-token' } }, error: null }) } };
  });
  await page.goto(`${base}/admin/`);
  await page.evaluate(() => { document.getElementById('authLoadingScreen').style.display='none'; document.getElementById('adminPanelContent').style.display='block'; document.querySelectorAll('.tab-pane').forEach(pane => pane.classList.remove('active')); document.getElementById('tabAnalytics').classList.add('active'); });
  await page.evaluate(() => loadSiteAnalytics());
  assert.equal(await page.locator('.analytics-card strong').first().textContent(), '7');
  assert.equal(await page.locator('.analytics-bar').count(), 30);
  assert.equal(await page.locator('#analyticsPages').textContent(), 'home: 21 visualizações');
  available=false;
  await page.locator('#analyticsRefresh').click();
  await page.waitForFunction(() => document.getElementById('analyticsStatus').textContent.includes('indisponível'));
  assert.ok(await page.locator('#analyticsContent').evaluate(node => node.hidden));
  console.log('Painel: dados reais da resposta e indisponibilidade sem números fictícios passaram.');
 } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
