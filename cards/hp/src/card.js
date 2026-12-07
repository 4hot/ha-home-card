const HP_CARD = 'hp-laserjet-mfp-card';
const HP_WORDS = {
  en: {
    name: 'HP LaserJet MFP M234sdw', device: 'HP printer', title: 'Card name', language: 'Language',
    auto: 'Home Assistant language', entities: 'Entity overrides',
    toner_entity: 'Toner level entity', tonerEntityHelp: 'Leave blank to find the toner sensor automatically.',
    show_status: 'Status indicator', compact: 'Compact view',
    show_toner: 'Toner level', show_pages_remaining: 'Estimated pages remaining',
    show_stats: 'Usage tiles', show_printed_pages: 'Printing tile', show_copied_pages: 'Copying tile',
    show_scanned_pages: 'Scanning tiles', show_duplex: 'Duplex tile', show_jams: 'Paper jams tile',
    transparent: 'Transparent background', hide_tile_background: 'Hide tile backgrounds',
    select: 'Select the HP printer in the card editor.', loading: 'Looking up printer entities…',
    noEntities: 'No enabled HP Printers entities found.', registryError: 'Could not load the entity registry.',
    openDetails: 'Show printer details', closeDetails: 'Hide printer details', details: 'Printer details',
    noDetails: 'No counters to display.',
    black: 'Black',
    total_pages: 'Pages printed', copy_pages: 'Pages copied', scan_pages: 'Pages scanned',
    adf_pages: 'Feeder scans', flatbed_pages: 'Flatbed scans', duplex_sheets: 'Duplex sheets', jam_events: 'Paper jams',
    unavailable: 'Unavailable',
  },
  ru: {
    name: 'HP LaserJet MFP M234sdw', device: 'Принтер HP', title: 'Название карточки', language: 'Язык',
    auto: 'Язык Home Assistant', entities: 'Назначение сущностей вручную',
    toner_entity: 'Сущность уровня тонера', tonerEntityHelp: 'Оставьте поле пустым для автоматического поиска датчика.',
    show_status: 'Индикатор состояния', compact: 'Компактный вид',
    show_toner: 'Уровень тонера', show_pages_remaining: 'Примерный остаток страниц',
    show_stats: 'Плитки счётчиков', show_printed_pages: 'Плитка печати', show_copied_pages: 'Плитка копирования',
    show_scanned_pages: 'Плитки сканирования', show_duplex: 'Плитка двусторонней печати', show_jams: 'Плитка замятий',
    transparent: 'Прозрачный фон', hide_tile_background: 'Убрать фон плиток',
    select: 'Выбери принтер HP в редакторе карточки.', loading: 'Поиск сущностей принтера…',
    noEntities: 'Нет доступных сущностей интеграции HP Printers.', registryError: 'Не удалось загрузить реестр сущностей.',
    openDetails: 'Показать параметры принтера', closeDetails: 'Скрыть параметры принтера', details: 'Параметры принтера',
    noDetails: 'Нет счётчиков для отображения.',
    black: 'Чёрный',
    total_pages: 'Напечатано', copy_pages: 'Скопировано', scan_pages: 'Отсканировано',
    adf_pages: 'Через АПД', flatbed_pages: 'Со стекла', duplex_sheets: 'Листов с двух сторон', jam_events: 'Замятия',
    unavailable: 'Недоступен',
  },
  pl: {
    name: 'HP LaserJet MFP M234sdw', device: 'Drukarka HP', title: 'Nazwa karty', language: 'Język',
    auto: 'Język Home Assistant', entities: 'Ręczne przypisanie encji',
    toner_entity: 'Encja poziomu tonera', tonerEntityHelp: 'Pozostaw puste pole, aby automatycznie znaleźć czujnik tonera.',
    show_status: 'Wskaźnik stanu', compact: 'Widok kompaktowy',
    show_toner: 'Poziom tonera', show_pages_remaining: 'Szacowana liczba pozostałych stron',
    show_stats: 'Kafelki liczników', show_printed_pages: 'Kafelek drukowania', show_copied_pages: 'Kafelek kopiowania',
    show_scanned_pages: 'Kafelki skanowania', show_duplex: 'Kafelek druku dwustronnego', show_jams: 'Kafelek zacięć papieru',
    transparent: 'Przezroczyste tło', hide_tile_background: 'Ukryj tło kafelków',
    select: 'Wybierz drukarkę HP w edytorze karty.', loading: 'Wyszukiwanie encji drukarki…',
    noEntities: 'Brak aktywnych encji integracji HP Printers.', registryError: 'Nie udało się odczytać rejestru encji.',
    openDetails: 'Pokaż parametry drukarki', closeDetails: 'Ukryj parametry drukarki', details: 'Parametry drukarki',
    noDetails: 'Brak liczników do wyświetlenia.',
    black: 'Czarny',
    total_pages: 'Wydrukowane', copy_pages: 'Skopiowane', scan_pages: 'Zeskanowane',
    adf_pages: 'Z podajnika', flatbed_pages: 'Z szyby', duplex_sheets: 'Arkusze dwustronne', jam_events: 'Zacięcia papieru',
    unavailable: 'Niedostępna',
  },
};

