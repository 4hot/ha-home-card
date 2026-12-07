/* Contract tests run with Node's built-in runner; no browser or npm dependency. */
const assert = require('node:assert/strict');
const { test } = require('node:test');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'netgear-switch-card.js'), 'utf8');

function environment() {
  const definitions = new Map();
  let now = Date.parse('2026-12-03T17:00:00Z');
  class Clock extends Date { static now() { return now; } }
  class Element extends EventTarget {
    constructor() {
      super();
      this.style = { setProperty() {}, removeProperty() {} };
      this.attributes = new Map();
    }
    setAttribute(name, value) { this.attributes.set(name, String(value)); }
    getAttribute(name) { return this.attributes.get(name) ?? null; }
    removeAttribute(name) { this.attributes.delete(name); }
    appendChild(child) { this.firstElementChild = child; return child; }
    toggleAttribute(name, force) {
      if (force ?? !this.attributes.has(name)) this.setAttribute(name, '');
      else this.removeAttribute(name);
    }
  }
  const customElements = {
    define(name, definition) {
      assert.equal(definitions.has(name), false, `duplicate element registration: ${name}`);
      assert.equal([...definitions.values()].includes(definition), false, `constructor registered twice: ${name}`);
      definitions.set(name, definition);
    },
    get(name) { return definitions.get(name); },
  };
  const context = {
    HTMLElement: Element, customElements,
    window: {},
    document: { createElement(name) { const Constructor = definitions.get(name); return Constructor ? new Constructor() : new Element(); } },
    Event, CustomEvent, EventTarget, console, setTimeout, clearTimeout, setInterval, clearInterval,
    Date: Clock, performance, Intl,
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'netgear-switch-card.js' });
  return { context, definitions, setTime(value) { now = value; }, now: () => now, create(tag = 'netgear-switch-card') {
    const card = new (definitions.get(tag))();
    // Contract tests exercise real discovery, state, and traffic logic. Rendering
    // is covered separately in a real browser, without faking a DOM parser here.
    card._render = () => {};
    return card;
  } };
}

const entity = (device, entityId, suffix, extra = {}) => ({
  device_id: device, entity_id: entityId, unique_id: `mac-aa:bb:cc:dd:ee:ff:${suffix}`,
  platform: 'netgear_ms108eup', disabled_by: null, ...extra,
});
const state = (value, timestamp = '2026-12-03T17:00:00Z', attributes = {}) => ({
  state: String(value), last_updated: timestamp, last_changed: timestamp, attributes,
});
const settle = () => new Promise(resolve => setImmediate(resolve));

test('registers legacy element types without publishing separate picker entries', () => {
  const env = environment();
  for (const tag of ['netgear-switch-card', 'netgear-ms108eup-card', 'netgear-gs108tv3-card']) {
    assert.equal(typeof env.definitions.get(tag), 'function', tag);
  }
  assert.doesNotThrow(() => vm.runInContext(source, env.context));
  assert.equal(env.context.customCards?.length ?? 0, 0);
});

test('rejects invalid configuration and gives model-specific aliases the right defaults', () => {
  const env = environment();
  const card = env.create();
  for (const invalid of [null, [], 'invalid']) assert.throws(() => card.setConfig(invalid), /configuration/i);
  assert.throws(() => card.setConfig({ model: 'gps208' }), /model/i);
  for (const key of ['ports', 'entities', 'labels']) assert.throws(() => card.setConfig({ [key]: [] }), /object/i);
  const ms = env.create('netgear-ms108eup-card');
  const gs = env.create('netgear-gs108tv3-card');
  ms.setConfig({}); gs.setConfig({});
  assert.equal(ms._model, 'ms108eup');
  assert.equal(gs._model, 'gs108tv3');
  assert.equal(ms._ports.length, 8);
  assert.equal(gs._ports.length, 8);
  assert.equal((ms._svg().match(/role="button"/g) || []).length, 8);
  assert.equal((gs._svg().match(/role="button"/g) || []).length, 8);
  assert.match(gs._svg(), /PoE-PD/);
  assert.doesNotMatch(gs._svg(), /class="led pl"/);
});

test('model-specific picker entries choose the matching device when both models exist', () => {
  const env = environment();
  const hass = {
    entities: {
      'binary_sensor.gs_link': entity('gs', 'binary_sensor.gs_link', 'port.1.link'),
      'binary_sensor.ms_link': entity('ms', 'binary_sensor.ms_link', 'port.1.link'),
    },
    devices: { gs: { model: 'GS108Tv3' }, ms: { model: 'MS108EUP' } },
  };
  const ms = env.definitions.get('netgear-ms108eup-card').getStubConfig(hass);
  const gs = env.definitions.get('netgear-gs108tv3-card').getStubConfig(hass);
  assert.equal(ms.device_id, 'ms'); assert.equal(ms.model, 'ms108eup');
  assert.equal(gs.device_id, 'gs'); assert.equal(gs.model, 'gs108tv3');
});

