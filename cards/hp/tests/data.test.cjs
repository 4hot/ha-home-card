const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../src/data.js'), 'utf8');

function dataContext() {
  let time = 0;
  const context = vm.createContext({ Date: { now: () => time } });
  vm.runInContext(source + '\nthis.HpPrinterData = HpPrinterData;', context);
  return { HpPrinterData: context.HpPrinterData, advance(milliseconds) { time += milliseconds; } };
}

function entity(entityId, deviceId, uniqueId, translationKey, extra = {}) {
  return { entity_id: entityId, device_id: deviceId, unique_id: uniqueId,
    translation_key: translationKey, platform: 'hp_printers', ...extra };
}

const state = (value) => ({ state: value });
const flush = () => new Promise(resolve => setImmediate(resolve));

test('registry binding follows renamed entities and keeps printer and child device data separate', () => {
  const { HpPrinterData } = dataContext();
  const entries = [
    entity('sensor.a_relabeled', 'a', 'prefix_A_status', 'status'),
    entity('sensor.b_home_office', 'b', 'prefix_A_longer_status', 'status'),
    entity('sensor.a_impressions_renamed', 'a', 'prefix_A_printer_total_pages'),
    entity('sensor.a_toner', 'a_cartridge', 'prefix_A_K_level', 'cartridge_level'),
    entity('sensor.a_estimated_pages', 'a_cartridge', 'prefix_A_K_pages_remaining'),
    entity('sensor.b_toner', 'b_cartridge', 'prefix_A_longer_K_level', 'cartridge_level'),
    entity('sensor.a_copy_engine', 'a_copy', 'prefix_A_copy_total_pages'),
    entity('sensor.a_feed', 'a_scan', undefined, 'scanner_adf_images'),
    entity('sensor.a_disabled_flatbed', 'a_scan', 'prefix_A_scanner_flatbed_images',
      'scanner_flatbed_images', { disabled_by: 'user' }),
    entity('sensor.b_jobs', 'b_scan', 'prefix_A_longer_scan_job_pages'),
    entity('sensor.ipp_status', 'a', 'lookalike_status', 'status', { platform: 'ipp' }),
  ];
  const data = new HpPrinterData();
  const hass = {
    entities: Object.fromEntries(entries.map(e => [e.entity_id, e])),
    devices: {
      a: { model: 'HP LaserJet MFP M234sdw' },
      b: { model: 'HP LaserJet MFP M234sdw' },
      a_scan: { via_device_id: 'a' },
      b_scan: { via_device_id: 'b' },
    },
    states: {
      'sensor.a_relabeled': state('inpowersave'),
      'sensor.b_home_office': state('processing'),
      'sensor.a_toner': state('unknown'),
      'sensor.a_estimated_pages': state('137'),
      'sensor.b_toner': state('0'),
    },
  };
  data.update(hass, {});
  assert.equal(data.deviceId, undefined, 'does not guess between two same-model printers');
  data.update(hass, { device_id: 'a' });
  assert.equal(data.get('status')?.state, 'inpowersave');
  assert.equal(data.id('total_pages'), 'sensor.a_impressions_renamed');
  assert.equal(data.get('toner')?.state, 'unknown', 'keeps absent percentage distinct from zero');
  assert.equal(data.get('pages_remaining')?.state, '137');
  assert.equal(data.id('copy_pages'), 'sensor.a_copy_engine');
  assert.equal(data.id('adf_pages'), 'sensor.a_feed');
  assert.equal(data.id('flatbed_pages'), undefined, 'disabled entity remains unbound');
  assert.equal(data.id('scan_pages'), undefined, 'other printer scanner is not read');
  data.update(hass, { device_id: 'b', entities: { status: 'sensor.custom', toner: null } });
  assert.equal(data.id('status'), 'sensor.custom');
  assert.equal(data.id('toner'), undefined);
  assert.equal(data.id('pages_remaining'), undefined);
  assert.equal(data.id('scan_pages'), 'sensor.b_jobs');
});

test('registry fallback shares one request and applies only the latest card configuration', async () => {
  const { HpPrinterData } = dataContext();
  let finish, requests = 0;
  const hass = {
    connection: {},
    callWS({ type }) {
      assert.equal(type, 'config/entity_registry/list');
      requests++;
      return new Promise(resolve => { finish = resolve; });
    },
    states: {
      'sensor.a_label': state('ready'),
      'sensor.b_label': state('scanning'),
    },
  };
  const a = new HpPrinterData(), b = new HpPrinterData();
  const notifications = [];
  a.update(hass, { device_id: 'a' }, () => notifications.push('old'));
  b.update(hass, { device_id: 'a' }, () => notifications.push('second card'));
  a.update(hass, { device_id: 'b' }, () => notifications.push('new'));
  assert.equal(a.loading, true);
  await flush();
  assert.equal(requests, 1);
  finish([
    entity('sensor.a_label', 'a', 'A_status'),
    entity('sensor.b_label', 'b', 'B_status'),
  ]);
  await flush();
  assert.equal(a.loading, false);
  assert.equal(a.get('status')?.state, 'scanning');
  assert.equal(b.get('status')?.state, 'ready');
  assert.deepEqual(notifications.sort(), ['new', 'second card']);
});

test('registry failure keeps manual bindings usable and retries after a delay', async () => {
  const { HpPrinterData, advance } = dataContext();
  const data = new HpPrinterData();
  let attempts = 0;
  const hass = {
    connection: {},
    async callWS() {
      if (++attempts === 1) throw new Error('not ready');
      return [entity('sensor.auto_status', 'a', 'A_status')];
    },
    states: {
      'sensor.manual_toner': state('0'),
      'sensor.auto_status': state('ready'),
    },
  };
  const config = { device_id: 'a', entities: { toner: 'sensor.manual_toner' } };
  data.update(hass, config);
  await flush();
  assert.equal(data.registryError, true);
  assert.equal(data.get('toner')?.state, '0');
  data.update(hass, config);
  await flush();
  assert.equal(attempts, 1);
  advance(15_000);
  data.update(hass, config);
  await flush();
  assert.equal(attempts, 2);
  assert.equal(data.registryError, false);
  assert.equal(data.get('status')?.state, 'ready');
});
