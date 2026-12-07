const TAG = 'ha-home-card';
const TYPE = 'custom:' + TAG;

const DEVICE_CARDS = [
  { match: /\b(?:m234sdw|6gx01a)\b/i, tag: 'hp-laserjet-mfp-card', rootOnly: true },
  { match: /\bms108eup\b/i, tag: 'netgear-ms108eup-card' },
  { match: /\bgs108t\s*v3\b/i, tag: 'netgear-gs108tv3-card' },
];

const TEXT = {
  en: {
    device: 'Device', select: 'Choose a printer or switch in the card editor.',
    none: 'No supported devices found. Add the device using HP Printers or the NETGEAR integration.',
    missing: 'The selected device is unavailable or unsupported. Choose a device in the card editor.',
  },
  ru: {
    device: 'Устройство', select: 'Выбери принтер или коммутатор в редакторе карточки.',
    none: 'Поддерживаемые устройства не найдены. Добавь устройство через интеграцию HP Printers или NETGEAR.',
    missing: 'Выбранное устройство недоступно или не поддерживается. Выбери устройство в редакторе карточки.',
  },
  pl: {
    device: 'Urządzenie', select: 'Wybierz drukarkę lub przełącznik w edytorze karty.',
    none: 'Brak obsługiwanych urządzeń. Dodaj urządzenie przez integrację HP Printers lub NETGEAR.',
    missing: 'Wybrane urządzenie jest niedostępne lub nieobsługiwane. Wybierz urządzenie w edytorze karty.',
  },
};

function messages(hass) {
  const lang = (hass?.language || hass?.locale?.language || 'en').split(/[-_]/)[0].toLowerCase();
  return Object.hasOwn(TEXT, lang) ? TEXT[lang] : TEXT.en;
}

function renderer(device) {
  if (!device || device.disabled_by) return undefined;
  const model = [device.model, device.model_id].filter(Boolean).join(' ');
  const isChild = Boolean(device.via_device_id || device.parent_device_id);
  return DEVICE_CARDS.find(({ match, rootOnly }) => match.test(model) && !(rootOnly && isChild))?.tag;
}

function deviceOptions(hass) {
  const options = Object.entries(hass?.devices || {}).flatMap(([id, device]) => {
    if (!renderer(device)) return [];
    return [{ value: id, label: device.name_by_user || device.name || device.model || device.model_id }];
  });
  return options.sort((a, b) => a.label.localeCompare(b.label));
}

function childConfig(config, tag) {
  const { model, ...options } = config;
  return { ...options, type: 'custom:' + tag };
}

class HomeCard extends HTMLElement {
  static getConfigElement() { return document.createElement(TAG + '-editor'); }
  static getStubConfig() { return { type: TYPE }; }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  setConfig(config) {
    if (!config || typeof config !== 'object') throw new Error('Invalid ha-home-card configuration');
    this._config = config;
    this._sync();
  }

  set hass(hass) {
    this._hass = hass;
    this._sync();
  }

  getCardSize() { return this._child?.getCardSize?.() ?? 1; }
  getGridOptions() { return this._child?.getGridOptions?.() ?? { columns: 12, rows: 'auto' }; }

  _sync() {
    if (!this._config || !this._hass) return;
    const id = this._config.device_id;
    const tag = renderer(this._hass.devices?.[id]);
    if (!tag) {
      if (!this._message) {
        this._message = document.createElement('ha-card');
        this._message.style.padding = '16px';
        this.shadowRoot.replaceChildren(this._message);
      }
      this._message.textContent = messages(this._hass)[id ? 'missing' : 'select'];
      this._child = undefined;
      this._childConfig = undefined;
      return;
    }

    if (this._child?.localName !== tag || this._childDevice !== id) {
      this._child = document.createElement(tag);
      this._childDevice = id;
      this._childConfig = undefined;
      this._message = undefined;
      this.shadowRoot.replaceChildren(this._child);
    }
    if (this._childConfig !== this._config) {
      this._child.setConfig(childConfig(this._config, tag));
      this._childConfig = this._config;
    }
    this._child.hass = this._hass;
  }
}

class HomeCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = config;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  _apply(config) {
    this._config = { ...config, type: TYPE };
    this._render();
    this.dispatchEvent(new CustomEvent('config-changed', {
      detail: { config: this._config }, bubbles: true, composed: true,
    }));
  }

  _renderSettings(tag) {
    if (tag !== this._settingsTag) {
      this._settings?.remove();
      this._settings = undefined;
      this._settingsTag = tag;
      this._settingsConfig = undefined;
      if (tag) {
        const editor = customElements.get(tag).getConfigElement();
        editor.hideDeviceSelection = true;
        editor.addEventListener('config-changed', (event) => {
          event.stopPropagation();
          const { model, ...options } = event.detail.config;
          this._apply({ ...options, device_id: this._config.device_id });
        });
        this._settings = editor;
        this.append(editor);
      }
    }
    if (!this._settings) return;
    if (this._settingsConfig !== this._config) {
      this._settings.setConfig(childConfig(this._config, tag));
      this._settingsConfig = this._config;
    }
    this._settings.hass = this._hass;
  }

  _render() {
    if (!this._config || !this._hass) return;
    if (!this._form) {
      this._form = document.createElement('ha-form');
      this._empty = document.createElement('p');
      this.append(this._form, this._empty);
      this._form.addEventListener('value-changed', (event) => {
        const id = event.detail.value?.device_id;
        if (typeof id !== 'string' || id === this._config.device_id ||
            !renderer(this._hass.devices?.[id])) return;
        this._apply({ ...this._config, device_id: id });
      });
    }
    const options = deviceOptions(this._hass);
    const text = messages(this._hass);
    this._form.hass = this._hass;
    this._form.schema = [{ name: 'device_id', required: true, selector: { select: { options, mode: 'dropdown' } } }];
    this._form.computeLabel = () => text.device;
    this._form.data = { device_id: this._config.device_id };
    this._form.hidden = options.length === 0;
    this._empty.hidden = options.length > 0;
    this._empty.textContent = text.none;
    this._renderSettings(renderer(this._hass.devices?.[this._config.device_id]));
  }
}

if (!customElements.get(TAG)) {
  customElements.define(TAG, HomeCard);
  customElements.define(TAG + '-editor', HomeCardEditor);
}

// Lovelace retains this array by reference. Update it in place.
const customCards = window.customCards ??= [];
const legacyTypes = new Set([...DEVICE_CARDS.map(({ tag }) => tag), 'netgear-switch-card']);
for (let i = customCards.length - 1; i >= 0; i--) {
  if (legacyTypes.has(customCards[i]?.type)) customCards.splice(i, 1);
}
if (!customCards.some((entry) => entry?.type === TAG)) {
  customCards.push({
    type: TAG, name: TAG, preview: false,
    description: 'Choose an HP LaserJet printer or a NETGEAR switch.',
    documentationURL: 'https://github.com/4hot/ha-home-card',
  });
}
