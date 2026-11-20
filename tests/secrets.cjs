const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const server = require('../tools/preview.cjs');
(async () => {
 await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
 const base = `http://127.0.0.1:${server.address().port}`;
 const browser = await chromium.launch({ headless: true, channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
 try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const events = [], errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
   if (route.request().url() === `${base}/api/analytics-events`) {
    events.push(route.request().postDataJSON()); return route.fulfill({ status: 204 });
   }
   return route.request().url().startsWith(base) ? route.continue() : route.abort();
  });
  await page.goto(base);
  await page.locator('#mascotTrigger').click();
  await page.locator('#huntStart').click();
  for (const [id, section] of [['1', 'home'], ['2', 'comunidade'], ['3', 'galeria']]) {
   await page.evaluate(section => window.showSiteTab(section), section);
   const crystal = page.locator(`[data-hunt-crystal="${id}"]`);
   await crystal.focus(); await page.keyboard.press('Enter');
   assert.equal(await crystal.getAttribute('aria-pressed'), 'true');
  }
  assert.ok(await page.locator('#huntReward').isVisible());
  await page.keyboard.press('Escape');
  await page.reload();
  await page.evaluate(() => window.showSiteTab('home'));
  await page.locator('#mascotTrigger').click();
  assert.ok(await page.locator('#huntReward').isVisible());
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.showSiteTab('perfil-jogador?player=PrivateNick'));
  await page.waitForTimeout(100);
  assert.equal(events.filter(event => event.event_type === 'easter_completed').length, 1);
  assert.equal(events.filter(event => event.event_type === 'visit').length, 1);
  assert.ok(!JSON.stringify(events).includes('PrivateNick'));
  await page.evaluate(() => { const now = Date.now(); Date.now = () => now + 31 * 60 * 1000; window.showSiteTab('home'); });
  await page.waitForTimeout(100);
  assert.equal(events.filter(event => event.event_type === 'visit').length, 2, 'A new visit starts after thirty minutes of inactivity');
  assert.deepEqual(errors, []);
  const privatePage = await browser.newPage();
  let privateEvents = 0;
  await privatePage.addInitScript(() => Object.defineProperty(navigator, 'globalPrivacyControl', { value: true }));
  await privatePage.route('**/*', route => {
   if (route.request().url().includes('/api/analytics-events')) privateEvents++;
   return route.request().url().startsWith(base) ? route.continue() : route.abort();
  });
  await privatePage.goto(base); await privatePage.waitForTimeout(100);
  assert.equal(privateEvents, 0);
  console.log('Segredo: teclado, conquista persistente e métricas sem dados pessoais passaram.');
 } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; server.close(); });
