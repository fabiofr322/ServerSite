const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4173';
const results = { checks: [], errors: [], blockedWrites: [], normal: {}, preservation: {} };
async function check(name, task) {
  try { await task(); results.checks.push({ name, pass: true }); }
  catch (error) { results.checks.push({ name, pass: false, error: error.message.split('\n').slice(0, 6).join('\n') }); }
}
async function protect(page, offline) {
  page.on('pageerror', error => results.errors.push(error.message));
  await page.route('**/*', route => {
    const request = route.request();
    if (request.url() === `${base}/api/analytics-events`) return route.fulfill({ status: 204 });
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method())) { results.blockedWrites.push(request.url()); return route.abort(); }
    if (offline && !request.url().startsWith(base)) return route.abort();
    return route.continue();
  });
}
async function destination(page, id) {
  await page.evaluate(id => window.showSiteTab(id), id);
  await page.waitForFunction(id => document.body.dataset.destination === id.split('?')[0], id);
}
(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}) });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
    page.setDefaultTimeout(4000);
    await protect(page, true);
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await check('All section routes activate exactly one section', async () => {
      const ids = await page.locator('.container > section[id]').evaluateAll(nodes => nodes.map(node => node.id));
      for (const id of ids) {
        await destination(page, id);
        assert.equal(await page.locator('.container > section.site-tab-active').count(), 1, id);
        assert.ok(await page.locator(`#${id}`).isVisible(), id);
      }
    });
    await check('Header gallery link and explorer search navigation', async () => {
      await page.locator('.navbar a[href="#galeria"]').click();
      assert.equal(await page.locator('body').getAttribute('data-destination'), 'galeria');
      await page.locator('[data-open-explorer]').first().click();
      await page.locator('#explorerSearch').fill('regras');
      await page.locator('#explorerDestinations a:not([hidden])').click();
      assert.equal(await page.locator('body').getAttribute('data-destination'), 'regras');
      assert.equal(await page.locator('#explorerDialog').evaluate(el => el.open), false);
    });
    await check('Ranking query period updates after internal navigation', async () => {
      await destination(page, 'rankings-jogadores?period=weekly');
      assert.equal(await page.locator('.period-btn.active').getAttribute('data-target-period'), 'weekly');
      await destination(page, 'rankings-jogadores?period=monthly');
      assert.equal(await page.locator('.period-btn.active').getAttribute('data-target-period'), 'monthly');
      await destination(page, 'rankings-jogadores?period=alltime');
      assert.equal(await page.locator('.period-btn.active').getAttribute('data-target-period'), 'alltime');
    });
    await check('Profile deep link keeps existing player parameter', async () => {
      await page.route('**/api/player-profile?**', route => {
        const nick = new URL(route.request().url()).searchParams.get('nick');
        return route.fulfill({ json: { profile: { id: 'fixture', minecraft_username: nick, is_verified: true, total_playtime_seconds: 3600 }, stats: { site_rank: 1, kills: 42 }, activity: [] } });
      });
      await destination(page, 'perfil-jogador?player=AuditPlayer');
      await page.waitForFunction(() => document.getElementById('playerNick').textContent === 'AuditPlayer');
      assert.equal(await page.locator('#playerSearchInput').inputValue(), 'AuditPlayer');
    });
    await check('Form slug route produces a usable offline state', async () => {
      await destination(page, 'formulario?slug=audit-only');
      await page.locator('#staffFormCard').getByText('Banco indisponivel', { exact: true }).waitFor({ timeout: 6500 });
    });
    await check('Offline gallery seasons, slideshow, zoom and close', async () => {
      await destination(page, 'galeria');
      await page.locator('[data-target-season="9"]').click();
      await page.locator('.album-card[data-season="9"]').first().click();
      assert.ok(await page.locator('#albumModal').isVisible());
      await page.locator('#albumModal .next-slide').click();
      assert.match(await page.locator('.slide-counter').textContent(), /2\s*\/\s*2/);
      await page.locator('#modalImage').click();
      assert.equal(await page.locator('#albumModal .modal-wrapper').evaluate(el => el.classList.contains('image-maximized')), true);
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('#albumModal').evaluate(el => el.classList.contains('show')), false);
      await page.locator('[data-target-season="8"]').click();
      assert.ok(await page.locator('.album-card[data-season="8"]:not(.hidden)').count() > 0);
    });
    await check('Six VIP products open with full data; cart adds and removes', async () => {
      await destination(page, 'loja');
      const products = await page.locator('#vipProductsGrid .vip-product-card').evaluateAll(nodes => nodes.map(node => ({ id: node.dataset.vipId, name: node.querySelector('h3').textContent, price: node.querySelector('.vip-price').textContent })));
      assert.equal(products.length, 6);
      results.products = products;
      for (const product of products) {
        await page.locator(`[data-vip-id="${product.id}"] .vip-more-btn`).click();
        assert.equal(await page.locator('#vipPackageTitle').textContent(), product.name);
        assert.equal(await page.locator('#vipPackagePrice').textContent(), product.price);
        assert.ok(await page.locator('#vipPackageInitialKit li').count() > 0);
        await page.locator('#vipPackageModal button[onclick="addVipToCart()"]:visible').first().click();
        await page.locator('#vipPackageModal .vip-package-close').click();
      }
      assert.equal(await page.locator('#vipCartCount').textContent(), '6');
      await page.locator('#vipCartFloatingBtn').click();
      assert.equal(await page.locator('.vip-cart-item').count(), 6);
      await page.locator('.vip-cart-item button[title="Remover"]').first().click();
      assert.equal(await page.locator('.vip-cart-item').count(), 5);
      assert.equal(await page.locator('#vipCartCount').textContent(), '5');
      await page.locator('#vipCartModal .vip-package-close').click();
    });
    await check('Auth opens, switches tabs and closes without submission', async () => {
      await page.locator('#navUserArea button').first().click();
      await page.locator('#tabRegister').click();
      assert.ok(await page.locator('#registerForm').isVisible());
      await page.locator('#tabLogin').click();
      await page.locator('#authModal .close-modal').click();
      assert.equal(await page.locator('#authModal').evaluate(el => el.classList.contains('show')), false);
    });
    await check('Browser back restores previous destination', async () => {
      await destination(page, 'home');
      await destination(page, 'regras');
      await page.goBack();
      await page.waitForFunction(() => document.body.dataset.destination === 'home');
    });
    const original = execFileSync('git', ['show', 'HEAD:index.html'], { cwd: root, encoding: 'utf8' });
    const current = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    results.preservation = await page.evaluate(({ original, current }) => {
      const parse = html => new DOMParser().parseFromString(html, 'text/html');
      const oldDoc = parse(original), nextDoc = parse(current);
      const strings = doc => {
        const out = new Set();
        const walk = document.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
        for (let node = walk.nextNode(); node; node = walk.nextNode()) {
          if (node.parentElement.closest('script,style')) continue;
          const text = node.textContent.replace(/\s+/g, ' ').trim();
          if (text.length > 2) out.add(text);
        }
        return out;
      };
      const oldTexts = strings(oldDoc), nextTexts = strings(nextDoc);
      const unique = (doc, selector, attr) => new Set([...doc.querySelectorAll(selector)].map(node => node.getAttribute(attr)));
      const oldIds = unique(oldDoc, '[id]', 'id'), nextIds = unique(nextDoc, '[id]', 'id');
      const oldAssets = unique(oldDoc, 'img[src]', 'src'), nextAssets = unique(nextDoc, 'img[src]', 'src');
      const oldLinks = unique(oldDoc, 'a[href]', 'href'), nextLinks = unique(nextDoc, 'a[href]', 'href');
      return {
        missingIds: [...oldIds].filter(id => !nextIds.has(id)),
        missingAssets: [...oldAssets].filter(src => !nextAssets.has(src)),
        missingLinks: [...oldLinks].filter(href => !nextLinks.has(href)),
        missingTextNodes: [...oldTexts].filter(text => !nextTexts.has(text)),
        duplicateSourceIds: [...nextIds].filter(id => nextDoc.querySelectorAll(`[id="${id}"]`).length > 1),
        duplicateRuntimeIds: [...document.querySelectorAll('[id]')].map(el => el.id).filter((id, index, all) => all.indexOf(id) !== index)
      };
    }, { original, current });
    await check('Original content, IDs, assets and links preserved without duplicates', async () => {
      for (const [kind, missing] of Object.entries(results.preservation)) assert.deepEqual(missing, [], kind);
    });
    await page.close();

    const normal = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
    normal.setDefaultTimeout(5000);
    await protect(normal, false);
    await normal.goto(`${base}/#galeria`, { waitUntil: 'domcontentloaded' });
    await normal.waitForTimeout(2200);
    results.normal = await normal.evaluate(() => ({ albums: document.querySelectorAll('.album-card').length, seasonTabs: document.querySelectorAll('.season-tab').length, supabaseReady: Boolean(window.supabase), products: document.querySelectorAll('#vipProductsGrid .vip-product-card').length, discord: document.getElementById('discordStatsText').textContent }));
    await check('Normal network gallery opens and closes', async () => {
      await normal.locator('.album-card:not(.hidden)').first().click();
      assert.ok(await normal.locator('#modalImage').getAttribute('src'));
      await normal.locator('#closeAlbumModalBtn').click();
      assert.equal(await normal.locator('#albumModal').evaluate(el => el.classList.contains('show')), false);
    });
    await normal.close();
    await check('No page JavaScript errors or external writes', async () => {
      assert.deepEqual(results.errors, []);
      assert.deepEqual(results.blockedWrites, []);
    });
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(__dirname, 'integration-audit-results.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
  if (results.checks.some(check => !check.pass)) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
