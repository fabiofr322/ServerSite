const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gallery = index.match(/<section id="galeria"[\s\S]*?<\/section>/)[0];
const modal = index.match(/<div id="albumModal"[\s\S]*?(?=<div id="vipPackageModal")/)[0];
const fixture = `<!doctype html><html><head><style>
  .hidden,.modal:not(.show),.auth-modal:not(.show){display:none!important}
  .album-cover img{width:120px;height:80px}.modal.show{position:fixed;inset:0;background:white;overflow:auto}
  #modalImage{width:240px;height:150px}.modal a,.close-modal{display:inline-block;padding:10px;cursor:pointer}
</style></head><body><main class="container">${gallery}</main><div class="veterans-grid">Static veteran</div>${modal}<script src="/script.js"></script></body></html>`;

async function makePage(browser, mode) {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.pathname === '/' && url.hostname === 'gallery.test') return route.fulfill({ contentType: 'text/html', body: fixture });
        if (url.pathname === '/script.js') return route.fulfill({ contentType: 'text/javascript', body: source });
        return route.abort();
    });
    await page.addInitScript(({ mode }) => {
        const originalTimeout = window.setTimeout;
        window.galleryWaits = 0;
        window.setTimeout = function (fn, delay, ...args) {
            if (delay === 100 && new Error().stack.includes('waitForGalleryDataClient')) window.galleryWaits++;
            return originalTimeout(fn, delay, ...args);
        };
        if (mode === 'missing') return;
        const imagePaths = ['Images/9_Temporada/Junin_Boss1.png', 'Images/9_Temporada/junin_Boss2.png', 'Images/7_Temporada/junin_House.png'];
        window.supabase = { createClient: () => ({
            auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: {} } }) },
            from(table) {
                const query = {
                    then(resolve, reject) {
                        const galleryRequest = ['seasons', 'season_photos'].includes(table);
                        let response = { data: [], error: null, count: 2 };
                        if (table === 'seasons') response.data = [{ number: 9 }];
                        if (table === 'season_photos') response.data = imagePaths.map(photo_path => ({ seasons: { number: 9 }, title: 'Live album', author_name: 'Builder', photo_path }));
                        if (table === 'comments') response.data = [{ id: 1, user_id: 'test-user', content: 'Live comment', created_at: new Date().toISOString() }];
                        if (table === 'profiles') response.data = [{ id: 'test-user', minecraft_username: 'Builder' }];
                        return new Promise(done => originalTimeout(() => done(galleryRequest && mode === 'failure' ? { data: null, error: new Error('Fixture unavailable') } : response), galleryRequest ? 700 : 0)).then(resolve, reject);
                    }
                };
                ['select', 'order', 'eq', 'in', 'limit', 'maybeSingle'].forEach(method => query[method] = () => query);
                return query;
            }
        }) };
    }, { mode });
    await page.goto('http://gallery.test/#galeria', { waitUntil: 'domcontentloaded' });
    return { page, errors };
}

async function openStaticAlbum(page, close = true) {
    const card = page.locator('.album-card[data-season="9"]').first();
    assert.equal(await card.getAttribute('role'), 'button');
    assert.equal(await card.getAttribute('tabindex'), '0');
    assert.match(await card.getAttribute('aria-label'), /Temporada 9/);
    await card.focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#albumModal').evaluate(el => el.classList.contains('show')), true);
    assert.equal(await page.locator('#albumModal .modal-wrapper').count(), 1);
    assert.match(await page.locator('#modalAlbumTitle').textContent(), /Junin/i);
    await page.locator('.next-slide').click();
    assert.match(await page.locator('.slide-counter').textContent(), /2\s*\/\s*2/);
    if (close) await page.keyboard.press('Escape');
}

(async () => {
    const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}) });
    try {
        const missing = await makePage(browser, 'missing');
        await openStaticAlbum(missing.page);
        await missing.page.locator('[data-target-season="8"]').click();
        assert.ok(await missing.page.locator('.album-card[data-season="8"]:not(.hidden)').count() > 0);
        await missing.page.waitForTimeout(5400);
        const count = await missing.page.evaluate(() => window.galleryWaits);
        await missing.page.waitForTimeout(300);
        assert.equal(await missing.page.evaluate(() => window.galleryWaits), count, 'SDK waits must stop after the deadline');
        assert.equal(count, 100, 'Gallery and veterans each wait at most 50 times');
        assert.deepEqual(missing.errors, []);
        await missing.page.close();

        const failure = await makePage(browser, 'failure');
        await openStaticAlbum(failure.page);
        await failure.page.waitForTimeout(800);
        await openStaticAlbum(failure.page);
        assert.deepEqual(failure.errors, []);
        await failure.page.close();

        const live = await makePage(browser, 'live');
        await openStaticAlbum(live.page, false);
        await live.page.locator('.album-title', { hasText: 'Live album' }).waitFor();
        await live.page.locator('.next-slide').click();
        assert.match(await live.page.locator('.slide-counter').textContent(), /1\s*\/\s*2/, 'An open static album must remain usable during a live refresh');
        await live.page.keyboard.press('Escape');
        await live.page.evaluate(() => { bindGalleryInteractions(); bindGalleryInteractions(); });
        await live.page.locator('.album-card').click();
        await live.page.locator('.next-slide').click();
        assert.match(await live.page.locator('.slide-counter').textContent(), /2\s*\/\s*3/);
        await live.page.keyboard.press('ArrowRight');
        assert.match(await live.page.locator('.slide-counter').textContent(), /3\s*\/\s*3/);
        await live.page.locator('.comment-text', { hasText: 'Live comment' }).waitFor();
        assert.equal(await live.page.locator('#likesCount').textContent(), '2 curtidas');
        await live.page.keyboard.press('Escape');
        assert.equal(await live.page.locator('#albumModal').evaluate(el => el.classList.contains('show')), false);
        assert.deepEqual(live.errors, []);
        await live.page.close();
        console.log('Gallery checks passed: missing SDK, bounded waits, failed data, live refresh, modal controls, likes and comments.');
    } finally {
        await browser.close();
    }
})().catch(error => { console.error(error); process.exitCode = 1; });
