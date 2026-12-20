const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
global.window = global;
global.Phaser = { Scene: class { constructor() {} } };
vm.runInThisContext(fs.readFileSync(path.join(root, 'js/dust2.js'), 'utf8'));
vm.runInThisContext(fs.readFileSync(path.join(root, 'js/world.js'), 'utf8'));
vm.runInThisContext(fs.readFileSync(path.join(root, 'js/scene.js'), 'utf8'));

test('de_dust2 player spawn has clearance in every movement direction', () => {
  CS.setMap('de_dust2', 1);
  const { x, y } = CS.PLAYER_SPAWN;
  const radius = 13;

  assert.equal(CS.collidesWall(x, y, radius), false, 'player spawn overlaps a wall');
  for (const [dx, dy, direction] of [[0, -24, 'up'], [0, 24, 'down'], [-24, 0, 'left'], [24, 0, 'right']]) {
    assert.equal(
      CS.collidesWall(x + dx, y + dy, radius),
      false,
      `player cannot move ${direction} from the spawn`,
    );
  }
});

test('initial deployment keeps teams on separate diagonals', () => {
  const scene = new CS.MainScene();
  const originalOpenPoint = CS.openPointNear;
  const calls = [];
  CS.openPointNear = (x, y) => { calls.push([x, y]); return [x, y]; };
  try {
    scene.pickInitialSpawn('blue', [], 0);
    scene.pickInitialSpawn('blue', [], 1);
    scene.pickInitialSpawn('red', [], 0);
    scene.pickInitialSpawn('red', [], 1);
  } finally {
    CS.openPointNear = originalOpenPoint;
  }
  assert.deepEqual(calls, [
    [0.2 * CS.WORLD_W, 0.8 * CS.WORLD_H],
    [0.8 * CS.WORLD_W, 0.2 * CS.WORLD_H],
    [0.2 * CS.WORLD_W, 0.2 * CS.WORLD_H],
    [0.8 * CS.WORLD_W, 0.8 * CS.WORLD_H],
  ]);
});

test('deployment anchors produce open, separated diagonal points', () => {
  CS.setMap('de_dust2', 1);
  const used = [];
  for (const [nx, ny] of CS.DEPLOYMENT_ANCHORS) {
    const point = CS.openPointNear(nx * CS.WORLD_W, ny * CS.WORLD_H, 16, used);
    assert.ok(point, 'deployment anchor should have a nearby open point');
    assert.equal(CS.collidesWall(point[0], point[1], 16), false);
    for (const other of used) {
      assert.ok(Math.hypot(point[0] - other[0], point[1] - other[1]) >= 120);
    }
    used.push(point);
  }
});
