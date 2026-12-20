const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const storageKey = 'cs2d.settings.v1';
const controlIds = [
  'set-blue', 'set-red', 'set-diff', 'set-mode',
  'set-map-choice', 'set-map', 'set-dark',
];

function boot(stored) {
  const elements = Object.fromEntries(controlIds.map(id => [id, { value: '' }]));
  const data = new Map();
  if (stored !== undefined) data.set(storageKey, stored);
  const sandbox = {
    console,
    document: { getElementById(id) { return elements[id] || null; } },
    localStorage: {
      getItem(key) { return data.has(key) ? data.get(key) : null; },
      setItem(key, value) { data.set(key, String(value)); },
    },
    Phaser: { Scene: class {} },
  };
  sandbox.window = sandbox;
  sandbox.window.addEventListener = () => {};
  vm.createContext(sandbox);
  for (const file of ['js/dust2.js', 'js/world.js', 'js/main.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), sandbox, { filename: file });
  }
  return { sandbox, elements, data };
}

test('default settings are a large map at night', () => {
  const { sandbox, elements } = boot();
  assert.equal(sandbox.CS.Settings.mapSize, 'large');
  assert.equal(sandbox.CS.Settings.darkness, 0.8);
  assert.equal(sandbox.CS.WORLD_W, sandbox.CS.DUST2.width * 2);
  assert.equal(elements['set-map'].value, 'large');
  assert.equal(elements['set-dark'].value, '0.8');
});

test('HTML darkness control defaults to 80 percent', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /id="set-dark"[^>]*value="0[.]80"/);
});

test('saved settings survive a fresh browser boot', () => {
  const first = boot();
  Object.assign(first.sandbox.CS.Settings, {
    blueBots: 5,
    redBots: 2,
    difficulty: 'hard',
    mode: 'multiplayer',
    map: 'cs2d',
    mapSize: 'medium',
    darkness: 0.35,
  });
  first.sandbox.CS.SettingsStorage.save();
  const saved = first.data.get(storageKey);
  assert.ok(saved, 'settings must be written to localStorage');

  const second = boot(saved);
  assert.equal(second.sandbox.CS.Settings.blueBots, 5);
  assert.equal(second.sandbox.CS.Settings.redBots, 2);
  assert.equal(second.sandbox.CS.Settings.difficulty, 'hard');
  assert.equal(second.sandbox.CS.Settings.mode, 'multiplayer');
  assert.equal(second.sandbox.CS.Settings.map, 'cs2d');
  assert.equal(second.sandbox.CS.Settings.mapSize, 'medium');
  assert.equal(second.sandbox.CS.Settings.darkness, 0.35);
  assert.equal(second.elements['set-blue'].value, '5');
  assert.equal(second.elements['set-map-choice'].value, 'cs2d');
  assert.equal(second.elements['set-map'].value, 'medium');
  assert.equal(second.elements['set-dark'].value, '0.35');
});

test('invalid cached JSON falls back to defaults without throwing', () => {
  const { sandbox } = boot('{not valid json');
  assert.equal(sandbox.CS.Settings.mapSize, 'large');
  assert.equal(sandbox.CS.Settings.darkness, 0.8);
  assert.equal(sandbox.CS.Settings.map, 'de_dust2');
});