test('uptime changes persist when ha-form updates its data before emitting the event', () => {
  const env = environment();
  const editor = env.definitions.get('netgear-gs108tv3-card').getConfigElement();
  const changes = [];
  editor.addEventListener('config-changed', (event) => changes.push(event.detail.config));
  editor.setConfig({ type: 'custom:netgear-gs108tv3-card', device_id: 'gs' });
  const form = editor.firstElementChild;
  assert.equal(form.data.show_uptime, false);

  const changeForm = (fields) => {
    form.data = { ...form.data, ...fields };
    form.dispatchEvent(new CustomEvent('value-changed', { detail: { value: form.data } }));
  };
  changeForm({ name: 'Basement switch' });
  assert.equal(Object.hasOwn(changes.at(-1), 'show_uptime'), false, 'unrelated changes preserve the model default');
  changeForm({ show_uptime: true });
  assert.equal(changes.at(-1).show_uptime, true);
  assert.equal(form.data.show_uptime, true);
  changeForm({ show_uptime: false });
  assert.equal(changes.at(-1).show_uptime, false);
  assert.equal(form.data.show_uptime, false);
});

test('registry discovery follows unique IDs after renames and selects only the configured device', async () => {
  const env = environment(), card = env.create();
  const rows = [
    entity('switch-a', 'binary_sensor.renamed_link', 'port.1.link'),
    entity('switch-a', 'sensor.szybkosc_portu', 'port.1.speed_mbit_s'),
    entity('switch-a', 'sensor.pereimenovannaya_moshchnost', 'port.1.poe_power_w'),
    entity('switch-a', 'sensor.global_power', 'switch.poe_power_w'),
    entity('switch-b', 'binary_sensor.other_link', 'port.1.link'),
    entity('switch-a', 'binary_sensor.disabled_link', 'port.2.link', { disabled_by: 'user' }),
    entity('switch-a', 'binary_sensor.wrong_platform', 'port.3.link', { platform: 'other_integration' }),
    entity('switch-a', 'binary_sensor.ninth_port', 'port.9.link'),
  ];
  const requests = [];
  card.setConfig({ device_id: 'switch-a', model: 'auto', language: 'en' });
  card.hass = {
    states: {}, devices: { 'switch-a': { model: 'MS108EUP' } },
    async callWS(request) { requests.push(request.type); return rows; },
  };
  await settle();
  assert.deepEqual(requests, ['config/entity_registry/list']);
  assert.equal(card._ports[0].link, 'binary_sensor.renamed_link');
  assert.equal(card._ports[0].speed, 'sensor.szybkosc_portu');
  assert.equal(card._ports[0].power, 'sensor.pereimenovannaya_moshchnost');
  assert.equal(card._global.total, 'sensor.global_power');
  assert.equal(card._ports[1].link, undefined);
  assert.equal(card._ports[2].link, undefined);
  assert.equal(card._ports.length, 8);
  assert.equal(card._model, 'ms108eup');
});

test('auto discovery binds GS switch-wide rates separately from model-specific per-port rates', async () => {
  const env = environment(), card = env.create();
  const rows = [
    entity('gs', 'sensor.gs_in', 'switch.rx_mbit_s'),
    entity('gs', 'sensor.gs_out', 'switch.tx_mbit_s'),
    entity('gs', 'sensor.gs_uptime', 'switch.uptime_s'),
    entity('gs', 'sensor.gs_bytes', 'port.1.rx_bytes'),
    entity('ms', 'sensor.ms_in', 'switch.rx_mbit_s'),
    entity('ms', 'sensor.ms_port_rate', 'port.1.rx_mbit_s'),
  ];
  card.setConfig({ device_id: 'gs' });
  card.hass = { states: {}, async callWS() { return rows; } };
  await settle();
  assert.equal(card._model, 'gs108tv3');
  assert.equal(card._global.rx, 'sensor.gs_in');
  assert.equal(card._global.tx, 'sensor.gs_out');
  assert.equal(card._global.uptime, 'sensor.gs_uptime');
  assert.equal(card._ports[0].rx, undefined);
  card.setConfig({ device_id: 'ms' });
  await settle();
  assert.equal(card._model, 'ms108eup');
  assert.equal(card._ports[0].rx, 'sensor.ms_port_rate');
});

