/* Browser regression for the public home card, served as a JavaScript module. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { existsSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');

let playwright;
for (const candidate of [
  process.env.PLAYWRIGHT_MODULE, 'playwright', path.resolve(process.execPath, '../../node_modules/playwright'),
].filter(Boolean)) {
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
  const page = await browser.newPage({ viewport: { width: 900, height: 900 }, reducedMotion: 'reduce' });
  const origin = 'http://home-card.test';
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  try {
    const scripts = new Map([
      ['/hp-fixture.js', 'cards/hp/demo/fixtures.js'],
      ['/netgear-fixture.js', 'cards/netgear/demo/fixtures.js'],
      ['/local/ha-home-card.js', 'ha-home-card.js'],
    ]);
    await page.route(origin + '/**', async route => {
      const request = new URL(route.request().url());
      const file = scripts.get(request.pathname);
      if (file) {
        await route.fulfill({
          contentType: 'text/javascript; charset=utf-8',
          body: await fs.readFile(path.join(project, file), 'utf8'),
        });
      } else if (request.pathname === '/') {
        await route.fulfill({
          contentType: 'text/html; charset=utf-8',
          body: `<!doctype html><meta charset="utf-8"><main></main>
            <script src="/hp-fixture.js"></script><script src="/netgear-fixture.js"></script>
            <script type="module" src="/local/ha-home-card.js?v=test"></script>`,
        });
      } else {
        await route.abort();
      }
    });

    await page.goto(origin);
    await page.waitForFunction(() => !!customElements.get('ha-home-card'), undefined, { timeout: 5000 });
    const picker = await page.evaluate(() => (window.customCards || []).map(({ type, name }) => [type, name]));
    assert.deepEqual(picker, [['ha-home-card', 'ha-home-card']], 'Only the unified card is discoverable in the picker');

    await page.evaluate(async () => {
      const hp = makeHPDemoFixture();
      const ms = makeNetgearFixture('ms108eup');
      const gs = makeNetgearFixture('gs108tv3');
      const devices = Object.assign({}, hp.hass.devices, ms.hass.devices, gs.hass.devices, {
        'unsupported-device': { id: 'unsupported-device', name: 'Example lamp', model: 'Lamp' },
        'hp-scanner-child': { id: 'hp-scanner-child', name: 'Scanner', model: 'HP LaserJet M234sdw',
          via_device_id: hp.printers.sleep.device },
      });
      const entities = Object.assign({}, hp.hass.entities, ms.hass.entities, gs.hass.entities);
      const stateFixture = {
        ...hp.hass, devices, entities,
        states: Object.assign({}, hp.hass.states, ms.hass.states, gs.hass.states),
        callWS: async message => {
          if (message.type !== 'config/entity_registry/list') throw new Error(message.type);
          return Object.values(entities);
        },
      };
      stateFixture.states['sensor.manual_printer_toner'] = {
        entity_id: 'sensor.manual_printer_toner', state: '37', attributes: { unit_of_measurement: '%' },
      };
      const card = document.createElement('ha-home-card');
      card.setConfig({ type: 'custom:ha-home-card' });
      card.hass = stateFixture;
      document.querySelector('main').appendChild(card);

      const editor = await customElements.get('ha-home-card').getConfigElement();
      editor.setConfig({ type: 'custom:ha-home-card' });
      editor.hass = stateFixture;
      document.querySelector('main').appendChild(editor);

      const live = window.live = {
        hp, ms, gs, card, editor, hass: stateFixture, configChanges: [], openedEntities: [],
      };
      document.addEventListener('config-changed', event => {
        live.configChanges.push(event.detail.config);
        live.card.setConfig(event.detail.config);
      });
      document.addEventListener('hass-more-info', event => live.openedEntities.push(event.detail.entityId));
    });

    const form = page.locator('ha-home-card-editor > ha-form');
    await form.waitFor({ state: 'attached' });
    const choices = await form.evaluate(el => el.schema.find(({ name }) => name === 'device_id').selector.select.options);
    const expected = await page.evaluate(() => [
      live.hp.printers.sleep.device, live.hp.printers.printing.device, live.ms.device, live.gs.device,
    ]);
    assert.deepEqual(choices.map(({ value }) => value).sort(), expected.sort(), 'Only supported root devices are listed');
    assert.equal(await page.locator('ha-home-card .hp-device-status, ha-home-card .port').count(), 0, 'An empty card waits for device selection');

    async function select(deviceId) {
      await form.evaluate((el, device_id) => el.dispatchEvent(new CustomEvent('value-changed', {
        detail: { value: { ...el.data, device_id } }, bubbles: true, composed: true,
      })), deviceId);
      const config = await page.evaluate(() => live.configChanges.at(-1));
      assert.equal(config.type, 'custom:ha-home-card');
      assert.equal(config.device_id, deviceId);
    }

    async function setOption(settings, key, value) {
      await settings.evaluate((el, { key, value }) => {
        el.data = { ...el.data, [key]: value };
        el.dispatchEvent(new CustomEvent('value-changed', {
          detail: { value: el.data }, bubbles: true, composed: true,
        }));
      }, { key, value });
      const config = await page.evaluate(() => live.configChanges.at(-1));
      assert.equal(config.type, 'custom:ha-home-card');
      assert.deepEqual(config[key], value);
    }

    const hpId = await page.evaluate(() => live.hp.printers.printing.device);
    await select(hpId);
    const printer = page.locator('ha-home-card .hp-toner');
    await printer.waitFor();
    assert.equal((await printer.locator('.hp-toner-value').innerText()).replace(/\s/g, ''), '64%');
    await printer.click();
    assert.equal(await page.evaluate(() => live.openedEntities.at(-1)), await page.evaluate(() => live.hp.printers.printing.ids.K_level));
    const hpSettings = page.locator('hp-laserjet-mfp-card-editor ha-form');
    assert(!await hpSettings.evaluate(el => el.schema.some(({ name }) => name === 'device_id')));
    const tonerSelector = await hpSettings.evaluate(el => el.schema.find(({ name }) => name === 'toner_entity'));
    assert.deepEqual(tonerSelector.selector.entity.filter.domain, ['sensor', 'number', 'input_number']);
    assert.equal(await hpSettings.evaluate(el => el.computeLabel({ name: 'toner_entity' })), 'Сущность уровня тонера');
    const remainingEntity = await page.evaluate(() => live.hp.printers.printing.ids.K_pages_remaining);
    await setOption(hpSettings, 'entities', { pages_remaining: remainingEntity });
    async function chooseToner(entityId) {
      await hpSettings.evaluate((el, toner_entity) => {
        el.data = { ...el.data, toner_entity };
        el.dispatchEvent(new CustomEvent('value-changed', {
          detail: { value: el.data }, bubbles: true, composed: true,
        }));
      }, entityId);
      return page.evaluate(() => live.configChanges.at(-1));
    }
    const manualToner = 'sensor.manual_printer_toner';
    const overridden = await chooseToner(manualToner);
    assert.deepEqual(overridden.entities, { pages_remaining: remainingEntity, toner: manualToner });
    assert.equal((await printer.locator('.hp-toner-value').innerText()).replace(/\s/g, ''), '37%');
    await printer.click();
    assert.equal(await page.evaluate(() => live.openedEntities.at(-1)), manualToner);
    await page.evaluate(() => {
      const saved = live.configChanges.at(-1);
      live.editor.setConfig(saved);
      live.card.hass = { ...live.hass, states: { ...live.hass.states,
        'sensor.manual_printer_toner': { ...live.hass.states['sensor.manual_printer_toner'], state: 'unavailable' },
      } };
    });
    assert.equal(await hpSettings.evaluate(el => el.data.toner_entity), manualToner, 'A saved YAML override is shown in the picker');
    assert.match(await printer.locator('.hp-toner-value').innerText(), /^—$/);
    await printer.click();
    assert.equal(await page.evaluate(() => live.openedEntities.at(-1)), manualToner, 'An unavailable manual sensor still opens its own details');
    const automatic = await chooseToner(undefined);
    assert.deepEqual(automatic.entities, { pages_remaining: remainingEntity }, 'Clearing the picker restores discovery and keeps other overrides');
    assert.equal((await printer.locator('.hp-toner-value').innerText()).replace(/\s/g, ''), '64%');
    await setOption(hpSettings, 'transparent', true);
    await setOption(hpSettings, 'hide_tile_background', true);
    assert.equal(await page.locator('ha-home-card hp-laserjet-mfp-card ha-card').evaluate(el =>
      getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');
    assert.equal(await printer.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');

    const hpStatus = page.locator('ha-home-card .hp-device-status');
    const pagesRemaining = page.locator('ha-home-card .hp-details .hp-toner-remaining');
    const printedPages = page.locator('ha-home-card .hp-stat[data-stat="total_pages"]');
    const copiedPages = page.locator('ha-home-card .hp-stat[data-stat="copy_pages"]');
    const jams = page.locator('ha-home-card .hp-stat[data-stat="jam_events"]');
    await setOption(hpSettings, 'show_status', false);
    assert(!await hpStatus.isVisible(), 'The printer status indicator can be hidden');
    await setOption(hpSettings, 'show_status', true);
    assert(await hpStatus.isVisible(), 'The printer status indicator can be restored');

    const photo = page.locator('ha-home-card .hp-printer-art');
    await photo.evaluate(image => image.decode());
    const photoHeight = (await photo.boundingBox()).height;
    await setOption(hpSettings, 'compact', true);
    assert((await photo.boundingBox()).height < photoHeight, 'Compact mode reduces the photo height');
    await setOption(hpSettings, 'compact', false);
    const printerDetails = page.locator('ha-home-card .hp-details');
    assert(await printerDetails.isHidden(), 'The unified card starts with printer details closed');
    await photo.click();
    assert(await printerDetails.isVisible(), 'The unified card opens printer details from the photo');

    await setOption(hpSettings, 'show_pages_remaining', false);
    assert(!await pagesRemaining.isVisible() && await printer.isVisible(), 'Remaining pages can be hidden independently');
    await setOption(hpSettings, 'show_pages_remaining', true);
    assert(await pagesRemaining.isVisible(), 'Remaining pages can be restored');
    await setOption(hpSettings, 'show_toner', false);
    assert(!await printer.isVisible() && await pagesRemaining.isVisible(),
      'The toner level can be hidden while keeping the remaining-pages estimate');
    await setOption(hpSettings, 'show_pages_remaining', false);
    assert(!await printer.isVisible() && !await pagesRemaining.isVisible(), 'Both toner readouts can be hidden');
    await setOption(hpSettings, 'show_toner', true);
    await setOption(hpSettings, 'show_pages_remaining', true);

    await setOption(hpSettings, 'show_printed_pages', false);
    assert(!await printedPages.isVisible() && await copiedPages.isVisible(), 'The printed-pages tile can be hidden independently');
    await setOption(hpSettings, 'show_printed_pages', true);
    assert(await printedPages.isVisible(), 'The printed-pages tile can be restored');

    assert(!await jams.isVisible(), 'The extra paper jams counter is hidden by default');
    await setOption(hpSettings, 'show_jams', true);
    assert(await jams.isVisible(), 'The paper jams tile can be enabled when its entity exists');
    await jams.click();
    assert.equal(await page.evaluate(() => live.openedEntities.at(-1)), await page.evaluate(() => live.hp.printers.printing.ids.printer_jams));
    await select(await page.evaluate(() => live.hp.printers.sleep.device));
    assert(await printerDetails.isHidden(), 'Selecting another printer closes the previous printer panel');
    await photo.click();
    assert(!await jams.isVisible(), 'Unavailable printer counters stay hidden');

    const netgear = page.locator('ha-home-card .port[data-port="1"]');
    await select(await page.evaluate(() => live.ms.device));
    await netgear.waitFor();
    assert.equal(await page.locator('ha-home-card .port').count(), 8);
    assert.equal(await printer.count(), 0, 'The previous printer UI is removed when a switch is selected');
    await netgear.click();
    assert.equal(await netgear.getAttribute('aria-pressed'), 'true');
    await page.evaluate(() => {
      live.card.hass = { ...live.hass, states: { ...live.hass.states } };
    });
    assert.equal(await netgear.getAttribute('aria-pressed'), 'true', 'A hass refresh preserves the selected port');

    await select(await page.evaluate(() => live.gs.device));
    await netgear.waitFor();
    assert.match(await page.locator('ha-home-card [aria-label*="NETGEAR GS108Tv3"]').getAttribute('aria-label'), /GS108Tv3/);
    const netgearSettings = page.locator('netgear-switch-card-editor ha-form');
    assert(!await netgearSettings.evaluate(el => el.schema.some(({ name }) => name === 'device_id' || name === 'model')));
    const uptime = page.locator('ha-home-card .tile[data-k="uptime"]');
    assert.equal(await uptime.isVisible(), false, 'GS108Tv3 uptime defaults to hidden');
    await setOption(netgearSettings, 'show_uptime', true);
    await uptime.waitFor({ state: 'visible' });
    await setOption(netgearSettings, 'show_uptime', false);
    await uptime.waitFor({ state: 'hidden' });
    const headerOffsets = await page.evaluate(() => {
      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:start;gap:12px';
      document.body.append(row);
      const devices = [live.hp.printers.printing.device, live.ms.device, live.gs.device];
      const cards = devices.map(() => {
        const card = document.createElement('ha-home-card');
        row.append(card);
        card.hass = live.hass;
        return card;
      });
      const layouts = [false, true].map(compact => cards.map((card, index) => {
        card.setConfig({ type: 'custom:ha-home-card', device_id: devices[index], compact, transparent: true });
        const root = card.shadowRoot.firstElementChild.shadowRoot;
        const surface = root.querySelector('ha-card').getBoundingClientRect();
        const title = root.querySelector('.hp-title, .title').getBoundingClientRect();
        return { x: title.x - surface.x, y: title.y - surface.y };
      }));
      row.remove();
      return layouts;
    });
    for (const [hp, ...switches] of headerOffsets) {
      for (const title of switches) {
        assert(Math.abs(hp.x - title.x) < 1 && Math.abs(hp.y - title.y) < 1,
          'HP and NETGEAR titles align in both default and compact cards');
      }
    }
    assert.deepEqual(errors, [], 'No browser exceptions while loading the module and switching devices');
    console.log('Home Card browser checks passed: ES module loading, single picker entry, editor options, HP and NETGEAR routing, and preserved port interaction.');
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
