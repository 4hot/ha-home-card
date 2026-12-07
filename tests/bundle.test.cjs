const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

test('one Home Card resource publishes one picker entry and preserves the existing element types', () => {
  const resource = fs.readFileSync(path.join(__dirname, '..', 'ha-home-card.js'), 'utf8');
  const types = new Map();
  const legacy = [
    'hp-laserjet-mfp-card', 'netgear-switch-card', 'netgear-ms108eup-card', 'netgear-gs108tv3-card',
  ];
  const unrelated = { type: 'other-card', name: 'Other card' };
  const existingPicker = [unrelated, ...legacy.map(type => ({ type, name: type }))];
  const window = { customCards: existingPicker };
  const context = vm.createContext({
    HTMLElement: class {},
    window,
    customElements: {
      get: (name) => types.get(name),
      define(name, constructor) {
        assert(!types.has(name), `Duplicate custom element: ${name}`);
        types.set(name, constructor);
      },
    },
  });
  vm.runInContext(resource, context);
  vm.runInContext(resource, context); // HA can reload resources without a browser refresh.
  assert.equal(window.customCards, existingPicker, 'The picker may already hold a reference to its array');
  assert.deepEqual(Array.from(window.customCards, ({ type, name }) => [type, name]), [
    ['other-card', 'Other card'],
    ['ha-home-card', 'ha-home-card'],
  ]);
  assert(window.customCards.includes(unrelated), 'Another resource keeps its original picker entry');
  for (const type of ['ha-home-card', ...legacy]) {
    assert.equal(typeof types.get(type), 'function', type);
  }
});
