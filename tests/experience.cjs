const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4173';
(async () => {
    const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}) });
    try {
        const context = await browser.newContext({ viewport: { width: 1440, height: 980 } });
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        // No external writes, purchases, authentication or actual clipboard mutations.
        await page.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
        await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => { window.testClipboard = text; } } }));
        await page.goto(base, { waitUntil: 'domcontentloaded' });
        assert.equal(await page.locator('#vipCartFloatingBtn').isVisible(), false, 'An empty cart stays out of the home page');
        const joinTrigger = page.getByRole('button', { name: 'Começar minha jornada' });
        await joinTrigger.click();
        assert.ok(await page.locator('#joinDialog').evaluate(dialog => dialog.open));
        await page.getByRole('tab', { name: 'Java Edition' }).focus();
        await page.keyboard.press('ArrowRight');
        assert.equal(await page.getByRole('tab', { name: 'Bedrock Edition' }).getAttribute('aria-selected'), 'true');
        assert.ok(await page.locator('#bedrockPort').isVisible());
        await page.locator('#bedrockPort button').click();
        assert.equal(await page.evaluate(() => window.testClipboard), '10062');
        assert.ok(await page.locator('#joinDialog .toast.show').isVisible());
        await page.locator('#editionPanel > .dialog-copy-ip').click();
        assert.equal(await page.evaluate(() => window.testClipboard), 'jogar.fr32survival.com');
        await page.keyboard.press('Escape');
        await page.waitForFunction(() => !document.getElementById('joinDialog').open);
        assert.equal(await page.evaluate(() => document.activeElement.classList.contains('journey-btn')), true);
        assert.equal(await page.evaluate(() => document.body.style.overflow), '');
        await page.keyboard.press('/');
        await page.locator('#explorerSearch').fill('não existe esse destino');
        assert.ok(await page.locator('#explorerEmpty').isVisible());
        await page.locator('#explorerSearch').fill('NOTICIAS');
        assert.equal(await page.locator('#explorerDestinations a:not([hidden])').count(), 1);
        await page.locator('#explorerDestinations a:not([hidden])').click();
        assert.equal(await page.locator('body').getAttribute('data-destination'), 'eventos');
        await page.goBack();
        await page.waitForFunction(() => document.body.dataset.destination === 'home');
        await page.locator('#ambientToggle').click();
        assert.equal(await page.locator('#ambientToggle').getAttribute('aria-pressed'), 'true');
        assert.equal(await page.evaluate(() => localStorage.getItem('fr32_reduced_effects')), 'true');
        await page.reload({ waitUntil: 'domcontentloaded' });
        assert.equal(await page.locator('#ambientToggle').getAttribute('aria-pressed'), 'true');

        const routes = ['home','como-entrar','regras','comunidade','eventos','galeria','mural','loja','perfil-jogador','rankings-jogadores','rankings-clans','estatisticas','home-galeria'];
        for (const width of [360, 390, 768, 1024, 1440]) {
            await page.setViewportSize({ width, height: 900 });
            for (const route of routes) {
                await page.evaluate(route => window.showSiteTab(route), route);
                assert.equal(await page.locator('.container > .site-tab-active').count(), 1);
                assert.ok(await page.locator(`#${route}`).isVisible());
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Page overflow: ${route} at ${width}`);
            }
        }
        await page.setViewportSize({ width: 390, height: 844 });
        await page.evaluate(() => window.showSiteTab('loja'));
        assert.ok(await page.locator('#vipCartFloatingBtn').isVisible(), 'The cart remains available in the store');
        await page.waitForTimeout(100);
        assert.equal(await page.locator('#vipProductsGrid .vip-product-card').count(), 6);
        assert.ok(await page.locator('.vip-inventory-controls').isVisible());
        assert.equal(await page.getByRole('button', { name: 'Plano VIP anterior' }).isDisabled(), true);
        await page.getByRole('button', { name: 'Próximo plano VIP' }).click();
        await page.waitForFunction(() => document.getElementById('vipProductsGrid').scrollLeft > 100);
        await page.getByRole('button', { name: 'Plano VIP anterior' }).click();
        await page.waitForFunction(() => document.getElementById('vipProductsGrid').scrollLeft < 5);
        await page.evaluate(() => window.showSiteTab('comunidade'));
        for (const name of ['fabiofr32', 'KellCerejinha', 'masterdoFr32']) assert.ok(await page.locator('.staff-name', { hasText: name }).isVisible());
        await page.getByRole('button', { name: 'Abrir menu', exact: true }).click();
        assert.equal(await page.locator('#mobileMenuBtn').getAttribute('aria-expanded'), 'true');
        await page.locator('#mobileDropdown a[href="#galeria"]').click();
        assert.equal(await page.locator('#mobileMenuBtn').getAttribute('aria-expanded'), 'false');
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.evaluate(() => window.showSiteTab('home'));
        assert.equal(await page.locator('body').evaluate(el => el.classList.contains('effects-reduced')), true);
        assert.deepEqual(errors, []);
        console.log('Universe checks passed: connection, clipboard feedback, keyboard, search, history, motion preference, 65 responsive routes, community and mobile VIP inventory.');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