test('does not silently combine multiple switches when no device was selected', async () => {
  const env = environment(), card = env.create();
  card.setConfig({});
  card.hass = { states: {}, async callWS() { return [entity('a', 'binary_sensor.a', 'port.1.link'), entity('b', 'binary_sensor.b', 'port.1.link')]; } };
  await settle();
  assert.equal(card._deviceId, '');
  assert.equal(card._ports.some(port => port.link), false);
  assert.equal(Object.keys(card._global).length, 0);
});

test('explicit overrides stay usable if registry discovery is denied', async () => {
  const env = environment(), card = env.create();
  card.setConfig({
    model: 'ms108eup', language: 'en',
    ports: { 1: { link: 'binary_sensor.custom_link', speed_mbit_s: 'sensor.custom_speed', poe_power_w: 'sensor.custom_power' } },
    entities: { 'switch.poe_power_w': 'sensor.custom_total' },
  });
  card.hass = { states: { 'binary_sensor.custom_link': state('on'), 'sensor.custom_speed': state(2500) }, async callWS() { throw new Error('Forbidden'); } };
  await settle();
  assert.equal(card._registryError, true);
  assert.equal(card._ports[0].link, 'binary_sensor.custom_link');
  assert.equal(card._ports[0].power, 'sensor.custom_power');
  assert.equal(card._global.total, 'sensor.custom_total');
  assert.equal(card._link(card._ports[0]).up, true);
  assert.equal(card._link(card._ports[0]).text, '2,500 Mbit/s');
  assert.equal(card._pending, false);
});

test('a late registry response cannot replace a newly selected device', async () => {
  const env = environment(), card = env.create();
  const pending = [];
  card.setConfig({ device_id: 'a' });
  card.hass = { states: {}, callWS() { return new Promise(resolve => pending.push(resolve)); } };
  card.setConfig({ device_id: 'b' });
  assert.equal(pending.length, 2);
  pending[1]([entity('b', 'binary_sensor.b', 'port.1.link')]);
  await settle();
  pending[0]([entity('a', 'binary_sensor.a', 'port.1.link')]);
  await settle();
  assert.equal(card._deviceId, 'b');
  assert.equal(card._ports[0].link, 'binary_sensor.b');
});

test('link indication distinguishes down, unavailable, malformed and connected states', () => {
  const env = environment(), card = env.create();
  card.setConfig({ model: 'gs108tv3', language: 'en', ports: { 1: { link: 'binary_sensor.link', speed: 'sensor.speed' } } });
  const port = card._ports[0];
  for (const [value, known, up] of [['on', true, true], ['off', true, false], ['unavailable', false, false], ['unknown', false, false], ['unexpected', false, false]]) {
    card._hass = { states: { 'binary_sensor.link': state(value), 'sensor.speed': state(1000) } };
    assert.equal(card._link(port).known, known, value);
    assert.equal(card._link(port).up, up, value);
  }
  card._hass = { states: {} };
  assert.equal(card._link(port).up, false);
  assert.equal(card._link(port).known, false);
});

test('MS traffic LED handles unchanged positive rates, negative values, unavailable and down-link data', () => {
  const env = environment(), card = env.create();
  card.setConfig({ model: 'ms108eup', ports: { 1: { link: 'binary_sensor.link', rx: 'sensor.rx', tx: 'sensor.tx' } } });
  const port = card._ports[0];
  card._hass = { states: { 'binary_sensor.link': state('on'), 'sensor.rx': state(1.5), 'sensor.tx': state(0.5) } };
  assert.equal(card._traffic(port), 2);
  card._hass.states['sensor.rx'] = state(-10);
  card._hass.states['sensor.tx'] = state('unavailable');
  assert.equal(card._traffic(port), 0);
  card._hass.states['sensor.rx'] = state(2);
  env.setTime(env.now() + 60001);
  assert.equal(card._traffic(port), 2, 'HA retains last_updated when a periodically reported rate has not changed');
  card._hass.states['sensor.rx'] = state('unavailable');
  assert.equal(card._traffic(port), 0);
  card._hass.states['sensor.rx'] = state(2, new Date(env.now()).toISOString());
  card._hass.states['binary_sensor.link'] = state('off');
  assert.equal(card._traffic(port), 0);
});

test('GS activity detects a one-byte increase in 64-bit counters and expires after polling stops', () => {
  const env = environment(), card = env.create();
  card.setConfig({ model: 'gs108tv3', language: 'en', ports: { 1: { link: 'binary_sensor.link', rx_bytes: 'sensor.rx_bytes' } } });
  const port = card._ports[0], baseline = 9007199254740992n;
  card._hass = { states: { 'binary_sensor.link': state('on'), 'sensor.rx_bytes': state(baseline) } };
  card._sampleTraffic();
  assert.equal(card._traffic(port), 0, 'a nonzero total alone is not activity');
  env.setTime(env.now() + 30000);
  card._hass.states['sensor.rx_bytes'] = state(baseline + 1n, new Date(env.now()).toISOString());
  card._sampleTraffic();
  assert.equal(card._traffic(port), 1, 'one byte above MAX_SAFE_INTEGER must remain visible');
  assert.equal(card._value('sensor.rx_bytes', 'rx_bytes'), '9,007,199,254,740,993 B');
  env.setTime(env.now() + 45001);
  assert.equal(card._traffic(port), 0, 'stopped polling must stop the activity LED');
});

