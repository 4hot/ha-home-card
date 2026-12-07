/* Entirely synthetic Home Assistant data. This demo never connects to a printer. */
(() => {
  const STATUS_OPTIONS = ['ready', 'processing', 'scanning', 'copying', 'inpowersave', 'outofpaper', 'trayempty', 'papermisfeed', 'closedoorcover', 'initializing', 'off', 'unknown'];
  function makeHPDemoFixture() {
    const registry = [], states = {}, devices = {}, printers = {}, calls = [];
    let sample = Date.now();
    function addEntity(printer, child, domain, key, value, unit, translation, attributes = {}) {
      const entity = `${domain}.renamed_${printer.key}_${key.toLowerCase()}`;
      const stamp = new Date(sample).toISOString();
      const entry = { entity_id: entity, unique_id: `${printer.serial}_${key}`,
        device_id: child || printer.device, platform: 'hp_printers', translation_key: translation || key,
        disabled_by: null, config_entry_id: 'synthetic-hp-entry' };
      registry.push(entry);
      states[entity] = { entity_id: entity, state: String(value), last_changed: stamp, last_updated: stamp,
        attributes: { friendly_name: `${printer.label}: ${key}`, ...(unit ? { unit_of_measurement: unit } : {}), ...attributes } };
      printer.ids[key] = entity;
      return entity;
    }
    for (const spec of [
      { key: 'sleep', serial: 'DEMO-A', device: 'demo-hp-sleep', label: 'HP LaserJet M234sdw', status: 'inpowersave', total: 2048, copy: 118, scanned: 196, toner: 'unknown', remaining: 1120 },
      { key: 'printing', serial: 'DEMO-B', device: 'demo-hp-printing', label: 'HP LaserJet M234sdw', status: 'processing', total: 8524, copy: 604, scanned: 1430, toner: 64, remaining: 900 },
    ]) {
      const p = printers[spec.key] = { ...spec, ids: {} };
      devices[p.device] = { id: p.device, name: p.label, manufacturer: 'HP', model: 'HP LaserJet MFP M234sdw', model_id: '6GX01A',
        sw_version: p.key === 'printing' ? 'DEMO.001' : undefined,
        identifiers: [['hp_printers', p.serial]], config_entries: ['synthetic-hp-entry'] };
      for (const [kind, suffix, name] of [['toner', 'K', 'Black Cartridge (K)'], ['scanner', 'scanner', 'Scanner'], ['copy', 'copy', 'Copier']]) {
        const child = p[`${kind}Device`] = `${p.device}-${kind}`;
        devices[child] = { id: child, name, manufacturer: 'HP', model: name, via_device_id: p.device,
          identifiers: [['hp_printers', `${p.serial}_${suffix}`]], config_entries: ['synthetic-hp-entry'] };
      }
      addEntity(p, null, 'sensor', 'status', p.status, '', 'status', {
        raw_status: p.status, message: p.status === 'inpowersave' ? 'Power Save' : 'Printing',
        options: STATUS_OPTIONS, device_class: 'enum' });
      addEntity(p, null, 'sensor', 'printer_total_pages', p.total, 'pages');
      addEntity(p, null, 'sensor', 'printer_mono_pages', p.total, 'pages');
      addEntity(p, null, 'sensor', 'printer_duplex_sheets', p.key === 'sleep' ? 481 : 2103, 'sheets');
      if (p.key === 'printing') addEntity(p, null, 'sensor', 'printer_jams', 2, 'jams');
      addEntity(p, p.copyDevice, 'sensor', 'copy_total_pages', p.copy, 'pages');
      addEntity(p, p.scannerDevice, 'sensor', 'scan_job_pages', p.scanned, 'pages');
      addEntity(p, p.scannerDevice, 'sensor', 'scanner_images', p.scanned + p.copy, 'images');
      addEntity(p, p.scannerDevice, 'sensor', 'scanner_flatbed_images', p.scanned + p.copy, 'images');
      addEntity(p, p.tonerDevice, 'sensor', 'K_level', p.toner, '%', 'cartridge_level', { station: 1, consumable_type: 'toner' });
      addEntity(p, p.tonerDevice, 'sensor', 'K_pages_remaining', p.remaining, 'pages', 'cartridge_pages_remaining');
      addEntity(p, p.tonerDevice, 'binary_sensor', 'K_problem', 'off', '', 'cartridge_problem');
    }
    const fixture = {
      registry, printers, calls, delay: 0,
      hass: {
        language: 'ru', locale: { language: 'ru', number_format: 'language' }, states, devices,
        entities: Object.fromEntries(registry.map(entry => [entry.entity_id, entry])),
        formatEntityState(state) {
          const value = Number(state.state);
          if (!Number.isFinite(value)) return state.state;
          const display = new Intl.NumberFormat('ru', { maximumFractionDigits: 2 }).format(value);
          return state.attributes.unit_of_measurement === '%' ? `${display} %` : display;
        },
        callWS: async message => {
          calls.push(message);
          if (fixture.delay) await new Promise(resolve => setTimeout(resolve, fixture.delay));
          if (message.type !== 'config/entity_registry/list') throw new Error(`Unexpected demo call ${message.type}`);
          return registry.map(entry => ({ ...entry }));
        },
        callService: async (...service) => { calls.push({ service }); },
      },
      update(entity, value, attributes) {
        const old = fixture.hass.states[entity];
        sample = Math.max(Date.now(), sample + 1000);
        const stamp = new Date(sample).toISOString();
        fixture.hass = { ...fixture.hass, states: { ...fixture.hass.states, [entity]: { ...old,
          state: String(value), last_updated: stamp, last_changed: old.state === String(value) ? old.last_changed : stamp,
          attributes: { ...old.attributes, ...attributes } } } };
        return fixture.hass;
      },
    };
    return fixture;
  }
  window.makeHPDemoFixture = makeHPDemoFixture;
})();
