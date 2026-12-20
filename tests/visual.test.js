const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
global.window = global;
global.Phaser = { Scene: class { constructor() {} } };
for (const file of ['js/dust2.js', 'js/world.js', 'js/visibility.js', 'js/scene.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(root, file), 'utf8'));
}

test('Dust2 map URL is cache-busted for the sharp asset', () => {
  assert.match(CS.DUST2.image, /\?v=sharp-c$/);
  assert.ok(fs.existsSync(path.join(root, 'assets/de_dust2.png')));
});

test('pixel-art rendering stays sharp when the canvas is scaled', () => {
  const boot = fs.readFileSync(path.join(root, 'js/main.js'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'css/style.css'), 'utf8');
  assert.match(boot, /render:\s*\{[^}]*pixelArt:\s*true/s);
  assert.match(boot, /render:\s*\{[^}]*antialias:\s*false/s);
  assert.match(boot, /render:\s*\{[^}]*roundPixels:\s*true/s);
  assert.match(css, /#game-canvas\s*\{[^}]*image-rendering:\s*pixelated/s);
});

test('lighting stays at night and follows only the darkness setting', () => {
  const scene = new CS.MainScene();
  const vis = { coneHalf: 1, coneRange: 900, nearRadius: 125 };
  scene.visInstances = [vis];
  const previous = { ...CS.Settings };
  try {
    CS.Settings.darkness = 0.8;
    scene.applyLightingParams();
    assert.equal(scene.darkAlpha, 0.8);
    assert.equal(vis.coneRange, 900);
    assert.equal(vis.coneHalf, 1);
    assert.equal(vis.nearRadius, 125);

    CS.Settings.darkness = 0.2;
    scene.applyLightingParams();
    assert.equal(scene.darkAlpha, 0.2);
    assert.equal(vis.coneRange, 900, 'darkness must not change the night vision shape');
  } finally {
    Object.assign(CS.Settings, previous);
  }
});

test('Dust2 uses the CS2D night palette', () => {
  const source = fs.readFileSync(path.join(root, 'js/scene.js'), 'utf8');
  const overlay = source.slice(source.indexOf('  drawOverlay(dt)'));
  assert.ok(!overlay.includes("dust ? '135,100,60'"), 'Dust2 must not use the warm day overlay');
  assert.match(overlay, /const shade = '2, 5, 2';/);
  assert.match(overlay, /const haze = '80, 100, 80';/);
  assert.match(overlay, /const optics = '90, 140, 110';/);
});

test('multiplayer snapshots do not carry a day/night mode', () => {
  const scene = new CS.MainScene();
  scene.player = {
    id: 1, team: 'blue', name: 'YOU', x: 0, y: 0, angle: 0,
    hp: 100, maxHp: 100, alive: true, weaponSlot: 1, ammo: 30, reserve: 120,
  };
  scene.bots = [];
  scene.bullets = [];
  scene.flashes = [];
  scene.mapId = 'de_dust2';
  scene.mapMult = 1;
  scene.scoreBlue = 0;
  scene.scoreRed = 0;
  scene.guestActor = null;
  assert.equal('timeOfDay' in scene.makeSnapshot(), false);
});

test('soft visibility extends wall hits without changing open-space range', () => {
  const vis = new CS.Visibility();
  const previousWalls = CS.Walls;
  const previousGrid = CS.WallGrid;
  CS.Walls = [{ x: 100, y: -100, w: 20, h: 200 }];
  CS.WallGrid = null;
  try {
    const normal = vis.computePoints(0, 0, 0, false, 0, 16, false);
    const soft = vis.computePoints(0, 0, 0, false, 0, 16, false, true);
    const front = points => points.find(pt => pt.x > 0 && Math.abs(pt.y) < 1e-6);
    const rear = points => points.find(pt => pt.x < 0 && Math.abs(pt.y) < 1e-6);
    assert.ok(front(normal) && front(soft));
    assert.ok(rear(normal) && rear(soft));
    assert.ok(front(soft).x > front(normal).x, 'wall-hit rays must extend for the soft pass');
    assert.equal(rear(soft).x, rear(normal).x, 'open-space range must not change');
  } finally {
    CS.Walls = previousWalls;
    CS.WallGrid = previousGrid;
  }
});

test('the start screen and keyboard have no day/night switch', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const boot = fs.readFileSync(path.join(root, 'js/main.js'), 'utf8');
  assert.ok(!html.includes('id="set-time"'));
  assert.ok(!html.includes('Day / night'));
  assert.ok(!boot.includes('KeyT'));
});
