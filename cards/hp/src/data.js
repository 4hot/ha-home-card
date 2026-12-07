// Entity IDs can be renamed in HA. Bind using the integration's registry keys.
const HP_PRINTER_PLATFORM = 'hp_printers';
const hpPrinterFields = [
  ['status', 'status', 'printer'],
  ['total_pages', 'printer_total_pages', 'printer'],
  ['duplex_sheets', 'printer_duplex_sheets', 'printer'],
  ['jam_events', 'printer_jams', 'printer'],
  ['copy_pages', 'copy_total_pages', 'child'],
  ['scan_pages', 'scan_job_pages', 'child'],
  ['scanner_images', 'scanner_images', 'child'],
  ['adf_pages', 'scanner_adf_images', 'child'],
  ['flatbed_pages', 'scanner_flatbed_images', 'child'],
  ['toner', 'cartridge_level', 'black', 'K_level'],
  ['pages_remaining', 'cartridge_pages_remaining', 'black', 'K_pages_remaining'],
];

function hpPrinterEntity(entry) {
  const uid = typeof entry.unique_id === 'string' ? entry.unique_id : '';
  for (const [field, translationKey, scope, key = translationKey] of hpPrinterFields) {
    const suffix = `_${key}`;
    if (uid.endsWith(suffix)) {
      return { field, scope, identity: uid.slice(0, -suffix.length) };
    }
    if (entry.translation_key === translationKey && (scope !== 'black' || !uid)) {
      return { field, scope };
    }
  }
}

function hpLocalRegistry(hass) {
  return Object.values(hass?.entities ?? {}).filter(entry => entry?.platform === HP_PRINTER_PLATFORM);
}

function hpPrinterIdentity(device) {
  const identifiers = Array.isArray(device?.identifiers) ? device.identifiers : [];
  return identifiers.find(pair => pair?.[0] === HP_PRINTER_PLATFORM)?.[1];
}

function findHpPrinterDevice(hass, entries = hpLocalRegistry(hass)) {
  const printerIds = new Set(entries.filter(entry =>
    !entry.disabled_by && hpPrinterEntity(entry)?.scope === 'printer').map(entry => entry.device_id));
  const matches = Object.entries(hass?.devices ?? {}).filter(([id, device]) => {
    const model = `${device.model ?? ''} ${device.model_id ?? ''}`;
    return /\b(m234sdw|6gx01a)\b/i.test(model) &&
      (printerIds.has(id) || Boolean(hpPrinterIdentity(device)));
  });
  return matches.length === 1 ? matches[0][0] : undefined;
}

const hpRegistryCache = new WeakMap();
const hpRegistryRefreshMs = 60_000;
const hpRegistryRetryMs = 15_000;

function hpRegistryFor(hass) {
  if (typeof hass?.callWS !== 'function') return;
  const key = hass.connection && typeof hass.connection === 'object' ? hass.connection : hass.callWS;
  let registry = hpRegistryCache.get(key);
  if (!registry) {
    registry = { entries: [], nextLookupAt: 0 };
    hpRegistryCache.set(key, registry);
  }
  if (registry.pending || Date.now() < registry.nextLookupAt) return registry;

  registry.pending = Promise.resolve()
    .then(() => hass.callWS({ type: 'config/entity_registry/list' }))
    .then(entries => {
      if (!Array.isArray(entries)) throw new TypeError('Invalid HA entity registry');
      registry.entries = entries.filter(entry => entry?.platform === HP_PRINTER_PLATFORM);
      registry.error = false;
      registry.nextLookupAt = Date.now() + hpRegistryRefreshMs;
    })
    .catch(() => {
      registry.error = true;
      registry.nextLookupAt = Date.now() + hpRegistryRetryMs;
    })
    .finally(() => { registry.pending = undefined; });
  return registry;
}

class HpPrinterData {
  constructor() {
    this._ids = new Map();
  }

  get loading() { return Boolean(this._registry?.pending); }
  get registryError() { return Boolean(this._registry?.error); }

  id(field) { return this._ids.get(field); }
  get(field) { return this.hass?.states?.[this.id(field)]; }

  update(hass, config, notify) {
    this.hass = hass;
    this._config = config;
    this._notify = notify;
    const registry = hpRegistryFor(hass);
    this._registry = registry;
    this._resolve();

    const pending = registry?.pending;
    if (pending && this._listeningTo !== pending) {
      this._listeningTo = pending;
      pending.then(() => {
        if (this._registry !== registry || this._listeningTo !== pending) return;
        this._listeningTo = undefined;
        this._resolve();
        this._notify?.();
      });
    }
  }

  _resolve() {
    const local = this.hass?.entities, devices = this.hass?.devices;
    const remote = this._registry?.entries, config = this._config;
    if (this._local === local && this._devices === devices &&
      this._remote === remote && this._resolvedConfig === config) return;
    this._local = local;
    this._devices = devices;
    this._remote = remote;
    this._resolvedConfig = config;

    const byId = new Map((remote ?? []).map(entry => [entry.entity_id, entry]));
    for (const entry of hpLocalRegistry(this.hass)) {
      if (entry.entity_id) byId.set(entry.entity_id, { ...byId.get(entry.entity_id), ...entry });
    }
    const entries = Array.from(byId.values());
    this.deviceId = config?.device_id || findHpPrinterDevice(this.hass, entries);
    const ids = new Map();
    if (this.deviceId) {
      const matched = entries.filter(entry => entry.entity_id && !entry.disabled_by)
        .map(entry => ({ entry, ...hpPrinterEntity(entry) })).filter(item => item.field);
      const identities = new Set(matched.filter(({ entry, scope }) =>
        entry.device_id === this.deviceId && scope === 'printer').map(item => item.identity).filter(Boolean));
      const deviceIdentity = hpPrinterIdentity(devices?.[this.deviceId]);
      if (deviceIdentity) identities.add(deviceIdentity);
      for (const { entry, field, scope, identity } of matched) {
        const direct = entry.device_id === this.deviceId;
        const parent = devices?.[entry.device_id]?.via_device_id;
        const child = scope !== 'printer' &&
          (parent === this.deviceId || (!parent && identity && identities.has(identity)));
        if ((direct || child) && !ids.has(field)) ids.set(field, entry.entity_id);
      }
    }
    for (const [field] of hpPrinterFields) {
      const override = config?.entities?.[field];
      if (override === null) ids.delete(field);
      else if (typeof override === 'string' && override) ids.set(field, override);
    }
    this._ids = ids;
  }
}
