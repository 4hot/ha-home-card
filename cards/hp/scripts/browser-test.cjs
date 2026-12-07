/* Real-browser checks against synthetic HA entities. No Home Assistant or printer connection. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { existsSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let playwright;
for (const candidate of [process.env.PLAYWRIGHT_MODULE, 'playwright', path.resolve(process.execPath, '../../node_modules/playwright')].filter(Boolean)) {
  try { playwright = require(candidate); break; } catch {}
}
if (!playwright) throw new Error('Playwright is required. Set PLAYWRIGHT_MODULE to its installed module path.');

async function main() {
  const project = path.resolve(__dirname, '..');
  const cachedBrowser = process.platform === 'win32' ? [process.env.LOCALAPPDATA, path.join(os.homedir(), 'AppData/Local')]
    .filter(Boolean).map(base => path.join(base, 'ms-playwright/chromium_headless_shell-1200/chrome-headless-shell-win64/chrome-headless-shell.exe'))
    .find(existsSync) : undefined;
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || cachedBrowser;
  const browser = await playwright.chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
  const page = await browser.newPage({ viewport: { width: 1160, height: 900 }, reducedMotion: 'reduce', hasTouch: true });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const digits = text => text.replace(/\D/g, '');
  const stat = (id, name) => page.locator(`#${id} .hp-stat[data-stat="${name}"]`);
  const toner = id => page.locator(`#${id} .hp-toner-value`);
  try {
    await page.goto(pathToFileURL(path.join(project, 'demo/index.html')).href);
    await page.waitForFunction(() => window.demoReady && demo.cards.sleep.shadowRoot?.querySelector('.hp-device-status')?.dataset.tone === 'sleep');
    assert.match(await page.locator('#sleep .hp-device-status').innerText(), /сон|сна|спящ|энергосбер/i, 'Sleeping state is translated');
    assert.match(await page.locator('#printing .hp-device-status').innerText(), /печать|печата|обработка/i, 'Processing state is translated');
    assert.equal(await page.locator('#printing .hp-device-status').getAttribute('data-tone'), 'busy');
    assert.match(await toner('sleep').innerText(), /^[-—–]+$/, 'Unknown toner is not zero percent');
    assert(!((await toner('sleep').innerText()).includes('%')), 'Unknown toner has no percent sign');
    assert(await page.locator('#sleep .hp-meter span').isHidden(), 'Unknown toner does not fill the level bar');
    assert(await page.locator('#sleep .hp-toner-remaining').isHidden(), 'The remaining-pages estimate is initially hidden with details closed');
    assert.equal((await toner('printing').innerText()).replace(/\s/g, ''), '64%', 'Second printer uses its own cartridge');
    const photo = page.locator('#printing .hp-printer-art');
    await photo.evaluate(image => image.decode());
    assert(await photo.evaluate(image => image.currentSrc.startsWith('data:image/webp;base64,') &&
      image.naturalWidth > 0 && image.naturalHeight > 0), 'Printer photo loads from the installed JavaScript resource');
    const alpha = await photo.evaluate(image => {
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      const pixel = (x, y) => context.getImageData(x, y, 1, 1).data[3];
      return {
        corners: [pixel(0, 0), pixel(canvas.width - 1, 0),
          pixel(0, canvas.height - 1), pixel(canvas.width - 1, canvas.height - 1)],
        casing: pixel(Math.floor(canvas.width / 2), Math.floor(canvas.height * 0.62)),
      };
    });
    assert.deepEqual(alpha.corners, [0, 0, 0, 0], 'The photo background has an alpha channel');
    assert(alpha.casing >= 245, 'The printer casing stays opaque');
    const photoBox = await photo.boundingBox();
    const gaugeBox = await page.locator('#printing .hp-meter').boundingBox();
    assert(gaugeBox.x + gaugeBox.width < photoBox.x && gaugeBox.height > gaugeBox.width,
      'The toner gauge is vertical and on the left of the printer');
    const sleepButton = page.locator('#sleep .hp-art');
    const sleepDetails = page.locator('#sleep .hp-details');
    const printDetails = page.locator('#printing .hp-details');
    assert(!/Нажмите на принтер/.test(await page.locator('#sleep ha-card').innerText()), 'The card has no visible click hint');
    assert.equal(await sleepButton.getAttribute('aria-label'), 'Показать параметры принтера');
    assert.equal(await sleepButton.getAttribute('aria-expanded'), 'false');
    assert(await sleepDetails.isHidden() && await printDetails.isHidden(), 'Printer details start closed');
    await photo.click();
    assert(await printDetails.isVisible() && await sleepDetails.isHidden(), 'Clicking a photo opens its own details');
    assert(!/Модель|Прошивка|6GX01A|DEMO\.001/.test(await printDetails.innerText()),
      'Details omit the model and firmware even when device metadata is available');
    await sleepButton.press('Enter');
    assert.equal(await sleepButton.getAttribute('aria-expanded'), 'true');
    assert(await sleepDetails.isVisible(), 'Enter opens the same detail panel');
    const remaining = sleepDetails.locator('.hp-toner-remaining');
    assert.equal(digits(await remaining.innerText()), '1120', 'Unknown percentage preserves the estimate inside printer details');
    await page.evaluate(() => {
      demo.update(demo.fixture.printers.sleep.ids.K_pages_remaining, '0');
      demo.update(demo.fixture.printers.sleep.ids.K_problem, 'on');
    });
    assert.equal(digits(await remaining.innerText()), '0', 'A zero estimate remains visible inside details');
    assert(await page.locator('#sleep .hp-note').isHidden(), 'The cartridge problem does not add a visible warning');
    for (const [id, expected] of [['sleep', { total_pages: 2048, copy_pages: 118, scan_pages: 196, duplex_sheets: 481 }], ['printing', { total_pages: 8524, copy_pages: 604, scan_pages: 1430, duplex_sheets: 2103 }]]) {
      for (const [key, value] of Object.entries(expected)) {
        assert(await stat(id, key).isVisible(), `${id} ${key} is visible`);
        assert.equal(digits(await stat(id, key).locator('.hp-stat-value').innerText()), String(value), `${id} ${key} matches the selected printer`);
      }
      assert(await stat(id, 'adf_pages').isHidden(), `${id} missing ADF capability stays hidden`);
    }
    await stat('sleep', 'total_pages').click();
    assert.equal(await page.evaluate(() => demo.events.at(-1)?.entityId), await page.evaluate(() => demo.fixture.printers.sleep.ids.printer_total_pages), 'Counter opens its entity more-info');
    await page.locator('#sleep .hp-toner').click();
    assert.equal(await page.evaluate(() => demo.events.at(-1)?.entityId), await page.evaluate(() => demo.fixture.printers.sleep.ids.K_pages_remaining), 'Unknown toner opens the available remaining-pages entity');
    await page.locator('#printing .hp-toner').click();
    assert.equal(await page.evaluate(() => demo.events.at(-1)?.entityId), await page.evaluate(() => demo.fixture.printers.printing.ids.K_level), 'Known toner opens its level entity');
    await page.locator('#printing .hp-toner-remaining').click();
    assert.equal(await page.evaluate(() => demo.events.at(-1)?.entityId), await page.evaluate(() => demo.fixture.printers.printing.ids.K_pages_remaining), 'The remaining-pages readout opens its own entity');
    await stat('sleep', 'scan_pages').focus();
    await stat('sleep', 'scan_pages').press('Enter');
    assert.equal(await page.evaluate(() => demo.events.at(-1)?.entityId), await page.evaluate(() => demo.fixture.printers.sleep.ids.scan_job_pages), 'Keyboard can open the preferred scan-job counter');
    await page.evaluate(() => demo.update(demo.fixture.printers.sleep.ids.printer_total_pages, '2049'));
    assert(await sleepDetails.isVisible(), 'A live update does not close the printer details');
    assert.equal(digits(await stat('sleep', 'total_pages').locator('.hp-stat-value').innerText()), '2049');
    await sleepButton.press('Space');
    assert(await sleepDetails.isHidden(), 'Space closes details');
    assert(await remaining.isHidden(), 'Closing details hides the remaining-pages estimate');
    assert(await page.locator('#sleep .hp-toner').isVisible(), 'Toner stays visible with details closed');

    await page.evaluate(() => demo.update(demo.fixture.printers.sleep.ids.K_level, '0'));
    assert.equal((await toner('sleep').innerText()).replace(/\s/g, ''), '0%', 'A genuine zero level is shown as zero');
    assert(await page.locator('#sleep .hp-meter').isVisible(), 'Genuine zero retains the level meter');
    const fill = page.locator('#sleep .hp-meter span');
    assert.equal(await fill.evaluate(el => el.style.height), '0%');
    const colors = [];
    for (const value of [1, 55, 100]) {
      await page.evaluate(level => demo.update(demo.fixture.printers.sleep.ids.K_level, level), value);
      assert.equal((await toner('sleep').innerText()).replace(/\s/g, ''), `${value}%`);
      assert.equal(await fill.evaluate(el => el.style.height), `${value}%`);
      colors.push(await toner('sleep').evaluate(el => {
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        context.fillStyle = getComputedStyle(el).color;
        context.fillRect(0, 0, 1, 1);
        return Array.from(context.getImageData(0, 0, 1, 1).data).slice(0, 3);
      }));
      const bar = await fill.boundingBox();
      const track = await page.locator('#sleep .hp-meter').boundingBox();
      assert(Math.abs(bar.y + bar.height - (track.y + track.height - 1)) < 1, 'The toner bar fills upward');
    }
    const [red, yellow, green] = colors;
    assert(red[0] > red[1] + 30 && red[0] > red[2] + 30, 'At 1% the digits are red');
    assert(Math.abs(yellow[0] - yellow[1]) < 8 && yellow[1] > yellow[2] + 30, 'At 55% the digits are yellow');
    assert(green[1] > green[0] + 30 && green[1] > green[2] + 30, 'At 100% the digits are green');
    assert.equal((await toner('printing').innerText()).replace(/\s/g, ''), '64%', 'Updating one cartridge does not affect the other printer');
    await page.evaluate(() => {
      demo.update(demo.fixture.printers.sleep.ids.K_level, 'unknown');
      demo.update(demo.fixture.printers.sleep.ids.K_pages_remaining, 'unavailable');
    });
    await sleepButton.press('Enter');
    assert(await remaining.isHidden(), 'Unavailable estimate stays hidden even inside the open panel');
    assert.match(await toner('sleep').innerText(), /^[-—–]+$/, 'Unavailable estimate does not fabricate a percentage');
    assert(await fill.isHidden(), 'A live update to unknown clears the gauge');

    await page.evaluate(() => demo.update(demo.fixture.printers.sleep.ids.status, 'processing', { raw_status: 'processing', message: 'Printing' }));
    assert.equal(await page.locator('#sleep .hp-device-status').getAttribute('data-tone'), 'busy', 'Status updates from sleep to processing');
    await page.evaluate(() => demo.update(demo.fixture.printers.sleep.ids.status, 'outofpaper', { raw_status: 'outofpaper', message: 'Load paper' }));
    assert.equal(await page.locator('#sleep .hp-device-status').getAttribute('data-tone'), 'paper', 'Paper problem has a warning state');
    assert.equal(await page.locator('#sleep .hp-note').innerText(), 'Load paper', 'Paper alerts still show');
    const appearance = await page.evaluate(() => {
      const card = demo.cards.printing;
      const editor = customElements.get('hp-laserjet-mfp-card').getConfigElement();
      const initial = { ...card._config };
      editor.setConfig(initial);
      editor.hass = demo.fixture.hass;
      const form = editor.querySelector('ha-form');
      const options = form.schema.flatMap(entry => entry.schema ?? [entry])
        .filter(({ name }) => ['transparent', 'hide_tile_background'].includes(name));
      editor.addEventListener('config-changed', (event) => card.setConfig(event.detail.config));
      const surface = card.shadowRoot.querySelector('ha-card');
      const snapshot = () => ({
        transparent: surface.hasAttribute('data-transparent'),
        tiles: ['.hp-toner', '.hp-details'].map((selector) =>
          getComputedStyle(surface.querySelector(selector)).backgroundColor),
      });
      const change = (value) => form.dispatchEvent(new CustomEvent('value-changed', { detail: { value } }));
      const normal = snapshot();
      change({ transparent: true });
      const cardOnly = snapshot();
      change({ transparent: false, hide_tile_background: true });
      const tilesOnly = snapshot();
      change({ hide_tile_background: false });
      const restored = snapshot();
      return { options, normal, cardOnly, tilesOnly, restored };
    });
    assert.deepEqual(appearance.options, [
      { name: 'transparent', selector: { boolean: {} } },
      { name: 'hide_tile_background', selector: { boolean: {} } },
    ], 'HP editor provides both transparency switches');
    assert.deepEqual(appearance.cardOnly, { ...appearance.normal, transparent: true }, 'Card transparency leaves tiles intact');
    assert.deepEqual(appearance.tilesOnly, { transparent: false, tiles: ['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)'] }, 'Tile transparency does not change the card surface');
    assert.deepEqual(appearance.restored, appearance.normal, 'Appearance switches can be turned off again');
    await page.evaluate(() => demo.cards.printing.setConfig({ ...demo.cards.printing._config, show_stats: false }));
    assert.equal(await page.locator('#printing .hp-stat[data-stat]:visible').count(), 0, 'Usage counters can be hidden explicitly');
    assert(await printDetails.locator('.hp-toner-remaining').isVisible(), 'The estimate remains independent of the usage-counter setting');
    await page.evaluate(() => demo.cards.printing.setConfig({ ...demo.cards.printing._config, show_pages_remaining: false }));
    assert(await printDetails.locator('.hp-details-empty').isVisible(), 'The open panel explains when no counters are shown');
    assert.equal(await page.evaluate(() => demo.fixture.calls.filter(call => call.service).length), 0, 'Viewing data never sends printer commands');

    await page.evaluate(() => {
      const fixture = makeHPDemoFixture(); fixture.delay = 60; fixture.hass.entities = {};
      const card = document.createElement('hp-laserjet-mfp-card'); card.id = 'async';
      card.setConfig({ type: 'custom:hp-laserjet-mfp-card', device_id: fixture.printers.printing.device, language: 'ru' });
      document.querySelector('.cards').appendChild(card); card.hass = fixture.hass;
      window.asyncFixture = fixture;
    });
    await page.waitForFunction(() => document.getElementById('async').shadowRoot?.querySelector('.hp-stat[data-stat="total_pages"] .hp-stat-value')?.textContent.replace(/\D/g, '') === '8524');
    assert(await page.evaluate(() => asyncFixture.calls.some(call => call.type === 'config/entity_registry/list')), 'Asynchronous registry discovery works with renamed entity IDs');
    assert.equal((await toner('async').innerText()).replace(/\s/g, ''), '64%', 'Async discovery finds the selected printer’s cartridge child');
    await page.evaluate(() => document.getElementById('async').remove());

    await page.reload();
    await page.waitForFunction(() => window.demoReady && demo.cards.sleep.shadowRoot?.querySelector('.hp-device-status')?.dataset.tone === 'sleep');
    await page.locator('#printing .hp-printer-art').click();
    await fs.mkdir(path.join(project, 'dist'), { recursive: true });
    await page.screenshot({ path: path.join(project, 'dist/preview-dark.png'), fullPage: true });
    await page.locator('#theme').click();
    await page.screenshot({ path: path.join(project, 'dist/preview-light.png'), fullPage: true });
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `No page overflow at ${width}px`);
      for (const id of ['sleep', 'printing']) assert(await page.locator(`#${id}`).evaluate(card => {
        const surface = card.shadowRoot.querySelector('ha-card');
        return surface.scrollWidth <= surface.clientWidth + 1;
      }), `No card overflow at ${width}px (${id})`);
      if (width === 390) {
        await sleepButton.tap();
        assert(await sleepDetails.isVisible(), 'Touch opens printer details');
        await sleepButton.tap();
        assert(await sleepDetails.isHidden(), 'Touch closes printer details');
        await page.screenshot({ path: path.join(project, 'dist/preview-mobile.png'), fullPage: true });
      }
    }
    assert.deepEqual(errors, [], 'No browser exceptions');
    if (process.argv.includes('--update-preview')) {
      await page.setViewportSize({ width: 1160, height: 900 });
      await page.evaluate(() => document.body.classList.remove('light'));
      await fs.mkdir(path.join(project, 'docs'), { recursive: true });
      await page.locator('main').screenshot({ path: path.join(project, 'docs/preview.jpg'), type: 'jpeg', quality: 82 });
    }
    console.log('Browser checks passed: transparent printer photo, printer details by pointer, keyboard and touch, live counters, entity dialogs, toner and theme layouts.');
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
