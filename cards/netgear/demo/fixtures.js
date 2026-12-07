/* Local demonstration only. All devices, entities and traffic below are fixtures. */
(() => {
  const PORTS = Array.from({ length: 8 }, (_, i) => i + 1);
  const stamp = () => new Date().toISOString();
  function makeFixture(model, { largeCounters = false } = {}) {
    const device = model === 'ms108eup' ? 'demo-ms108eup' : 'demo-gs108tv3';
    const serial = model === 'ms108eup' ? 'serial-demo-ms108eup' : 'mac-aa:bb:cc:dd:ee:ff';
    const states = {}, registry = [], ids = { ports: {}, global: {} }, calls = [];
    let sample = Date.now();
    const add = (domain, key, value, unit, friendlyName, suffix) => {
      const entity = `${domain}.renamed_${model}_${key.replaceAll('.', '_')}`;
      registry.push({ entity_id: entity, unique_id: `${serial}:${suffix || key}`,
        device_id: device, platform: 'netgear_ms108eup', disabled_by: null });
      const now = stamp();
      states[entity] = { entity_id: entity, state: String(value), last_changed: now,
        last_updated: now, last_reported: now,
        attributes: { friendly_name: friendlyName || key, ...(unit ? { unit_of_measurement: unit } : {}) } };
      return entity;
    };
    for (const n of PORTS) {
      const connected = n !== 4 && n !== 8;
      const p = ids.ports[n] = {};
      const field = (name, domain, value, unit) => p[name] = add(domain, `port.${n}.${name}`, value, unit, `Порт ${n} ${name}`);
      field('link', 'binary_sensor', connected ? 'on' : 'off');
      field('speed_mbit_s', 'sensor', connected ? (model === 'ms108eup' && n < 3 ? 2500 : 1000) : 'unavailable', 'Mbit/s');
      field('rx_bytes', 'sensor', model === 'gs108tv3' ? (largeCounters ? '18446744073700000000' : n * 1461048576) : n * 10000000, 'B');
      field('tx_bytes', 'sensor', model === 'gs108tv3' ? (largeCounters ? '18446744073600000000' : n * 445232102) : n * 4000000, 'B');
      if (model === 'ms108eup') {
        field('rx_mbit_s', 'sensor', n === 1 ? 125.8 : n === 2 ? 43.2 : 0, 'Mbit/s');
        field('tx_mbit_s', 'sensor', n === 1 ? 12.4 : n === 2 ? 4.8 : 0, 'Mbit/s');
        field('poe_admin', 'binary_sensor', n < 7 ? 'on' : 'off');
        field('poe_delivery', 'sensor', n < 3 ? 'delivering' : 'searching');
        field('poe_power_w', 'sensor', n === 1 ? 5.2 : n === 2 ? 12.1 : 0, 'W');
        field('poe_fault', 'sensor', 'none');
        field('poe_voltage_v', 'sensor', 53.5, 'V');
        field('duplex', 'sensor', 'full');
      }
    }
    for (const [key, domain, value, unit] of [
      ['switch.links_up', 'sensor', 6, ''],
      ['switch.uptime_s', 'sensor', 432819, 's'],
      ['switch.rx_mbit_s', 'sensor', model === 'ms108eup' ? 169 : 22.5, 'Mbit/s'],
      ['switch.tx_mbit_s', 'sensor', model === 'ms108eup' ? 17.2 : 3.8, 'Mbit/s'],
      ['device.firmware', 'sensor', model === 'ms108eup' ? '1.0.0.10' : '7.1.1.17', ''],
      ...(model === 'ms108eup' ? [
        ['switch.poe_power_w', 'sensor', 17.3, 'W'],
        ['switch.port_leds:control', 'switch', 'on', ''],
        ['switch.power_led:control', 'switch', 'on', ''],
      ] : []),
    ]) ids.global[key] = add(domain, key.replaceAll(':', '_'), value, unit, key, key);
    const fixture = {
      model, device, registry, ids, calls, delay: 0,
      hass: {
        language: 'ru', locale: { language: 'ru', number_format: 'language' }, states,
        devices: { [device]: { id: device, model: model === 'ms108eup' ? 'MS108EUP' : 'GS108Tv3',
          manufacturer: 'NETGEAR', name: model === 'ms108eup' ? 'NETGEAR MS108EUP' : 'NETGEAR GS108Tv3' } },
        entities: Object.fromEntries(registry.map(e => [e.entity_id, e])),
        callWS: async message => {
          calls.push(message);
          if (fixture.delay) await new Promise(resolve => setTimeout(resolve, fixture.delay));
          if (message.type !== 'config/entity_registry/list') throw new Error(`Unexpected demo call ${message.type}`);
          return registry.map(e => ({ ...e }));
        },
        callService: async (...args) => { calls.push({ service: args }); },
      },
      update(entity, value, attributes) {
        const old = fixture.hass.states[entity];
        sample = Math.max(Date.now(), sample + 1000);
        const time = new Date(sample).toISOString();
        fixture.hass = { ...fixture.hass, states: { ...fixture.hass.states,
          [entity]: { ...old, state: String(value), last_updated: time, last_reported: time,
            last_changed: old.state === String(value) ? old.last_changed : time,
            attributes: { ...old.attributes, ...attributes } } } };
        return fixture.hass;
      },
    };
    return fixture;
  }
  window.makeNetgearFixture = makeFixture;
})();
