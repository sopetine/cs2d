const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
global.window = global;
global.Phaser = { Scene: class { constructor() {} } };
for (const file of ['js/dust2.js', 'js/world.js', 'js/entities.js', 'js/scene.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(root, file), 'utf8'));
}

function killScene() {
  const scene = new CS.MainScene();
  const images = [];
  const decals = [];
  scene.particles = [];
  scene.decals = [];
  scene.bloodDecals = [];
  scene.player = { x: 0, y: 0, team: 'blue', name: 'YOU', kills: 0 };
  scene.scoreBlue = 0;
  scene.scoreRed = 0;
  scene.add = {
    image() {
      const image = {
        setDepth() { return this; }, setAlpha() { return this; },
        setTint() { return this; }, setRotation() { return this; }, destroy() {},
      };
      images.push(image);
      return image;
    },
  };
  scene.addDecal = (...args) => { decals.push(args); };
  scene.stampStain = () => {};
  scene.addFeed = () => {};
  scene.updateHUD = () => {};
  scene.endGame = () => {};
  scene.addTrauma = () => {};
  CS.SFX = { death() {} };
  CS.rayWall = () => ({ wall: null });
  const bot = {
    x: 100, y: 100, team: 'red', name: 'BOT', alive: true, hp: 1,
    deaths: 0, respawnT: 0,
    sprite: {
      visible: true, body: { enable: true }, setVelocity() {},
      setVisible(value) { this.visible = value; }, setAlpha() {},
    },
    shadow: { visible: true, setVisible(value) { this.visible = value; } },
    nameText: null, aura: null,
  };
  return { scene, bot, images, decals };
}

test('killEntity hides the dead actor immediately and leaves only blood', () => {
  const { scene, bot, images, decals } = killScene();
  scene.killEntity(bot, null, 0);
  assert.equal(bot.alive, false);
  assert.equal(bot.sprite.visible, false, 'a dead actor must not look alive');
  assert.equal(bot.shadow.visible, false);
  assert.equal(images.length, 0, 'a corpse image must not remain on the floor');
  assert.equal(decals.length, 1, 'blood decal should be preserved');
  assert.equal(scene.scoreBlue, 1);
});

test('turnActor limits rotation and keeps aimAngle synchronized', () => {
  const rotations = [];
  const actor = {
    angle: 0, aimAngle: 0,
    sprite: { setRotation(angle) { rotations.push(angle); } },
  };
  CS.turnActor(actor, Math.PI / 2, 0.01);
  assert.ok(Math.abs(actor.angle - 0.16) < 1e-9);
  assert.equal(actor.aimAngle, actor.angle);
  assert.deepEqual(rotations, [actor.angle]);
});

test('turnActor completes a half turn gradually', () => {
  const actor = { angle: 0, aimAngle: 0, sprite: { setRotation() {} } };
  CS.turnActor(actor, Math.PI, 0.01);
  assert.ok(actor.angle < Math.PI, 'half turn must not be instant');
  for (let i = 0; i < 19; i++) CS.turnActor(actor, Math.PI, 0.01);
  assert.ok(Math.abs(CS.angleDiff(Math.PI, actor.angle)) < 1e-9);
  assert.equal(actor.aimAngle, actor.angle);
});

test('reload indicator is a compact world-space bar beside the player', () => {
  const scene = new CS.MainScene();
  scene.player = { alive: true, x: 100, y: 200, weaponSlot: 1, reloading: true, reloadT: 0.85, ammo: 10 };
  const arcs = [];
  const rects = [];
  const ctx = {
    save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
    arc(...args) { arcs.push(args); },
    fillRect(...args) { rects.push(args); },
  };
  scene.drawReloadIndicator(ctx);
  assert.equal(arcs.length, 0, 'the reload indicator must not surround the sprite');
  assert.ok(rects.length >= 2, 'reload background and progress should be drawn');
  const [x, y, width] = rects[1];
  assert.ok(x >= 100 && x <= 140 && y < 200 && width <= 40, 'indicator must stay beside the sprite');
});

test('soft light is wall-clipped and the distant rear annulus is gone', () => {
  const scene = new CS.MainScene();
  const calls = [];
  const ctx = {
    save() { calls.push(['save']); }, restore() { calls.push(['restore']); },
    beginPath() {}, moveTo() {}, lineTo() {}, closePath() {},
    clip() { calls.push(['clip']); },
    fill() { calls.push(['fill', this.filter, this.fillStyle]); },
  };
  scene.vis = {
    computeCircle(...args) {
      calls.push(['circle', ...args]);
      return [{ x: 1, y: 1 }, { x: 2, y: 2 }];
    },
  };
  const base = [{ x: 100, y: 200 }, { x: 300, y: 200 }, { x: 300, y: 400 }, { x: 100, y: 400 }];
  scene.eraseSoftPolygon(ctx, base, 100, 200, () => base);
  assert.ok(calls.some(c => c[0] === 'clip'), 'soft layers must be clipped by wall raycasts');
  assert.ok(calls.some(c => c[0] === 'circle' && c[3] > 200), 'the clip must cover the soft edge');
  assert.ok(calls.some(c => c[0] === 'fill' && /blur[(]/.test(c[1] || '')), 'open edges need a blur');
  assert.ok(calls.some(c => c[0] === 'fill' && c[1] === 'blur(18px)' && (c[2] || '').includes('0.62')), 'the core must share the soft falloff');
  assert.ok(!calls.some(c => c[0] === 'fill' && c[1] === 'none'), 'an unblurred core would restore a hard open edge');
  const source = fs.readFileSync(path.join(root, 'js/scene.js'), 'utf8');
  assert.ok(!source.includes('eraseRearPenumbra'), 'the distant rear light pass must be removed');
});

test('returnToMenu leaves gameplay and shows the settings screen', () => {
  const scene = new CS.MainScene();
  const previousDocument = global.document;
  const previousInput = CS.Input;
  const elements = Object.fromEntries(['start-screen', 'end-screen', 'pause-screen'].map(id => [id, {
    classes: new Set(id === 'start-screen' ? ['hidden'] : []),
    classList: {
      add(name) { this.owner.classes.add(name); },
      remove(name) { this.owner.classes.delete(name); },
    },
  }]));
  for (const element of Object.values(elements)) element.classList.owner = element;
  global.document = { getElementById(id) { return elements[id] || null; } };
  CS.Input = { mouse: { down: true, justDown: true } };
  scene.state = 'playing';
  scene.targeting = true;
  try {
    scene.returnToMenu();
    assert.equal(scene.state, 'menu');
    assert.equal(scene.targeting, false);
    assert.equal(CS.Input.mouse.down, false);
    assert.equal(CS.Input.mouse.justDown, false);
    assert.ok(!elements['start-screen'].classes.has('hidden'));
    assert.ok(elements['end-screen'].classes.has('hidden'));
    assert.ok(elements['pause-screen'].classes.has('hidden'));
    const boot = fs.readFileSync(path.join(root, 'js/main.js'), 'utf8');
    assert.match(boot, /e[.]code === 'Enter'/);
    assert.match(boot, /returnToMenu/);
  } finally {
    if (previousDocument === undefined) delete global.document;
    else global.document = previousDocument;
    if (previousInput === undefined) delete CS.Input;
    else CS.Input = previousInput;
  }
});

test('bot profiles produce different navigation routes', () => {
  const scene = new CS.MainScene();
  const previousBlocked = CS.segmentBlocked;
  CS.segmentBlocked = () => false;
  try {
    const base = { x: 0, y: 0, flowT: 1, strafeDir: 1, phase: 0 };
    const rusher = scene.navigationDirection({ ...base, profile: 'rusher' }, { x: 100, y: 0 }, 0.01);
    const flanker = scene.navigationDirection({ ...base, profile: 'flanker' }, { x: 100, y: 0 }, 0.01);
    assert.deepEqual(rusher, { x: 1, y: 0 }, 'rusher keeps a direct route');
    assert.ok(Math.abs(flanker.y) > 0.1, 'flanker should take a curved route');
  } finally {
    CS.segmentBlocked = previousBlocked;
  }
});

test('requestStart defers until the scene is ready', () => {
  const previousScene = CS.scene;
  const previousPendingStart = CS.pendingStart;
  let startCalls = 0;
  try {
    CS.scene = null;
    CS.pendingStart = false;
    CS.requestStart();
    assert.equal(CS.pendingStart, true, 'an early start request must be queued');
    assert.equal(startCalls, 0);

    CS.scene = { startGame() { startCalls++; } };
    CS.requestStart();
    assert.equal(startCalls, 1, 'a ready scene should start immediately');
  } finally {
    CS.scene = previousScene;
    CS.pendingStart = previousPendingStart;
  }
});