const HP_STATES = {
  ready: ['ready', 'Ready', 'Готов', 'Gotowa'],
  idle: ['ready', 'Ready', 'Готов', 'Gotowa'],
  processing: ['busy', 'Processing', 'Обработка', 'Przetwarzanie'],
  printing: ['busy', 'Printing', 'Печать', 'Drukowanie'],
  scanning: ['busy', 'Scanning', 'Сканирование', 'Skanowanie'],
  copying: ['busy', 'Copying', 'Копирование', 'Kopiowanie'],
  inpowersave: ['sleep', 'Sleep mode', 'Режим сна', 'Uśpienie'],
  off: ['offline', 'Off', 'Выключен', 'Wyłączona'],
  initializing: ['busy', 'Starting', 'Запуск', 'Uruchamianie'],
  cancelling: ['busy', 'Cancelling', 'Отмена', 'Anulowanie'],
  shuttingdown: ['sleep', 'Shutting down', 'Выключение', 'Wyłączanie'],
  closedoorcover: ['warning', 'Close cover', 'Закрой крышку', 'Zamknij pokrywę'],
  nomediainstalled: ['paper', 'Load paper', 'Нет бумаги', 'Brak papieru'],
  outofpaper: ['paper', 'Out of paper', 'Нет бумаги', 'Brak papieru'],
  papermisfeed: ['paper', 'Paper jam', 'Замятие', 'Zacięcie'],
  trayempty: ['paper', 'Tray empty', 'Лоток пуст', 'Pusty podajnik'],
  unknown: ['offline', 'Unknown', 'Неизвестно', 'Nieznany stan'],
};

const HP_OPTIONS = {
  show_status: true,
  compact: false,
  show_toner: true,
  show_pages_remaining: true,
  show_stats: true,
  show_printed_pages: true,
  show_copied_pages: true,
  show_scanned_pages: true,
  show_duplex: true,
  show_jams: false,
  transparent: false,
  hide_tile_background: false,
};

const HP_COUNTERS = {
  total_pages: 'show_printed_pages',
  copy_pages: 'show_copied_pages',
  scan_pages: 'show_scanned_pages',
  adf_pages: 'show_scanned_pages',
  flatbed_pages: 'show_scanned_pages',
  duplex_sheets: 'show_duplex',
  jam_events: 'show_jams',
};

function hpLocale(hass, config) {
  const choice = config?.language || hass?.locale?.language || hass?.language;
  const base = choice?.split(/[-_]/)[0]?.toLowerCase();
  return Object.hasOwn(HP_WORDS, base) ? base : 'en';
}

function hpNonnegative(state, max = Infinity) {
  const raw = state?.state;
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 && value <= max ? value : null;
}

