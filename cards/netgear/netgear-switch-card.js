/* NETGEAR Switch Cards v0.1.6
 * Adapted from skyrotter/ha-appliance-electromenager-cards, src/cards/poe-switch.js
 * Upstream revision: 56abe1a254b7b1e68b982dba75e12f413ecb66a2.
 * NETGEAR adaptation: local entity discovery and model-specific front panels.
 *
 * MIT License
 * Copyright (c) 2026 Nicolas
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
(() => {
  'use strict';
  const TAG = 'netgear-switch-card';
  if (customElements.get(TAG)) return;
  const PLATFORM = 'netgear_ms108eup';
  const bitsPerRateUnit = new Map([
    ['bit/s', 1], ['kbit/s', 1e3], ['Mbit/s', 1e6], ['Gbit/s', 1e9],
    ['B/s', 8], ['kB/s', 8e3], ['MB/s', 8e6], ['GB/s', 8e9],
    ['KiB/s', 8 * 1024], ['MiB/s', 8 * 1024 ** 2], ['GiB/s', 8 * 1024 ** 3],
  ]);
  const MODELS = { ms108eup: 'MS108EUP', gs108tv3: 'GS108Tv3' };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const T = {
    en: { name: 'NETGEAR switch', unavailable: 'Unavailable', up: 'Up', down: 'Down', on: 'On', off: 'Off', total: 'Total power', poe: 'PoE ports', links: 'Links', port: 'Port', power: 'Power', voltage: 'Voltage', current: 'Current', temperature: 'Temperature', fault: 'PoE fault', delivery: 'PoE delivery', poe_admin: 'PoE enabled', duplex: 'Duplex', speed: 'Link speed', rx: 'Receive', tx: 'Send', rx_bytes: 'Received', tx_bytes: 'Sent', uptime: 'Uptime', firmware: 'Firmware', hint: 'Tap a port for its details', select_device: 'Choose the switch in the card editor', discovery_error: 'Entity discovery failed. Reload the dashboard or configure explicit entities.', no_entities: 'No enabled entities found for this switch', missing: 'Unknown', delivering: 'Delivering', searching: 'Searching', none: 'None', name_field: 'Name', device_id: 'NETGEAR switch', model: 'Model', auto: 'Automatic', language: 'Language', compact: 'Compact', animations: 'Animations', show_status: 'Status badge', show_total: 'Total power tile', show_poe: 'PoE ports tile', show_links: 'Links tile', show_traffic: 'Traffic tiles', show_uptime: 'Uptime tile', illustration_size: 'Illustration size (%)', transparent: 'Transparent background', tile_background: 'Tile background', tile_order: 'Tile order', label: 'Label first', value: 'Value first', labels: 'Custom labels', entities: 'Global entity overrides', ports: 'Port entity overrides', details: 'Details', full: 'Full', half: 'Half' },
    ru: { name: 'Коммутатор NETGEAR', unavailable: 'Недоступен', up: 'Подключено', down: 'Нет связи', on: 'Вкл.', off: 'Выкл.', total: 'Мощность PoE', poe: 'Порты PoE', links: 'Подключено', port: 'Порт', power: 'Мощность', voltage: 'Напряжение', current: 'Ток', temperature: 'Температура', fault: 'Ошибка PoE', delivery: 'Питание PoE', poe_admin: 'PoE разрешён', duplex: 'Дуплекс', speed: 'Скорость связи', rx: 'Приём', tx: 'Передача', rx_bytes: 'Принято', tx_bytes: 'Передано', uptime: 'Время работы', firmware: 'Прошивка', hint: 'Нажмите на порт, чтобы увидеть его параметры', select_device: 'Выберите коммутатор в редакторе карточки', discovery_error: 'Не удалось найти сущности. Обновите панель или укажите сущности вручную.', no_entities: 'Для коммутатора не найдены включённые сущности', missing: 'Неизвестно', delivering: 'Подаётся', searching: 'Поиск устройства', none: 'Нет', name_field: 'Название', device_id: 'Коммутатор NETGEAR', model: 'Модель', auto: 'Автоматически', language: 'Язык', compact: 'Компактный вид', animations: 'Анимация', show_status: 'Индикатор состояния', show_total: 'Плитка мощности PoE', show_poe: 'Плитка портов PoE', show_links: 'Плитка подключений', show_traffic: 'Плитки трафика', show_uptime: 'Плитка времени работы', illustration_size: 'Размер рисунка (%)', transparent: 'Прозрачный фон', tile_background: 'Фон плиток', tile_order: 'Порядок в плитке', label: 'Подпись сверху', value: 'Значение сверху', labels: 'Свои подписи', entities: 'Общие сущности вручную', ports: 'Сущности портов вручную', details: 'Параметры', full: 'Полный', half: 'Полудуплекс' },
    pl: { name: 'Przełącznik NETGEAR', unavailable: 'Niedostępny', up: 'Połączono', down: 'Brak połączenia', on: 'Wł.', off: 'Wył.', total: 'Moc PoE', poe: 'Porty PoE', links: 'Połączenia', port: 'Port', power: 'Moc', voltage: 'Napięcie', current: 'Prąd', temperature: 'Temperatura', fault: 'Błąd PoE', delivery: 'Zasilanie PoE', poe_admin: 'PoE włączone', duplex: 'Dupleks', speed: 'Szybkość łącza', rx: 'Odbiór', tx: 'Wysyłanie', rx_bytes: 'Odebrano', tx_bytes: 'Wysłano', uptime: 'Czas pracy', firmware: 'Oprogramowanie', hint: 'Dotknij portu, aby zobaczyć jego parametry', select_device: 'Wybierz przełącznik w edytorze karty', discovery_error: 'Nie udało się wykryć encji. Odśwież panel lub wskaż encje ręcznie.', no_entities: 'Nie znaleziono włączonych encji tego przełącznika', missing: 'Nieznane', delivering: 'Zasilanie', searching: 'Wyszukiwanie', none: 'Brak', name_field: 'Nazwa', device_id: 'Przełącznik NETGEAR', model: 'Model', auto: 'Automatycznie', language: 'Język', compact: 'Widok kompaktowy', animations: 'Animacje', show_status: 'Stan', show_total: 'Kafelek mocy PoE', show_poe: 'Kafelek portów PoE', show_links: 'Kafelek połączeń', show_traffic: 'Kafelki ruchu', show_uptime: 'Kafelek czasu pracy', illustration_size: 'Rozmiar ilustracji (%)', transparent: 'Przezroczyste tło', tile_background: 'Tło kafelków', tile_order: 'Kolejność kafelka', label: 'Etykieta u góry', value: 'Wartość u góry', labels: 'Własne etykiety', entities: 'Własne encje ogólne', ports: 'Własne encje portów', details: 'Szczegóły', full: 'Pełny', half: 'Półdupleks' },
  };
  const language = (c, h) => {
    const key = String(c?.language || h?.language || h?.locale?.language || 'en').toLowerCase().split('-')[0];
    return T[key] ? key : 'en';
  };
  const CSS = `
:host{display:block;height:100%}ha-card{height:100%;box-sizing:border-box;display:block;padding:10px 12px 12px;overflow:hidden;--ps-ok:var(--appliance-ok-color,#43a047);--ps-warn:var(--appliance-warn-color,#ffa000);--ps-alert:var(--appliance-alert-color,#db4437)}
.head{display:flex;align-items:center;justify-content:space-between;gap:8px}.title{font-size:14px;font-weight:500;color:var(--primary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.badge{font-size:11px;font-weight:600;padding:2px 8px;border-radius:12px;background:var(--secondary-background-color);color:var(--secondary-text-color);white-space:nowrap}.online .badge{background:color-mix(in srgb,var(--ps-ok) 20%,transparent);color:var(--ps-ok)}.unavailable .badge{background:color-mix(in srgb,var(--ps-alert) 20%,transparent);color:var(--ps-alert)}
svg{display:block;width:100%;max-width:calc(560px * var(--illus-scale,1));height:auto;margin:6px auto 0;overflow:visible}.port{cursor:pointer;outline:none}.sock{fill:#15181c;stroke:#5b636c;stroke-width:1}.pin{fill:#c9a24a}.led{fill:#2b3138;transition:fill .3s}.up .ll{fill:#3ddc6a;filter:drop-shadow(0 0 2px #3ddc6a)}.up.traf .ll{animation:psblink var(--tr,1s) steps(1) infinite}.poe .pl{fill:#7a5a1a}.act .pl{fill:#ffb300;filter:drop-shadow(0 0 3px #ffb300);animation:psbreath 2.4s ease-in-out infinite}.fault .pl{fill:#db4437;filter:drop-shadow(0 0 3px #db4437)}.num{font:600 7.5px/1 sans-serif;fill:#d7dce2;text-anchor:middle}.gs .num{fill:#e2e6eb}.sel .sock,.port:focus-visible .sock{stroke:var(--primary-color,#03a9f4);stroke-width:2}.sel .selr,.port:focus-visible .selr{opacity:1}.selr{opacity:0;fill:none;stroke:var(--primary-color,#03a9f4);stroke-width:1.2;stroke-dasharray:3 2}.dim{opacity:.35}.unavailable svg{filter:grayscale(.8) opacity(.6)}.pwr.on,.poemax.on{fill:#3ddc6a;filter:drop-shadow(0 0 2px #3ddc6a)}.poemax.warn{fill:#ffb300}.panel-text{font-family:sans-serif;fill:#d1d6de}.status-note{font-size:12px;color:var(--secondary-text-color);margin-top:8px;overflow-wrap:anywhere}.status-note:empty{display:none}
@keyframes psblink{0%,100%{opacity:1}50%{opacity:.25}}@keyframes psbreath{50%{opacity:.45}}.noanim *{animation:none!important}@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
.detail{margin-top:8px;padding:8px 10px;border-radius:12px;background:var(--ac-tile-bg,rgba(127,127,127,.09));font-size:12px;color:var(--primary-text-color)}.detail.hint{color:var(--secondary-text-color);text-align:center}.detail .dh{display:flex;align-items:center;justify-content:space-between;gap:8px;font-weight:600;font-size:13px}.detail .dg{display:grid;grid-template-columns:repeat(auto-fit,minmax(80px,1fr));gap:4px 10px;margin-top:6px;color:var(--secondary-text-color)}.detail .dg b{display:block;color:var(--primary-text-color);font-weight:600;overflow-wrap:anywhere}.detail .metric[data-entity]{cursor:pointer}.detail .metric:focus-visible{outline:2px solid var(--primary-color,#03a9f4);outline-offset:2px;border-radius:3px}.detail .metric.hide{display:none}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(86px,1fr));gap:6px;margin-top:8px}.tile{box-sizing:border-box;display:flex;flex-direction:column;background:var(--ac-tile-bg,rgba(127,127,127,.09));border-radius:10px;padding:5px 7px;min-width:0;overflow:hidden;text-align:center}.tile[data-entity]{cursor:pointer}:host([tile-order="value"]) .tile{flex-direction:column-reverse}:host([tile-order="value"]) .tile .v{margin:0 0 2px}.tile .l{display:flex;align-items:center;justify-content:center;gap:3px;font-size:10px;line-height:14px;color:var(--secondary-text-color);min-width:0}.tile .l span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.tile .l ha-icon{--mdc-icon-size:13px;flex:none}.tile .v{font-size:14px;line-height:18px;font-weight:600;color:var(--primary-text-color);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tile .v small{font-size:10px;font-weight:400;color:var(--secondary-text-color);margin-left:2px}.tile.hide{display:none}.tile:focus-visible{outline:2px solid var(--primary-color,#03a9f4);outline-offset:-2px}
ha-card.compact{display:flex;flex-direction:column;padding:6px}.compact .head{flex:none}.compact .title{font-size:12px;line-height:16px}.compact .badge{font-size:10px;padding:0 6px}.compact svg{margin-top:3px}.compact .tiles{gap:3px;margin-top:4px}.compact .tile{padding:2px 5px;border-radius:8px}.compact .tile .v{font-size:12px;line-height:15px;margin-top:0}
.tiles .tile,.detail{background:var(--netgear-tile-bg,var(--ac-tile-bg,rgba(127,127,127,.09)))}
`;
  const PORT_KEYS = { link: 'link', speed_mbit_s: 'speed', rx_mbit_s: 'rx', tx_mbit_s: 'tx', rx_bytes: 'rx_bytes', tx_bytes: 'tx_bytes', poe_admin: 'poe', poe_power_w: 'power', poe_delivery: 'delivery', poe_fault: 'fault', poe_voltage_v: 'voltage', poe_current_a: 'current', poe_temperature_c: 'temperature', duplex: 'duplex', poe_class: 'poe_class', crc_delta: 'crc_delta' };
  const GLOBAL_KEYS = { 'switch.links_up': 'links', 'switch.uptime_s': 'uptime', 'device.firmware': 'firmware', 'switch.poe_power_w': 'total', 'switch.rx_mbit_s': 'rx', 'switch.tx_mbit_s': 'tx', 'switch.port_leds:control': 'port_leds', 'switch.power_led:control': 'power_led' };
  const TILE_KEYS = [['total', 'mdi:flash'], ['poe', 'mdi:ethernet-cable'], ['links', 'mdi:lan-connect'], ['rx', 'mdi:download-network'], ['tx', 'mdi:upload-network'], ['uptime', 'mdi:clock-outline']];
  const DETAIL_KEYS = ['speed', 'poe', 'delivery', 'power', 'rx', 'tx', 'rx_bytes', 'tx_bytes', 'voltage', 'current', 'temperature', 'fault', 'duplex'];
  const valid = (s) => !!s && !/^(unavailable|unknown|null|)$/i.test(String(s.state).trim());
  const tileBackgroundLabels = { en: 'Hide tile background', ru: 'Убрать фон плиток', pl: 'Ukryj tło kafelków' };
  function readCounter(state) {
    if (!valid(state)) return null;
    const raw = String(state.state).trim();
    if (/^\d+$/.test(raw)) return BigInt(raw);
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)) return null;
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
  }

  function resolveDevice(config, hass, registry) {
    const own = registry.filter((e) => e.platform === PLATFORM && !e.disabled_by && e.device_id);
    const deviceIds = [...new Set(own.map((e) => e.device_id))];
    const deviceId = config.device_id || (deviceIds.length === 1 ? deviceIds[0] : '');
    const entries = deviceId ? own.filter((e) => e.device_id === deviceId) : [];
    const ports = Array.from({ length: 8 }, (_, i) => ({ n: i + 1 }));
    const global = {};
    for (const entry of entries) {
      const uid = String(entry.unique_id || '');
      const match = /:port\.([1-8])\.([^:]+)$/.exec(uid);
      if (match && PORT_KEYS[match[2]]) ports[Number(match[1]) - 1][PORT_KEYS[match[2]]] = entry.entity_id;
      for (const [suffix, key] of Object.entries(GLOBAL_KEYS)) if (uid.endsWith(':' + suffix)) global[key] = entry.entity_id;
    }
    for (const port of ports) {
      const overrides = config.ports?.[port.n];
      if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides)) continue;
      for (const [key, id] of Object.entries(overrides)) if (id === null || typeof id === 'string') port[PORT_KEYS[key] || key] = id || '';
    }
    for (const [key, id] of Object.entries(config.entities || {})) if (id === null || typeof id === 'string') global[GLOBAL_KEYS[key] || key] = id || '';
    if (config.entity_total_power) global.total = config.entity_total_power;
    const device = hass?.devices?.[deviceId];
    const deviceModel = String(device?.model || '').toLowerCase();
    const detected = /gs108t/.test(deviceModel) ? 'gs108tv3' : /ms108eup/.test(deviceModel) ? 'ms108eup' : ports.some((p) => p.poe || p.power || p.delivery || p.rx) || global.total ? 'ms108eup' : entries.length ? 'gs108tv3' : 'ms108eup';
    const model = config.model === 'auto' ? detected : config.model;
    return { deviceId, model, ports, global };
  }

  function showUptime(config, model) {
    return config.show_uptime ?? (model === 'ms108eup');
  }

  class NetgearSwitchCard extends HTMLElement {
    constructor() {
      super();
      this._entries = [];
      this._samples = new Map();
      this._trafficUntil = new Map();
      this._selected = 0;
      this._registryAt = 0;
      this._registryVersion = 0;
    }
    static getConfigElement() {
      const editor = document.createElement(TAG + '-editor');
      editor.defaultModel = this.defaultModel;
      return editor;
    }
    static getStubConfig(hass) {
      const entries = Object.values(hass?.entities || {}).filter((e) => e.platform === PLATFORM && e.device_id);
      const candidates = [...new Set(entries.map((e) => e.device_id))];
      const wanted = this.defaultModel;
      const deviceId = wanted ? candidates.find((id) => {
        const model = String(hass?.devices?.[id]?.model || '').toLowerCase();
        if (model) return wanted === 'gs108tv3' ? /gs108t/.test(model) : /ms108eup/.test(model);
        const ids = entries.filter((e) => e.device_id === id).map((e) => String(e.unique_id || ''));
        return ids.some((uid) => /:port\.[1-8]\.poe_/.test(uid)) ? wanted === 'ms108eup' : ids.some((uid) => /:port\.[1-8]\.link$/.test(uid)) && wanted === 'gs108tv3';
      }) : candidates[0];
      return { type: `custom:${TAG}`, model: wanted || 'auto', ...(deviceId ? { device_id: deviceId } : {}) };
    }
    setConfig(config) {
      if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('Invalid NETGEAR card configuration');
      const model = String(config.model || this.constructor.defaultModel || 'auto').toLowerCase();
      if (model !== 'auto' && !MODELS[model]) throw new Error('model must be auto, ms108eup or gs108tv3');
      for (const key of ['ports', 'entities', 'labels']) if (config[key] && (typeof config[key] !== 'object' || Array.isArray(config[key]))) throw new Error(`${key} must be an object`);
      const previousDevice = this._c?.device_id;
      this._c = { show_status: true, show_total: true, show_poe: true, show_links: true, show_traffic: true, animations: true, ...config, model };
      if (previousDevice !== this._c.device_id) { this._samples.clear(); this._trafficUntil.clear(); this._selected = 0; }
      this._registryVersion++;
      this._pending = false;
      this._registryAt = 0;
      this._resolve();
      this._built = false;
      if (this._hass) { this._render(); this._discover(); }
    }
    set hass(hass) {
      this._hass = hass;
      if (!this._c) return;
      if (this._connection !== hass.connection) {
        this._connection = hass.connection;
        this._registryAt = 0;
      }
      this._sampleTraffic();
      this._render();
      this._discover();
    }
    connectedCallback() {
      if (!this._timer) this._timer = setInterval(() => { if (this._c && this._hass) this._render(); }, 5000);
      if (this._c && this._hass) { this._render(); this._discover(); }
    }
    disconnectedCallback() { clearInterval(this._timer); this._timer = null; }
    getCardSize() { return this._selected ? 5 : 3; }
    getGridOptions() { return { columns: 12, min_columns: 6, rows: 'auto', min_rows: 1 }; }
    _t(key) { return T[language(this._c, this._hass)][key] ?? T.en[key] ?? key; }
    _label(key) { return this._c.labels?.[key] || this._t(key); }
    _state(id) { return id ? this._hass?.states?.[id] : undefined; }
    _number(id) { const state = this._state(id); if (!valid(state)) return NaN; const n = Number(String(state.state).replace(',', '.')); return Number.isFinite(n) ? n : NaN; }
    _on(id) { return valid(this._state(id)) && /^(on|true|1|up|connected)$/i.test(String(this._state(id).state)); }
    _fmt(number, digits = 1) { return Number.isFinite(number) ? number.toLocaleString(language(this._c, this._hass), { maximumFractionDigits: digits }) : '--'; }
    _unit(id, fallback = '') { return this._state(id)?.attributes?.unit_of_measurement || fallback; }
    _more(id) { if (id && this._state(id)) this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: id }, bubbles: true, composed: true })); }
    async _discover() {
      if (!this._hass || !this._c || this._pending || Date.now() - this._registryAt < 60000) return;
      const local = Object.values(this._hass.entities || {});
      if (local.some((e) => e.platform === PLATFORM && e.unique_id)) {
        this._entries = local;
        this._resolve();
      }
      if (typeof this._hass.callWS !== 'function') { this._registryAt = Date.now(); this._render(); return; }
      const version = this._registryVersion;
      this._pending = true;
      try {
        const entries = await this._hass.callWS({ type: 'config/entity_registry/list' });
        if (version !== this._registryVersion) return;
        if (!Array.isArray(entries)) throw new Error('Invalid entity registry response');
        this._entries = entries;
        this._registryError = false;
        this._resolve();
        this._sampleTraffic();
      } catch (_) {
        if (version === this._registryVersion) this._registryError = true;
      } finally {
        if (version === this._registryVersion) { this._pending = false; this._registryAt = Date.now(); this._render(); }
      }
    }
    _resolve() {
      if (!this._c) return;
      const { deviceId, model, ports, global } = resolveDevice(this._c, this._hass, this._entries);
      this._deviceId = deviceId;
      if (model !== this._model) this._built = false;
      this._model = model;
      this._ports = ports;
      this._global = global;
    }
    _link(port) {
      const state = this._state(port.link);
      if (!valid(state)) return { known: false, up: false, text: '--' };
      const up = /^(on|true|1|up|connected)$/i.test(String(state.state).trim());
      const down = /^(off|false|0|down|disconnected)$/i.test(String(state.state).trim());
      if (!up && !down) return { known: false, up: false, text: '--' };
      const speed = this._number(port.speed);
      return { known: true, up, text: !up ? this._t('down') : speed > 0 ? this._value(port.speed, 'speed') : this._t('up') };
    }
    _speedMbit(id) {
      const factor = bitsPerRateUnit.get(this._unit(id, 'Mbit/s'));
      return factor === undefined ? NaN : this._number(id) * factor / 1e6;
    }
    _sampleTraffic() {
      const now = Date.now();
      for (const port of this._ports || []) {
        const linkUp = this._link(port).up;
        let activityUntil = 0;
        for (const key of ['rx_bytes', 'tx_bytes']) {
          const id = port[key], state = this._state(id);
          if (!id) continue;
          const value = readCounter(state);
          if (value === null) { this._samples.delete(id); continue; }
          const unit = this._unit(id, 'B');
          const timestamp = Date.parse(state.last_updated || state.last_changed || '');
          const sample = Number.isFinite(timestamp) ? timestamp : now;
          const lastSample = this._samples.get(id);
          const previous = lastSample?.unit === unit ? lastSample : undefined;
          let until = linkUp ? previous?.activityUntil || 0 : 0;
          if (previous && value > previous.value && sample >= previous.timestamp && now - sample < 45000 && linkUp) until = Math.min(now + 45000, sample + 45000);
          if (previous && value < previous.value) until = 0;
          this._samples.set(id, { value, unit, timestamp: sample, activityUntil: until });
          activityUntil = Math.max(activityUntil, until);
        }
        if (linkUp && activityUntil > now) this._trafficUntil.set(port.n, activityUntil); else this._trafficUntil.delete(port.n);
      }
    }
    _traffic(port) {
      if (!this._link(port).up) return 0;
      let sum = 0, hasRate = false;
      for (const key of ['rx', 'tx']) {
        const state = this._state(port[key]), value = this._number(port[key]);
        if (!valid(state) || !Number.isFinite(value)) continue;
        hasRate = true;
        // HA may retain last_updated when a periodically reported rate is unchanged.
        // Availability and the measured rate are the authority, not its change time.
        sum += Math.max(0, value);
      }
      return hasRate ? sum : (this._trafficUntil.get(port.n) || 0) > Date.now() ? 1 : 0;
    }
    _svg() {
      const ms = this._model === 'ms108eup', w = 500;
      const cell = (port) => {
        const x = ms ? 100 + (port.n - 1) * 47 + (port.n > 4 ? 15 : 0) : 88 + (port.n - 1) * 49;
        return `<g class="port${ms ? ' poe' : ''}" data-port="${port.n}" data-k="port${port.n}" transform="translate(${x} 0)" role="button" tabindex="0" aria-label="${esc(this._t('port'))} ${port.n}" aria-pressed="false">
          <title>${esc(this._t('port'))} ${port.n}</title><rect class="selr" x="-1" y="${ms ? 38 : 28}" width="47" height="${ms ? 64 : 60}" rx="4"/>
          <g class="socket-art"${ms ? ' transform="translate(0 8.747128) scale(1 1.183908)"' : ''}>
          <rect class="socket-frame" x="1" y="34" width="44" height="34" rx="1" fill="#bac0c7"/>
          <path class="sock" d="M4 40h8v-4h14v4h16v25H4z"/>
          ${Array.from({ length: 8 }, (_, i) => `<path class="pin" d="M${10 + i * 3.6} 56v8h1.2v-8z"/>`).join('')}
          <rect class="led ll link-led" x="4" y="36" width="9" height="4" rx=".5"/><rect class="led ${ms ? 'pl' : 'll speed-led'}" x="33" y="36" width="9" height="4" rx=".5"/>
          </g><text class="num" x="23" y="${ms ? 44 : 84}">${port.n}</text><rect x="-2" y="${ms ? 35 : 25}" width="${ms ? 47 : 49}" height="${ms ? 68 : 64}" fill="transparent"/>
        </g>`;
      };
      return `<svg class="${ms ? 'ms' : 'gs'}" viewBox="0 0 ${w} 112" role="group" aria-label="NETGEAR ${MODELS[this._model]}">
        <g transform="${ms ? '' : 'translate(0 -0.92) scale(1 1.183908)'}">
        <rect x="2" y="5" width="496" height="${ms ? 103 : 87}" rx="6" fill="${ms ? '#9a9fa1' : '#a9adae'}" stroke="#5d6469" stroke-width="1.5"/>
        ${ms ? '<path d="M104 20h392v86H88V39q0-19 16-19" fill="#29324b"/>' : '<path d="M91 24h405v66H75V43q0-19 16-19" fill="#29324b"/>'}
        <text x="485" y="16" text-anchor="end" font-family="sans-serif" font-size="9" font-weight="700" fill="#293136">${MODELS[this._model]}</text>
        <text x="14" y="${ms ? 46 : 77}" font-family="sans-serif" font-size="6.5" fill="#293136">Power</text><rect class="led pwr" x="17" y="${ms ? 50 : 64}" width="7" height="3" rx=".5"/>
        ${ms ? '<text x="14" y="64" font-family="sans-serif" font-size="6.5" fill="#293136">PoE Max</text><rect class="led poemax" x="17" y="68" width="7" height="3" rx=".5"/>' : ''}
        <circle cx="${ms ? 44 : 57}" cy="${ms ? 83 : 67}" r="2.3" fill="#343b3e"/><text x="${ms ? 14 : 47}" y="${ms ? 96 : 78}" font-family="sans-serif" font-size="${ms ? 5.5 : 6}" fill="#293136">${ms ? 'Reset / Factory' : 'Reset'}</text>${ms ? '<text x="14" y="103" font-family="sans-serif" font-size="5.5" fill="#293136">Defaults</text>' : ''}
        ${ms ? '<text x="100" y="28" class="panel-text" font-size="5">Link / Activity</text><text x="303" y="28" class="panel-text" font-size="5">PoE</text><rect x="100" y="93" width="186" height="8" rx="1" fill="#17b8e4"/><rect x="303" y="93" width="186" height="8" rx="1" fill="#f0d331"/><text x="193" y="99" font-family="sans-serif" text-anchor="middle" font-size="5.5" font-weight="700" fill="#173a4a">PoE 60 W / port · 1–4</text><text x="396" y="99" font-family="sans-serif" text-anchor="middle" font-size="5.5" font-weight="700" fill="#393716">PoE 30 W / port · 5–8</text>' : '<text class="link-legend" x="110" y="18" font-family="sans-serif" font-size="5.5" fill="#293136">Link / Activity · 10 / 100 / 1000M</text><rect x="87" y="74" width="47" height="15" rx="1" fill="#f0d331"/><text x="91" y="80" font-family="sans-serif" font-size="4.3" fill="#303123">PoE-PD</text><text x="91" y="86" font-family="sans-serif" font-size="4.3" fill="#303123">Port 1</text>'}
        ${this._ports.map(cell).join('')}</g><text class="brand-mark" x="12" y="23" font-family="sans-serif" font-size="13" font-weight="800" letter-spacing="1" fill="#293136">NETGEAR</text></svg>`;
    }
    _build() {
      const root = this.shadowRoot || this.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>${CSS}</style><ha-card><div class="head"><div class="title" id="pstitle"></div><div class="badge" id="psbadge"></div></div>${this._svg()}<div class="status-note" role="status" id="psnote"></div><div class="detail hint" id="psdetail" aria-live="polite"></div><div class="tiles">${TILE_KEYS.map(([key, icon]) => `<div class="tile hide" data-k="${key}"><div class="l"><ha-icon icon="${icon}"></ha-icon><span class="lbl"></span></div><div class="v"></div></div>`).join('')}</div></ha-card>`;
      root.querySelectorAll('.port').forEach((port) => {
        const select = () => { const n = Number(port.dataset.port); this._selected = this._selected === n ? 0 : n; this._render(); };
        port.addEventListener('click', select);
        port.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select(); } });
      });
      root.querySelectorAll('.tile').forEach((tile) => {
        tile.addEventListener('click', () => this._more(tile.dataset.entity));
        tile.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); this._more(tile.dataset.entity); } });
      });
      this._root = root;
      this._card = root.querySelector('ha-card');
      this._built = true;
      this._detailSelected = -1;
    }
    _render() {
      if (!this._c || !this._hass || !this._ports) return;
      if (!this._built) this._build();
      const root = this._root, c = this._c;
      const tracked = [...this._ports.flatMap((port) => Object.values(port).filter((value) => typeof value === 'string')), ...Object.values(this._global)];
      const known = tracked.some((id) => valid(this._state(id)));
      let up = 0, powered = 0, knownLinks = 0, knownPoe = 0;
      for (const port of this._ports) {
        const element = root.querySelector(`.port[data-port="${port.n}"]`), link = this._link(port), traffic = this._traffic(port);
        const power = this._number(port.power), delivery = this._state(port.delivery);
        const active = this._model === 'ms108eup' && (valid(delivery) ? delivery.state === 'delivering' : Number.isFinite(power) && power > 0.05);
        const fault = this._state(port.fault), hasFault = valid(fault) && !/^(none|no|0|ok)$/i.test(fault.state);
        if (link.up) up++;
        if (link.known) knownLinks++;
        if (active) powered++;
        if (valid(delivery) || Number.isFinite(power)) knownPoe++;
        element.classList.toggle('up', link.up);
        element.classList.toggle('traf', link.up && traffic > 0);
        element.classList.toggle('poe', this._model === 'ms108eup' && this._on(port.poe));
        element.classList.toggle('act', active);
        element.classList.toggle('fault', hasFault);
        element.classList.toggle('sel', this._selected === port.n);
        element.classList.toggle('dim', !link.known);
        element.setAttribute('aria-pressed', String(this._selected === port.n));
        element.setAttribute('aria-label', `${this._t('port')} ${port.n}: ${link.text}`);
        element.style.setProperty('--tr', `${Math.max(.15, Math.min(1.4, 1.4 - Math.log10(1 + traffic) * .45)).toFixed(2)}s`);
        const speedLed = element.querySelector('.speed-led');
        if (speedLed) {
          const speed = this._speedMbit(port.speed);
          // GS108Tv3: both LEDs = 1000M, left = 100M, right = 10M.
          element.querySelector('.link-led').style.fill = link.up && (!Number.isFinite(speed) || speed >= 100) ? '#3ddc6a' : '#2b3138';
          speedLed.style.fill = link.up && (speed >= 1000 || speed > 0 && speed < 100) ? '#3ddc6a' : '#2b3138';
        }
      }
      this._card.className = `${known ? 'online' : 'unavailable'}${c.animations === false ? ' noanim' : ''}${c.compact === true ? ' compact' : ''}`;
      this._card.style.background = c.transparent ? 'transparent' : '';
      this._card.style.border = c.transparent ? 'none' : '';
      this._card.style.boxShadow = c.transparent ? 'none' : '';
      this.style.setProperty('--illus-scale', String(Math.max(.3, Math.min(3, (Number(c.illustration_size) || 100) / 100))));
      if (typeof c.tile_background === 'string') this.style.setProperty('--ac-tile-bg', c.tile_background); else this.style.removeProperty('--ac-tile-bg');
      if (c.hide_tile_background) this.style.setProperty('--netgear-tile-bg', 'transparent'); else this.style.removeProperty('--netgear-tile-bg');
      this.setAttribute('tile-order', c.tile_order === 'value' ? 'value' : 'label');
      root.getElementById('pstitle').textContent = c.name || `NETGEAR ${MODELS[this._model]}`;
      const badge = root.getElementById('psbadge');
      const reportedLinks = this._number(this._global.links);
      const linkCount = Number.isInteger(reportedLinks) && reportedLinks >= 0 && reportedLinks <= 8 ? reportedLinks : knownLinks === 8 ? up : '--';
      badge.textContent = known ? `${linkCount}/8 ${this._t('up').toLowerCase()}` : this._t('unavailable');
      badge.style.display = c.show_status === false ? 'none' : '';
      const hasOverrides = this._ports.some((p) => Object.keys(p).length > 1) || Object.keys(this._global).length > 0;
      root.getElementById('psnote').textContent = !this._deviceId && !hasOverrides ? this._t('select_device') : this._registryError && !hasOverrides ? this._t('discovery_error') : this._deviceId && !hasOverrides && !this._pending && this._registryAt ? this._t('no_entities') : '';
      const powerLed = root.querySelector('.pwr');
      powerLed.classList.toggle('on', known && (!this._global.power_led || this._on(this._global.power_led)));
      const maxLed = root.querySelector('.poemax');
      // The integration does not expose the physical PoE Max indicator.
      if (maxLed) maxLed.classList.remove('on', 'warn');
      this._detail(root.getElementById('psdetail'));
      const values = { total: [this._global.total, this._fmt(this._number(this._global.total)), this._unit(this._global.total, 'W'), c.show_total !== false && this._model === 'ms108eup'], poe: ['', knownPoe === 8 ? `${powered}/8` : '--/8', '', c.show_poe !== false && this._model === 'ms108eup'], links: [this._global.links, `${linkCount}/8`, '', c.show_links !== false], rx: [this._global.rx, this._fmt(this._number(this._global.rx)), this._unit(this._global.rx, 'Mbit/s'), c.show_traffic !== false], tx: [this._global.tx, this._fmt(this._number(this._global.tx)), this._unit(this._global.tx, 'Mbit/s'), c.show_traffic !== false], uptime: [this._global.uptime, this._duration(this._global.uptime), '', showUptime(c, this._model)] };
      root.querySelectorAll('.tile').forEach((tile) => {
        const key = tile.dataset.k, [id, value, unit, shown] = values[key];
        tile.classList.toggle('hide', !shown || (['total', 'rx', 'tx', 'uptime'].includes(key) && !id));
        tile.querySelector('.lbl').textContent = this._label(key);
        const small = document.createElement('small'); small.textContent = unit;
        tile.querySelector('.v').replaceChildren(String(value), small);
        if (id && this._state(id)) { tile.dataset.entity = id; tile.tabIndex = 0; tile.setAttribute('role', 'button'); } else { delete tile.dataset.entity; tile.removeAttribute('tabindex'); tile.removeAttribute('role'); }
      });
    }
    _duration(id) {
      const state = this._state(id);
      const duration = this._number(id);
      if (!Number.isFinite(duration) || duration < 0) return '--';
      if (typeof this._hass?.formatEntityState === 'function') return this._hass.formatEntityState(state);
      const unit = this._unit(id, 's');
      if (unit !== 's') return `${this._fmt(duration, 2)} ${unit}`;
      const seconds = duration;
      const d = Math.floor(seconds / 86400), h = Math.floor(seconds % 86400 / 3600), m = Math.floor(seconds % 3600 / 60);
      return `${d ? `${d}d ` : ''}${h}h ${m}m`;
    }
    _value(id, key) {
      const state = this._state(id);
      if (!valid(state)) return '--';
      if (key === 'poe') return this._t(this._on(id) ? 'on' : 'off');
      if (['rx_bytes', 'tx_bytes'].includes(key)) {
        const counter = readCounter(state);
        if (counter === null) return '--';
        if (typeof this._hass?.formatEntityState === 'function') return this._hass.formatEntityState(state);
        const options = typeof counter === 'bigint' ? undefined : { maximumFractionDigits: 2 };
        const display = counter.toLocaleString(language(this._c, this._hass), options);
        return `${display} ${this._unit(id, 'B')}`;
      }
      const unit = this._unit(id), number = this._number(id);
      if (key === 'speed' && Number.isFinite(number)) {
        if (typeof this._hass?.formatEntityState === 'function') return this._hass.formatEntityState(state);
        return `${this._fmt(number, 8)} ${unit || 'Mbit/s'}`;
      }
      if (Number.isFinite(number)) return `${this._fmt(number, key === 'current' ? 3 : 1)}${unit ? ' ' + unit : ''}`;
      return this._t(String(state.state));
    }
    _detail(box) {
      const port = this._ports.find((p) => p.n === this._selected);
      if (!port) { box.className = 'detail hint'; box.textContent = this._t('hint'); this._detailSelected = 0; return; }
      box.className = 'detail';
      if (this._detailSelected !== this._selected) {
        box.innerHTML = `<div class="dh"><span class="port-name"></span><span class="link-value"></span></div><div class="dg">${DETAIL_KEYS.map((key) => `<div class="metric" data-key="${key}"><span class="metric-label"></span><b></b></div>`).join('')}</div>`;
        box.querySelectorAll('.metric').forEach((metric) => {
          metric.addEventListener('click', () => this._more(metric.dataset.entity));
          metric.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); this._more(metric.dataset.entity); } });
        });
        this._detailSelected = this._selected;
      }
      box.querySelector('.port-name').textContent = this._c.port_names?.[port.n] || `${this._t('port')} ${port.n}`;
      box.querySelector('.link-value').textContent = this._link(port).text;
      box.querySelectorAll('.metric').forEach((metric) => {
        const key = metric.dataset.key, id = port[key];
        const isPoe = ['poe', 'delivery', 'power', 'voltage', 'current', 'temperature', 'fault'].includes(key);
        const show = key === 'speed' || (id && (!isPoe || this._model === 'ms108eup'));
        metric.classList.toggle('hide', !show);
        metric.querySelector('.metric-label').textContent = this._label(key === 'poe' ? 'poe_admin' : key);
        metric.querySelector('b').textContent = this._value(id, key);
        if (id && this._state(id)) { metric.dataset.entity = id; metric.tabIndex = 0; metric.setAttribute('role', 'button'); } else { delete metric.dataset.entity; metric.removeAttribute('tabindex'); metric.removeAttribute('role'); }
      });
    }
  }
  class NetgearSwitchCardEditor extends HTMLElement {
    setConfig(config) { this._c = { ...config }; this._draw(); }
    set hass(hass) { this._hass = hass; this._draw(); }
    _draw() {
      if (!this._c) return;
      if (!this._form) {
        this._form = document.createElement('ha-form');
        this._form.addEventListener('value-changed', (event) => {
          const next = { ...event.detail.value };
          // ha-form updates its data before sending value-changed.
          if (this._c.show_uptime == null && next.show_uptime === this._displayedUptime) delete next.show_uptime;
          this._c = next;
          this._draw();
          this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: this._c }, bubbles: true, composed: true }));
        });
        this.appendChild(this._form);
      }
      const t = (key) => T[language(this._c, this._hass)][key] ?? T.en[key] ?? key;
      this._form.hass = this._hass;
      const model = String(this._c.model || this.defaultModel || 'auto').toLowerCase();
      const displayModel = model === 'auto'
        ? resolveDevice({ ...this._c, model }, this._hass, Object.values(this._hass?.entities || {})).model
        : model;
      this._displayedUptime = showUptime(this._c, displayModel);
      this._form.data = { animations: true, show_status: true, show_total: true, show_poe: true, show_links: true, show_traffic: true, ...this._c, model, show_uptime: this._displayedUptime };
      this._form.schema = [
        { name: 'name', selector: { text: {} } },
        ...(this.hideDeviceSelection ? [] : [
          { name: 'device_id', selector: { device: { integration: PLATFORM } } },
          { name: 'model', selector: { select: { mode: 'dropdown', options: [{ value: 'auto', label: t('auto') }, ...Object.entries(MODELS).map(([value, label]) => ({ value, label }))] } } },
        ]),
        { name: 'language', selector: { select: { mode: 'dropdown', options: [{ value: 'en', label: 'English' }, { value: 'ru', label: 'Русский' }, { value: 'pl', label: 'Polski' }] } } },
        { name: 'illustration_size', selector: { number: { min: 30, max: 300, step: 5, mode: 'slider', unit_of_measurement: '%' } } },
        { type: 'grid', schema: ['show_status', 'compact', 'animations', 'show_total', 'show_poe', 'show_links', 'show_traffic', 'show_uptime', 'transparent'].map((name) => ({ name, selector: { boolean: {} } })) },
        { name: 'tile_background', selector: { text: {} } },
        { name: 'hide_tile_background', selector: { boolean: {} } },
        { name: 'tile_order', selector: { select: { options: ['label', 'value'].map((value) => ({ value, label: t(value) })) } } },
        { name: 'labels', selector: { object: {} } },
        { name: 'entities', selector: { object: {} } },
        { name: 'ports', selector: { object: {} } },
      ];
      this._form.computeLabel = (schema) => schema.name === 'hide_tile_background'
        ? tileBackgroundLabels[language(this._c, this._hass)]
        : t(schema.name === 'name' ? 'name_field' : schema.name);
    }
  }
  customElements.define(TAG, NetgearSwitchCard);
  customElements.define(TAG + '-editor', NetgearSwitchCardEditor);
  class NetgearMS108EUPCard extends NetgearSwitchCard {
    static defaultModel = 'ms108eup';
    static getStubConfig(hass) { return { ...super.getStubConfig(hass), type: 'custom:netgear-ms108eup-card', model: 'ms108eup' }; }
  }
  class NetgearGS108Tv3Card extends NetgearSwitchCard {
    static defaultModel = 'gs108tv3';
    static getStubConfig(hass) { return { ...super.getStubConfig(hass), type: 'custom:netgear-gs108tv3-card', model: 'gs108tv3' }; }
  }
  customElements.define('netgear-ms108eup-card', NetgearMS108EUPCard);
  customElements.define('netgear-gs108tv3-card', NetgearGS108Tv3Card);
})();