test('GS counter reset and unavailable samples establish a fresh baseline without spikes', () => {
  const env = environment(), card = env.create();
  card.setConfig({ model: 'gs108tv3', ports: { 1: { link: 'binary_sensor.link', rx_bytes: 'sensor.rx_bytes' } } });
  const port = card._ports[0];
  card._hass = { states: { 'binary_sensor.link': state('on'), 'sensor.rx_bytes': state(1000) } };
  card._sampleTraffic();
  env.setTime(env.now() + 30000);
  card._hass.states['sensor.rx_bytes'] = state(1100, new Date(env.now()).toISOString()); card._sampleTraffic();
  assert.equal(card._traffic(port), 1);
  env.setTime(env.now() + 1000);
  card._hass.states['sensor.rx_bytes'] = state(0, new Date(env.now()).toISOString()); card._sampleTraffic();
  assert.equal(card._traffic(port), 0, 'counter reset must not be interpreted as traffic');
  card._hass.states['sensor.rx_bytes'] = state('unavailable'); card._sampleTraffic();
  assert.equal(card._samples.has('sensor.rx_bytes'), false);
  env.setTime(env.now() + 30000);
  card._hass.states['sensor.rx_bytes'] = state(5000, new Date(env.now()).toISOString()); card._sampleTraffic();
  assert.equal(card._traffic(port), 0, 'first sample after unavailable is a baseline');
});

test('old GS samples and malformed counters cannot start an activity animation', () => {
  const env = environment(), card = env.create();
  card.setConfig({ model: 'gs108tv3', ports: { 1: { link: 'binary_sensor.link', rx_bytes: 'sensor.rx_bytes' } } });
  const port = card._ports[0];
  card._hass = { states: { 'binary_sensor.link': state('on'), 'sensor.rx_bytes': state(1000) } };
  card._sampleTraffic();
  env.setTime(env.now() + 90000);
  card._hass.states['sensor.rx_bytes'] = state(2000); card._sampleTraffic();
  assert.equal(card._traffic(port), 0);
  for (const invalid of ['NaN', '-1', '1.5', 'unknown']) {
    card._hass.states['sensor.rx_bytes'] = state(invalid, new Date(env.now()).toISOString());
    assert.doesNotThrow(() => card._sampleTraffic());
    assert.equal(card._traffic(port), 0);
  }
});

test('GS unavailable counters immediately stop activity and do not bridge an observation gap', () => {
  const env = environment(), card = env.create();
  card.setConfig({ model: 'gs108tv3', ports: { 1: { link: 'binary_sensor.link', rx_bytes: 'sensor.rx_bytes' } } });
  const port = card._ports[0];
  card._hass = { states: { 'binary_sensor.link': state('on'), 'sensor.rx_bytes': state(1000) } };
  card._sampleTraffic();
  env.setTime(env.now() + 30000);
  card._hass.states['sensor.rx_bytes'] = state(2000, new Date(env.now()).toISOString()); card._sampleTraffic();
  assert.equal(card._traffic(port), 1);
  card._hass.states['sensor.rx_bytes'] = state('unavailable'); card._sampleTraffic();
  assert.equal(card._traffic(port), 0);
  card._hass.states['sensor.rx_bytes'] = state(100000, new Date(env.now()).toISOString()); card._sampleTraffic();
  assert.equal(card._traffic(port), 0);
});

test('a normal none PoE fault is displayed as a valid value', () => {
  const env = environment(), card = env.create();
  card.setConfig({ model: 'ms108eup', language: 'en' });
  card._hass = { states: { 'sensor.fault': state('none') } };
  assert.equal(card._value('sensor.fault', 'fault'), 'None');
});

test('switching devices clears counter baselines and port selection', () => {
  const env = environment(), card = env.create();
  card.setConfig({ device_id: 'a', model: 'gs108tv3' });
  card._samples.set('sensor.old', { value: 100n, timestamp: env.now() });
  card._trafficUntil.set(1, env.now() + 45000);
  card._selected = 1;
  card.setConfig({ device_id: 'b', model: 'gs108tv3' });
  assert.equal(card._selected, 0);
  assert.equal(card._samples.size, 0);
  assert.equal(card._trafficUntil.size, 0);
});