function hpStatus(state, lang) {
  if (!state || state.state === 'unavailable') {
    return { tone: 'offline', label: HP_WORDS[lang].unavailable };
  }
  const statusKey = (value) => String(value ?? '').toLowerCase().replace(/[^a-z]/g, '');
  const key = statusKey(state.state);
  const raw = statusKey(state.attributes?.raw_status);
  const status = key !== 'unknown' && Object.hasOwn(HP_STATES, key) ? HP_STATES[key]
    : Object.hasOwn(HP_STATES, raw) ? HP_STATES[raw] : HP_STATES.unknown;
  return { tone: status[0], label: status[{ en: 1, ru: 2, pl: 3 }[lang]] };
}

const HP_STYLE = `
  :host{display:block;color:var(--primary-text-color,#20262c)}
  *{box-sizing:border-box}
  [hidden]{display:none!important}
  ha-card{display:block;padding:10px 12px 12px;overflow:hidden}
  ha-card[data-compact]{padding:6px}
  ha-card[data-transparent]{background:transparent;border:0;box-shadow:none}
  ha-card[data-hide-tile-background] :is(.hp-toner,.hp-details){background:transparent}
  header{display:flex;align-items:center;justify-content:space-between;gap:8px}
  .hp-title{font-size:14px;font-weight:500;line-height:inherit;margin:0;min-width:0;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .hp-device-status{display:inline-flex;align-items:center;gap:5px;max-width:45%;border:0;border-radius:12px;padding:2px 8px;
    background:var(--secondary-background-color,#eef1f3);color:var(--secondary-text-color,#56616e);font:inherit;
    font-size:11px;font-weight:600;white-space:nowrap;overflow:hidden;cursor:pointer}
  .hp-device-status::before{content:'';flex:none;width:5px;height:5px;border-radius:50%;background:currentColor}
  .hp-device-status span{overflow:hidden;text-overflow:ellipsis}
  ha-card[data-compact] .hp-title{font-size:12px;line-height:16px}
  ha-card[data-compact] .hp-device-status{font-size:10px;padding:0 6px}
  .hp-device-status[data-tone=ready],.hp-device-status[data-tone=busy]{color:var(--info-color,#147fea)}
  .hp-device-status[data-tone=paper],.hp-device-status[data-tone=warning]{color:var(--warning-color,#b65b03)}
  .hp-visual{--hp-art-width:270px;display:grid;align-items:center;container-type:inline-size;
    grid-template-columns:minmax(44px,1fr) minmax(0,var(--hp-art-width)) minmax(44px,1fr);margin-top:6px}
  ha-card[data-compact] .hp-visual{--hp-art-width:180px;margin-top:3px}
  .hp-art{grid-area:1 / 2;align-self:start;display:block;width:100%;padding:0;border:0;border-radius:12px;overflow:hidden;
    background:transparent;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
  .hp-printer-art{display:block;width:100%;height:auto;aspect-ratio:1;object-fit:contain;margin-block:-4%}
  .hp-details{margin-top:8px;background:var(--secondary-background-color,#eef1f3);border-radius:12px;
    padding:8px 10px;font-size:12px;line-height:1.4}
  .hp-details-title{margin:0 0 6px;font-size:13px;font-weight:650}
  .hp-details-empty{margin:0;color:var(--secondary-text-color,#56616e)}
  .hp-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,108px),1fr));gap:4px 10px}
  .hp-note{margin:6px 0 0;color:var(--secondary-text-color,#56616e);font-size:12px;line-height:1.4;overflow-wrap:anywhere}
  .hp-toner{grid-area:1 / 1;justify-self:center;display:grid;justify-items:center;gap:4px;width:100%;max-width:54px;padding:6px 2px;
    border:0;border-radius:10px;background:var(--secondary-background-color,#eef1f3);
    color:var(--secondary-text-color,#56616e);font:inherit;cursor:pointer}
  button:disabled{cursor:default}
  .hp-toner-label{font-size:10px;line-height:1.35}
  .hp-toner-value{font-size:12px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap;
    color:color-mix(in srgb,var(--hp-toner-color,currentColor) 70%,var(--primary-text-color,#20262c))}
  .hp-meter{display:flex;align-items:flex-end;width:8px;height:clamp(54px,32cqw,112px);
    border:1px solid color-mix(in srgb,currentColor 38%,transparent);
    border-radius:999px;overflow:hidden;background:color-mix(in srgb,currentColor 8%,transparent)}
  ha-card[data-compact] .hp-meter{height:clamp(50px,28cqw,90px)}
  .hp-meter span{width:100%;height:0;background:var(--hp-toner-color);border-radius:999px}
  .hp-stat{min-width:0;text-align:start;border:0;border-radius:4px;font:inherit;color:inherit;background:transparent;
    padding:3px 0;cursor:pointer}
  .hp-stat-label{display:block;font-size:11px;line-height:1.25;color:var(--secondary-text-color,#56616e);overflow-wrap:anywhere}
  .hp-stat-value{display:block;font-size:14px;font-weight:650;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
  button:focus-visible{outline:2px solid var(--primary-color,#147fea);outline-offset:-2px}
`;

