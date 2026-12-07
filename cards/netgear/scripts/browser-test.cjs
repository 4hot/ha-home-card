/* Browser checks against local HA fixtures. No Home Assistant connection is made. */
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
  const page = await browser.newPage({ viewport: { width: 1220, height: 800 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(pathToFileURL(path.join(project, 'demo/index.html')).href);
    await page.waitForFunction(() => window.demoReady);
    await page.waitForFunction(() => ['ms', 'gs'].every(id => demo[id].card.shadowRoot?.querySelector('.port.up')));
    const uptimeTile = id => page.locator(`#${id} .tile[data-k="uptime"]`);
    assert(await uptimeTile('ms').isVisible(), 'MS uptime is visible with default settings');
    assert(await uptimeTile('gs').isHidden(), 'GS uptime stays opt-in');
    for (const [direction, expected] of [['rx', '22,5'], ['tx', '3,8']]) {
      const tile = page.locator(`#gs .tile[data-k="${direction}"]`);
      const entity = await page.evaluate(key => demo.gs.fixture.ids.global[`switch.${key}_mbit_s`], direction);
      assert(await tile.isVisible(), `GS ${direction} is visible`);
      assert.equal(await tile.getAttribute('data-entity'), entity);
      assert.equal(await tile.locator('.v').textContent(), expected + 'Mbit/s');
    }
    await page.evaluate(() => {
      demo.ms.card.setConfig({ ...demo.ms.card._c, show_uptime: false });
      demo.gs.card.setConfig({ ...demo.gs.card._c, show_uptime: true });
    });
    assert(await uptimeTile('ms').isHidden(), 'Explicit false hides MS uptime');
    assert(await uptimeTile('gs').isVisible(), 'Explicit true shows GS uptime');
    const panels = await page.evaluate(() => ['ms', 'gs'].map(id => demo[id].card.shadowRoot.querySelector('svg').getBoundingClientRect().height));
    assert.equal(panels[0], panels[1], 'Both panels occupy the same height at equal card widths');
    const artwork = await page.evaluate(() => ['ms', 'gs'].map(id => {
      const root = demo[id].card.shadowRoot, svg = root.querySelector('svg');
      const box = el => { const bounds = el.getBoundingClientRect(); return { width: bounds.width, height: bounds.height, left: bounds.left, right: bounds.right }; };
      const brand = svg.querySelector('.brand-mark'), brandStyle = getComputedStyle(brand);
      return { brand: { text: brand.textContent, ...box(brand), font: brandStyle.font, fill: brandStyle.fill },
        sockets: [...svg.querySelectorAll('.socket-art')].map(art => ({
          frame: box(art.querySelector('.socket-frame')), jack: box(art.querySelector('.sock')),
          pins: art.querySelectorAll('.pin').length,
          jackFill: getComputedStyle(art.querySelector('.sock')).fill,
          pinFill: getComputedStyle(art.querySelector('.pin')).fill,
        })),
        legend: svg.querySelector('.link-legend') ? box(svg.querySelector('.link-legend')) : null };
    }));
    const closeTo = (actual, expected, message) => assert(Math.abs(actual - expected) < .02, `${message}: ${actual} vs ${expected}`);
    assert.equal(artwork[0].brand.text, 'NETGEAR');
    assert.equal(artwork[1].brand.text, 'NETGEAR');
    assert.equal(artwork[0].brand.font, artwork[1].brand.font, 'Both NETGEAR logos use the same typography');
    assert.equal(artwork[0].brand.fill, artwork[1].brand.fill, 'Both NETGEAR logos use the same color');
    for (const dimension of ['width', 'height']) closeTo(artwork[0].brand[dimension], artwork[1].brand[dimension], `Visible NETGEAR logo ${dimension} matches`);
    for (let n = 0; n < 8; n++) {
      const [ms, gs] = artwork.map(model => model.sockets[n]);
      for (const shape of ['frame', 'jack']) for (const dimension of ['width', 'height']) closeTo(ms[shape][dimension], gs[shape][dimension], `Port ${n + 1} visible ${shape} ${dimension} matches`);
      assert.equal(ms.pins, 8, `MS port ${n + 1} has eight contacts`);
      assert.equal(gs.pins, ms.pins, `GS port ${n + 1} has matching contacts`);
      assert.equal(gs.jackFill, ms.jackFill, `Port ${n + 1} jack color matches`);
      assert.equal(gs.pinFill, ms.pinFill, `Port ${n + 1} contact color matches`);
    }
    assert(artwork[1].legend.left > artwork[1].brand.right, 'GS link legend clears the NETGEAR logo');
    await page.evaluate(() => {
      const { card, fixture } = demo.ms;
      card.setConfig({ ...card._c, tile_background: 'red', hide_tile_background: true });
      demo.ms.update(fixture.ids.ports[1].rx_bytes, '12.5', { unit_of_measurement: 'GiB' });
    });
    await page.locator('#ms .port').first().click();
    assert.match(await page.locator('#ms .metric[data-key="rx_bytes"] b').innerText(), /12,5 GiB/);
    const tile = page.locator('#ms .tile:not(.hide)').first();
    assert.equal(await tile.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');
    const details = page.locator('#ms .detail');
    assert.equal(await details.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');
    await page.evaluate(() => {
      demo.ms.fixture.hass.formatEntityState = state => new Intl.NumberFormat('ru', {
        minimumFractionDigits: 2, maximumFractionDigits: 2,
      }).format(Number(state.state)) + ' ' + state.attributes.unit_of_measurement;
      demo.ms.update(demo.ms.fixture.ids.ports[1].rx_bytes, '8.960988865142', { unit_of_measurement: 'TB' });
    });
    assert.equal(await page.locator('#ms .metric[data-key="rx_bytes"] b').innerText(), '8,96 TB');
    await page.evaluate(() => {
      const { card, fixture } = demo.ms;
      const uptime = fixture.ids.global['switch.uptime_s'];
      window.uptimeFormats = [];
      fixture.hass.formatEntityState = state => {
        if (state.entity_id !== uptime) return state.state;
        uptimeFormats.push(state.entity_id);
        return new Intl.NumberFormat('ru', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
          .format(Number(state.state) / 3600) + ' ч';
      };
      fixture.update(uptime, '22896', { unit_of_measurement: 's', device_class: 'duration' });
      card.setConfig({ ...card._c, show_uptime: true });
      card.hass = fixture.hass;
    });
    assert.equal((await page.locator('#ms .tile[data-k="uptime"] .v').innerText()).trim(), '6,36 ч', 'Uptime uses Home Assistant duration formatting with its decimals and display unit');
    assert(await page.evaluate(() => uptimeFormats.includes(demo.ms.fixture.ids.global['switch.uptime_s'])), 'Uptime formatter receives the selected Home Assistant state');
    await page.evaluate(() => {
      delete demo.ms.fixture.hass.formatEntityState;
      demo.ms.update(demo.ms.fixture.ids.global['switch.uptime_s'], '6.3644', { unit_of_measurement: 'h' });
    });
    assert.equal((await page.locator('#ms .tile[data-k="uptime"] .v').innerText()).trim(), '6,36 h', 'Uptime fallback respects a converted duration unit');
    await page.evaluate(() => demo.ms.card.setConfig({ ...demo.ms.card._c, hide_tile_background: false }));
    assert.equal(await tile.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 0, 0)');
    await page.reload();
    await page.waitForFunction(() => window.demoReady);
    for (const id of ['ms', 'gs']) {
      await page.waitForFunction(id => document.getElementById(id).shadowRoot?.querySelectorAll('.port').length === 8, id);
      await page.waitForFunction(id => document.getElementById(id).shadowRoot?.querySelectorAll('.port.up').length === 6, id);
      const card = page.locator(`#${id}`);
      for (let n = 0; n < 8; n++) {
        const port = card.locator('.port').nth(n);
        await port.click();
        assert(await port.evaluate(el => el.classList.contains('sel')), `${id} port ${n + 1} selects`);
        assert.match(await card.locator('.detail').innerText(), new RegExp(String(n + 1)), `${id} port details`);
      }
      const first = card.locator('.port').first();
      await first.focus();
      await first.press('Enter');
      assert(await first.evaluate(el => el.classList.contains('sel')), `${id} keyboard selection`);
      await page.evaluate(id => {
        const { card, fixture } = demo[id];
        window.focusedPort = card.shadowRoot.activeElement;
        for (let n = 0; n < 12; n++) {
          card.hass = { ...fixture.hass, states: { ...fixture.hass.states } };
        }
      }, id);
      assert(await first.evaluate(el => el.classList.contains('sel')), `${id} selection survives state updates`);
      assert(await page.evaluate(id => document.getElementById(id).shadowRoot.activeElement === window.focusedPort, id), `${id} focused element survives state updates`);
    }
    assert(await page.locator('#ms .port.up.traf .link-led').first().evaluate(led => getComputedStyle(led).animationName === 'none'), 'Reduced motion disables LED animation');
    await page.evaluate(() => {
      const { fixture, card } = demo.ms;
      for (let n = 1; n <= 8; n++) {
        fixture.update(fixture.ids.ports[n].poe_delivery, 'unavailable');
        fixture.update(fixture.ids.ports[n].poe_power_w, 'unavailable');
      }
      card.hass = fixture.hass;
    });
    assert.equal((await page.locator('#ms .tile[data-k="poe"] .v').innerText()).trim(), '--/8', 'Missing PoE data must show unknown count');
    for (const [speed, expected] of [[1000, [true, true]], [100, [true, false]], [10, [false, true]]]) {
      await page.evaluate(speed => demo.gs.update(demo.gs.fixture.ids.ports[1].speed_mbit_s, speed), speed);
      const lit = await page.locator('#gs .port').first().evaluate(port => ['.link-led', '.speed-led'].map(selector => getComputedStyle(port.querySelector(selector)).fill === 'rgb(61, 220, 106)'));
      assert.deepEqual(lit, expected, `GS ${speed} Mbit/s dual LED pattern`);
    }
    for (const [id, speed, expected] of [['gs', '1', '1 Gbit/s'], ['ms', '2.5', '2,5 Gbit/s']]) {
      await page.evaluate(({ id, speed }) => {
        const { fixture } = demo[id];
        fixture.hass.formatEntityState = state => new Intl.NumberFormat('ru', { maximumFractionDigits: 2 })
          .format(Number(state.state)) + ' ' + state.attributes.unit_of_measurement;
        demo[id].update(fixture.ids.ports[1].speed_mbit_s, speed, { unit_of_measurement: 'Gbit/s' });
      }, { id, speed });
      assert.equal(await page.locator(`#${id} .link-value`).innerText(), expected, `${id} selected port header uses Home Assistant's converted speed`);
      assert.equal(await page.locator(`#${id} .metric[data-key="speed"] b`).innerText(), expected, `${id} speed detail agrees with its header`);
    }
    assert.deepEqual(await page.locator('#gs .port').first().evaluate(port => ['.link-led', '.speed-led']
      .map(selector => getComputedStyle(port.querySelector(selector)).fill === 'rgb(61, 220, 106)')), [true, true], 'GS 1 Gbit/s lights both LEDs');
    await page.evaluate(() => {
      const fixture = makeNetgearFixture('gs108tv3', { largeCounters: true });
      const card = document.createElement('netgear-switch-card'); card.id = 'gs';
      card.setConfig({ type: 'custom:netgear-switch-card', device_id: fixture.device, model: fixture.model, language: 'ru' });
      document.getElementById('gs').replaceWith(card); card.hass = fixture.hass;
      demo.gs = { fixture, card, update(entity, value, attributes) { card.hass = fixture.update(entity, value, attributes); } };
    });
    await page.waitForFunction(() => document.getElementById('gs').shadowRoot?.querySelectorAll('.port.up').length === 6);
    assert.equal(await page.locator('#gs .port.traf').count(), 0, 'Initial nonzero GS counters must not imply activity');
    await page.evaluate(() => demo.gs.update(demo.gs.fixture.ids.ports[1].rx_bytes, '18446744073700000001'));
    await page.waitForFunction(() => document.getElementById('gs').shadowRoot.querySelector('.port').classList.contains('traf'));
    await page.evaluate(() => demo.gs.update(demo.gs.fixture.ids.ports[1].rx_bytes, '5'));
    assert.equal(await page.locator('#gs .port').first().evaluate(el => el.classList.contains('traf')), false, 'Counter reset clears activity');
    await page.evaluate(() => {
      const { fixture, card } = demo.gs;
      for (let n = 1; n <= 8; n++) fixture.update(fixture.ids.ports[n].link, 'unavailable');
      card.hass = fixture.hass;
    });
    assert.equal(await page.locator('#gs .port.up').count(), 0, 'Unavailable links must not glow');
    assert.equal(await page.locator('#gs .port.traf').count(), 0, 'Unavailable links must not animate');
    assert.equal(await page.evaluate(() => [...demo.ms.fixture.calls, ...demo.gs.fixture.calls].filter(call => call.service).length), 0, 'Selecting ports must not send service commands');

    await page.evaluate(() => {
      const fixture = makeNetgearFixture('gs108tv3'); fixture.delay = 80; fixture.hass.entities = {}; fixture.hass.devices = {};
      const card = document.createElement('netgear-switch-card'); card.id = 'async';
      card.setConfig({ type: 'custom:netgear-switch-card', device_id: fixture.device, model: 'auto' });
      document.querySelector('.cards').appendChild(card); card.hass = fixture.hass;
      window.asyncFixture = fixture;
    });
    await page.waitForFunction(() => document.getElementById('async').shadowRoot?.querySelectorAll('.port.up').length === 6);
    assert(await page.evaluate(() => asyncFixture.calls.some(c => c.type === 'config/entity_registry/list')), 'Asynchronous registry discovery works');
    assert(await uptimeTile('async').isHidden(), 'Auto-detected GS uptime stays hidden');
    await page.evaluate(() => {
      const fixture = makeNetgearFixture('ms108eup');
      fixture.delay = 80; fixture.hass.entities = {}; fixture.hass.devices = {};
      const card = document.getElementById('async');
      card.hass = fixture.hass;
      card.setConfig({ model: 'auto', device_id: fixture.device });
    });
    await uptimeTile('async').waitFor({ state: 'visible' });
    assert(await page.evaluate(() => document.getElementById('async')._model === 'ms108eup'), 'Auto-detected MS shows uptime after asynchronous discovery');
    const editorDefaults = await page.evaluate(() => {
      const editor = customElements.get('netgear-switch-card').getConfigElement();
      const fixture = demo.ms.fixture;
      editor.setConfig({ device_id: fixture.device });
      editor.hass = fixture.hass;
      const result = [editor._form.data.show_uptime];
      const edit = changes => editor._form.dispatchEvent(new CustomEvent('value-changed', {
        detail: { value: { ...editor._form.data, ...changes } },
      }));
      edit({ name: 'Updated name' });
      result.push(Object.hasOwn(editor._c, 'show_uptime'));
      edit({ model: 'gs108tv3' });
      result.push(editor._form.data.show_uptime);
      edit({ show_uptime: true });
      result.push(editor._c.show_uptime);
      edit({ model: 'ms108eup' });
      edit({ show_uptime: false });
      edit({ name: 'Updated again' });
      result.push(editor._form.data.show_uptime, editor._c.show_uptime);
      for (const tag of ['netgear-ms108eup-card', 'netgear-gs108tv3-card']) {
        const aliasEditor = customElements.get(tag).getConfigElement();
        aliasEditor.setConfig({});
        result.push(aliasEditor._form.data.show_uptime);
      }
      return result;
    });
    assert.deepEqual(editorDefaults, [true, false, false, true, false, false, true, false],
      'Editor follows the selected model and only saves explicit uptime changes');
    await page.evaluate(() => document.getElementById('async').remove());

    await page.evaluate(() => {
      const fixture = makeNetgearFixture('gs108tv3');
      const missingLink = fixture.ids.ports[1].link;
      fixture.registry.splice(fixture.registry.findIndex(entry => entry.entity_id === missingLink), 1);
      delete fixture.hass.entities[missingLink]; delete fixture.hass.states[missingLink];
      const card = document.createElement('netgear-switch-card'); card.id = 'summary';
      card.setConfig({ type: 'custom:netgear-switch-card', device_id: fixture.device, model: fixture.model });
      document.querySelector('.cards').appendChild(card); card.hass = fixture.hass;
      window.summaryFixture = fixture;
    });
    await page.waitForFunction(() => document.getElementById('summary').shadowRoot?.querySelector('.tile[data-k="links"] .v')?.textContent.trim() === '6/8');
    assert.match(await page.locator('#summary #psbadge').innerText(), /^6\/8\b/, 'Global links count remains authoritative when a port entity is disabled');
    await page.evaluate(() => {
      const fixture = summaryFixture, globalLinks = fixture.ids.global['switch.links_up'];
      fixture.registry.splice(fixture.registry.findIndex(entry => entry.entity_id === globalLinks), 1);
      delete fixture.hass.entities[globalLinks]; delete fixture.hass.states[globalLinks];
      document.getElementById('summary').hass = { ...fixture.hass, states: { ...fixture.hass.states } };
    });
    await page.waitForFunction(() => document.getElementById('summary').shadowRoot?.querySelector('.tile[data-k="links"] .v')?.textContent.trim() === '--/8');
    assert.match(await page.locator('#summary #psbadge').innerText(), /^--\/8\b/, 'Missing global and incomplete port data show an unknown count');
    await page.evaluate(() => document.getElementById('summary').remove());

    // Restore the demonstration before creating review screenshots.
    await page.reload();
    await page.waitForFunction(() => window.demoReady && document.getElementById('ms').shadowRoot?.querySelectorAll('.port.up').length === 6);
    await page.locator('#ms .port').first().click();
    await page.locator('#gs .port').nth(1).click();
    await fs.mkdir(path.join(project, 'dist'), { recursive: true });
    await page.screenshot({ path: path.join(project, 'dist/preview-dark.png'), fullPage: true });
    await page.locator('#theme').click();
    await page.screenshot({ path: path.join(project, 'dist/preview-light.png'), fullPage: true });
    for (const width of [320, 390, 900]) {
      await page.setViewportSize({ width, height: 900 });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `No page overflow at ${width}px`);
      for (const id of ['ms', 'gs']) assert(await page.locator(`#${id}`).evaluate(card => {
        const surface = card.shadowRoot.querySelector('ha-card');
        return surface.scrollWidth <= surface.clientWidth + 1;
      }), `No card overflow at ${width}px (${id})`);
      if (width === 390) await page.screenshot({ path: path.join(project, 'dist/preview-mobile.png'), fullPage: true });
    }
    assert.deepEqual(errors, [], 'No browser exceptions');
    if (process.argv.includes('--update-preview')) {
      await page.setViewportSize({ width: 1220, height: 800 });
      await page.evaluate(() => document.body.classList.remove('light'));
      await fs.mkdir(path.join(project, 'docs'), { recursive: true });
      await page.locator('main').screenshot({ path: path.join(project, 'docs/preview.jpg'), type: 'jpeg', quality: 80 });
    }
    console.log('Browser checks passed: both 8-port layouts, pointer/keyboard details, focus retention, renamed-entity discovery, async registry, authoritative global links and unknown partial counts, GS 64-bit activity/reset and speed LEDs, unknown PoE count, unavailable states, reduced motion, read-only port actions, editor, light/dark/mobile layouts.');
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