class HpLaserJetMfpCard extends HTMLElement {
  constructor() {
    super();
    this._data = new HpPrinterData();
    this._detailsOpen = false;
    this._updateView = () => this._render();
  }

  static getConfigElement() { return document.createElement(HP_CARD + '-editor'); }
  static getStubConfig(hass) {
    const device = findHpPrinterDevice(hass);
    return device ? { type: 'custom:' + HP_CARD, device_id: device } : { type: 'custom:' + HP_CARD };
  }

  setConfig(config) {
    if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('Invalid HP printer card configuration');
    if (config.device_id !== this._config?.device_id) this._detailsOpen = false;
    this._config = { ...HP_OPTIONS, ...config };
    if (!this.shadowRoot) this._build();
    const surface = this.shadowRoot.querySelector('ha-card');
    surface.toggleAttribute('data-transparent', this._config.transparent === true);
    surface.toggleAttribute('data-hide-tile-background', this._config.hide_tile_background === true);
    surface.toggleAttribute('data-compact', this._config.compact === true);
    this._update();
  }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  getCardSize() { return this._detailsOpen ? 5 : 4; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: 'auto', min_rows: 1 }; }

  _update() {
    if (!this._config || !this._hass) return;
    this._data.update(this._hass, this._config, this._updateView);
    this._render();
  }

  _build() {
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${HP_STYLE}</style>
      <ha-card>
        <header><h2 class="hp-title"></h2><button class="hp-device-status" type="button" disabled><span></span></button></header>
        <div class="hp-visual">
          <button class="hp-toner" type="button" disabled>
            <span class="hp-toner-label"></span>
            <span class="hp-meter" aria-hidden="true"><span hidden></span></span>
            <span class="hp-toner-value"></span>
          </button>
          <button class="hp-art" type="button" aria-expanded="false" aria-controls="hp-printer-details">
            <img class="hp-printer-art" src="${HP_PRINTER_IMAGE}" alt="" decoding="async">
          </button>
        </div>
        <section class="hp-details" id="hp-printer-details" aria-labelledby="hp-details-title" hidden>
          <h3 class="hp-details-title" id="hp-details-title"></h3>
          <div class="hp-stats">
            ${Object.keys(HP_COUNTERS).map((key) => `<button class="hp-stat" data-stat="${key}" type="button" hidden>
              <span class="hp-stat-label"></span><span class="hp-stat-value"></span></button>`).join('')}
            <button class="hp-stat hp-toner-remaining" type="button" hidden disabled>
              <span class="hp-stat-label"></span><span class="hp-stat-value"></span>
            </button>
          </div>
          <p class="hp-details-empty" hidden></p>
        </section>
        <p class="hp-note" role="status" hidden></p>
      </ha-card>`;
    root.querySelector('.hp-art').addEventListener('click', () => {
      this._detailsOpen = !this._detailsOpen;
      this._render();
    });
    root.addEventListener('click', (event) => {
      const id = event.target.closest('button[data-entity]')?.dataset.entity;
      if (id) this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: id }, bubbles: true, composed: true }));
    });
  }

  _render() {
    if (!this._config || !this._hass) return;
    const root = this.shadowRoot;
    const get = (selector) => root.querySelector(selector);
    const lang = hpLocale(this._hass, this._config);
    const words = HP_WORDS[lang];
    const number = new Intl.NumberFormat(lang, { maximumFractionDigits: 0 });
    const percent = new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 1 });
    const setEntity = (button, key) => {
      const id = this._data.get(key) && this._data.id(key);
      button.disabled = !id;
      if (id) button.dataset.entity = id;
      else delete button.dataset.entity;
    };

    const status = hpStatus(this._data.get('status'), lang);
    const toner = hpNonnegative(this._data.get('toner'), 100);
    const remaining = hpNonnegative(this._data.get('pages_remaining'));
    get('.hp-title').textContent = this._config.name?.trim() || words.name;
    const badge = get('.hp-device-status');
    badge.firstElementChild.textContent = status.label;
    badge.dataset.tone = status.tone;
    badge.hidden = this._config.show_status === false;
    setEntity(badge, 'status');

    const note = get('.hp-note');
    const hasOverrides = Object.values(this._config.entities || {}).some(Boolean);
    const hasEntities = ['status', 'toner', 'pages_remaining', ...Object.keys(HP_COUNTERS)].some((key) => this._data.id(key));
    const message = this._data.get('status')?.attributes?.message;
    let noteText = '';
    if (this._data.loading && !hasEntities) noteText = words.loading;
    else if (!this._data.deviceId && !hasOverrides) noteText = words.select;
    else if (!hasEntities) noteText = this._data.registryError ? words.registryError : words.noEntities;
    else if ((status.tone === 'paper' || status.tone === 'warning') && (badge.hidden || (message && message !== status.label))) {
      noteText = message || status.label;
    }
    note.textContent = noteText;
    note.hidden = !noteText;

    const showToner = this._config.show_toner !== false;
    const showRemaining = this._config.show_pages_remaining !== false && remaining !== null;
    const tonerButton = get('.hp-toner');
    tonerButton.hidden = !showToner;
    const manualToner = this._config.entities?.toner;
    setEntity(tonerButton, !manualToner && toner === null && showRemaining ? 'pages_remaining' : 'toner');
    get('.hp-toner-label').textContent = words.black;
    get('.hp-toner-value').textContent = toner === null ? '—' : percent.format(toner / 100);
    const fill = get('.hp-meter span');
    fill.hidden = toner === null;
    fill.style.height = `${toner ?? 0}%`;
    if (toner === null) tonerButton.style.removeProperty('--hp-toner-color');
    else {
      const hue = Math.max(0, toner - 10) * 120 / 90;
      tonerButton.style.setProperty('--hp-toner-color', `hsl(${hue} 72% 45%)`);
    }

    const remainingButton = get('.hp-toner-remaining');
    remainingButton.querySelector('.hp-stat-label').textContent = words.show_pages_remaining;
    remainingButton.querySelector('.hp-stat-value').textContent = showRemaining ? number.format(remaining) : '';
    remainingButton.hidden = !showRemaining;
    setEntity(remainingButton, 'pages_remaining');

    const trigger = get('.hp-art');
    trigger.setAttribute('aria-expanded', String(this._detailsOpen));
    trigger.setAttribute('aria-label', this._detailsOpen ? words.closeDetails : words.openDetails);
    get('.hp-details').hidden = !this._detailsOpen;
    get('.hp-details-title').textContent = words.details;

    let visibleMetrics = showRemaining ? 1 : 0;
    const scanJobs = hpNonnegative(this._data.get('scan_pages'));
    for (const tile of root.querySelectorAll('.hp-stat[data-stat]')) {
      const key = tile.dataset.stat;
      const value = hpNonnegative(this._data.get(key));
      const redundantScan = scanJobs !== null && (key === 'adf_pages' || key === 'flatbed_pages');
      tile.hidden = this._config.show_stats === false || this._config[HP_COUNTERS[key]] !== true ||
        value === null || redundantScan;
      if (tile.hidden) continue;
      visibleMetrics++;
      setEntity(tile, key);
      tile.querySelector('.hp-stat-label').textContent = words[key];
      tile.querySelector('.hp-stat-value').textContent = number.format(value);
    }
    get('.hp-stats').hidden = visibleMetrics === 0;
    const empty = get('.hp-details-empty');
    empty.textContent = words.noDetails;
    empty.hidden = visibleMetrics > 0 || this._data.loading;
  }
}

class HpLaserJetMfpEditor extends HTMLElement {
  set hideDeviceSelection(value) { this._hideDeviceSelection = value === true; this._render(); }
  setConfig(config) { this._config = config; this._render(); }
  set hass(hass) { this._hass = hass; this._render(); }

  _render() {
    if (!this._config || !this._hass) return;
    if (!this._form) {
      this._form = document.createElement('ha-form');
      this._form.addEventListener('value-changed', (event) => {
        const values = event.detail.value;
        const { toner_entity: pickedToner, entities: overrides, ...options } = values;
        const { toner: previousToner, ...previousOverrides } = this._config.entities ?? {};
        const entities = Object.hasOwn(values, 'entities') ? { ...overrides } : previousOverrides;
        // The entity picker edits the same binding as the existing YAML override.
        let toner = previousToner;
        if (Object.hasOwn(values, 'toner_entity')) {
          if (typeof pickedToner === 'string' && pickedToner) toner = pickedToner;
          else if (previousToner !== null) toner = undefined;
        }
        if (toner !== undefined) entities.toner = toner;
        this._config = { ...this._config, ...options };
        if (Object.keys(entities).length) this._config.entities = entities;
        else delete this._config.entities;
        this._render();
        this.dispatchEvent(new CustomEvent('config-changed', {
          detail: { config: this._config }, bubbles: true, composed: true,
        }));
      });
      this.append(this._form);
    }
    const words = HP_WORDS[hpLocale(this._hass, this._config)];
    const { toner, ...otherEntities } = this._config.entities ?? {};
    this._form.hass = this._hass;
    this._form.data = { ...HP_OPTIONS, ...this._config,
      toner_entity: typeof toner === 'string' ? toner : undefined,
      entities: Object.keys(otherEntities).length ? otherEntities : undefined,
    };
    this._form.schema = [
      ...(this._hideDeviceSelection ? [] : [{ name: 'device_id', selector: { device: { integration: 'hp_printers' } } }]),
      { name: 'name', selector: { text: {} } },
      { name: 'language', selector: { select: { mode: 'dropdown', options: [
        { value: '', label: words.auto }, { value: 'ru', label: 'Русский' },
        { value: 'pl', label: 'Polski' }, { value: 'en', label: 'English' },
      ] } } },
      { name: 'toner_entity', selector: { entity: { filter: { domain: ['sensor', 'number', 'input_number'] } } } },
      { type: 'grid', schema: Object.keys(HP_OPTIONS).map((name) => ({ name, selector: { boolean: {} } })) },
      { name: 'entities', selector: { object: {} } },
    ];
    const labels = { ...words, device_id: words.device, name: words.title };
    this._form.computeLabel = ({ name }) => labels[name];
    this._form.computeHelper = ({ name }) => name === 'toner_entity' ? words.tonerEntityHelp : '';
  }
}

if (!customElements.get(HP_CARD)) {
  customElements.define(HP_CARD, HpLaserJetMfpCard);
  customElements.define(HP_CARD + '-editor', HpLaserJetMfpEditor);
}
