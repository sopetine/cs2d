/* CS2D // Boot — Phaser game, DOM input, resize, UI wiring */
window.CS = window.CS || {};

CS.Input = {
  keys: {},
  mouse: { x: 800, y: 500, down: false, justDown: false, clientX: 0, clientY: 0 },
};

window.addEventListener('DOMContentLoaded', () => {
  const config = {
    type: Phaser.CANVAS,
    width: CS.VIEW_W,
    height: CS.VIEW_H,
    parent: 'stage',
    backgroundColor: '#1a140e',
    render: { antialias: false, roundPixels: true, pixelArt: true },
    physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 }, debug: false } },
    scene: [CS.MainScene],
    audio: { noAudio: true },
  };
  const game = new Phaser.Game(config);
  CS.game = game;
  game.canvas.id = 'game-canvas';

  const stage = document.getElementById('stage');
  const input = CS.Input;

  // ---- film grain overlay ----
  const grain = document.getElementById('grain');
  if (grain) {
    const nc = document.createElement('canvas');
    nc.width = nc.height = 128;
    const nx = nc.getContext('2d');
    const id = nx.createImageData(128, 128);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = Math.random() * 255;
      id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
      id.data[i + 3] = 255;
    }
    nx.putImageData(id, 0, 0);
    grain.style.backgroundImage = `url(${nc.toDataURL()})`;
  }

  // ---- resize: keep a fixed game viewport and scale it to the window ----
  function resize() {
    const scale = Math.min(window.innerWidth / CS.VIEW_W, window.innerHeight / CS.VIEW_H);
    input.pxPerUnit = scale;
    stage.style.width = CS.VIEW_W * scale + 'px';
    stage.style.height = CS.VIEW_H * scale + 'px';
    updateMouseWorld();
  }
  window.addEventListener('resize', resize);
  resize();

  // ---- mouse: convert screen coordinates through the current camera ----
  function updateMouseWorld() {
    const rect = game.canvas.getBoundingClientRect();
    const cam = CS.scene && CS.scene.cameras ? CS.scene.cameras.main : null;
    const zoom = cam ? cam.zoom : 1;
    input.mouse.x = (cam ? cam.scrollX : 0) + (input.mouse.clientX - rect.left) / rect.width * CS.VIEW_W / zoom;
    input.mouse.y = (cam ? cam.scrollY : 0) + (input.mouse.clientY - rect.top) / rect.height * CS.VIEW_H / zoom;
  }
  CS.updateMouseWorld = updateMouseWorld;
  input.mouse.clientX = window.innerWidth / 2;
  input.mouse.clientY = window.innerHeight / 2;
  updateMouseWorld();

  function updateMouse(e) {
    input.mouse.clientX = e.clientX;
    input.mouse.clientY = e.clientY;
    updateMouseWorld();
    const ch = document.getElementById('crosshair');
    ch.style.left = e.clientX + 'px';
    ch.style.top = e.clientY + 'px';
    const hm = document.getElementById('hitmarker');
    hm.style.left = e.clientX + 'px';
    hm.style.top = e.clientY + 'px';
  }
  window.addEventListener('mousemove', updateMouse);
  window.addEventListener('mousedown', e => {
    if (e.target !== game.canvas) return; // ignore UI clicks
    updateMouse(e);
    if (e.button === 0) {
      input.mouse.down = true;
      input.mouse.justDown = true;
    } else if (e.button === 2 && CS.scene) {
      CS.scene.beginGrenadeTarget();
    }
  });
  window.addEventListener('mouseup', e => {
    if (e.button === 0) input.mouse.down = false;
    else if (e.button === 2 && CS.scene) CS.scene.releaseGrenade();
  });
  stage.addEventListener('contextmenu', e => e.preventDefault());

  // ---- keyboard ----
  window.addEventListener('keydown', e => {
    input.keys[e.code] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat || !CS.scene) return;
    if (e.code === 'KeyR') CS.scene.tryReload();
    if (e.code === 'KeyG') CS.scene.quickGrenade();
    if (e.code === 'Escape') CS.scene.togglePause();
    if (e.code === 'Digit1' || e.code === 'Numpad1') CS.scene.switchWeapon(1);
    if (e.code === 'Digit2' || e.code === 'Numpad2') CS.scene.switchWeapon(2);
    if (e.code === 'Digit3' || e.code === 'Numpad3') CS.scene.switchWeapon(3);
    if (e.code === 'KeyT') CS.scene.toggleDayNight();
  });
  window.addEventListener('keyup', e => { input.keys[e.code] = false; });
  window.addEventListener('blur', () => { input.keys = {}; input.mouse.down = false; });

  // ---- UI buttons ----
  function readSettings() {
    CS.Settings.blueBots = Math.max(0, Math.min(5, parseInt(document.getElementById('set-blue').value) || 0));
    CS.Settings.redBots = Math.max(0, Math.min(7, parseInt(document.getElementById('set-red').value) || 0));
    CS.Settings.difficulty = document.getElementById('set-diff').value;
    CS.Settings.mode = document.getElementById('set-mode').value;
    CS.Settings.map = document.getElementById('set-map-choice').value;
    CS.Settings.mapSize = document.getElementById('set-map').value;
    CS.Settings.darkness = parseFloat(document.getElementById('set-dark').value);
    CS.Settings.timeOfDay = document.getElementById('set-time').value;
  }
  document.getElementById('set-dark').addEventListener('input', e => {
    CS.Settings.darkness = parseFloat(e.target.value);
    if (CS.scene) CS.scene.applyDayParams();
  });
  document.getElementById('set-time').addEventListener('change', e => {
    if (CS.scene) CS.scene.setTimeOfDay(e.target.value);
    else CS.Settings.timeOfDay = e.target.value;
  });
  document.getElementById('start-btn').addEventListener('click', () => {
    readSettings();
    if (CS.Settings.mode === 'multiplayer') {
      if (!CS.Net.role) CS.Net.host();
    } else if (CS.Net.role && !CS.Net.guestConnected) {
      CS.Net.role = null; // solo deploy, room not in use
    }
    CS.requestStart();
  });
  document.getElementById('restart-btn').addEventListener('click', () => {
    document.getElementById('end-screen').classList.add('hidden');
    CS.requestStart();
  });
  document.getElementById('end-settings-btn').addEventListener('click', () => {
    document.getElementById('end-screen').classList.add('hidden');
    document.getElementById('start-screen').classList.remove('hidden');
  });
  // ---- multiplayer ----
  document.getElementById('mp-host-btn').addEventListener('click', () => CS.Net.host());
  document.getElementById('mp-join-btn').addEventListener('click', () => {
    const code = document.getElementById('mp-code').value.trim();
    if (!code) { CS.Net.status('ENTER ROOM CODE'); return; }
    CS.Net.join(code);
  });
  const roomParam = new URLSearchParams(location.search).get('room');
  if (roomParam) {
    document.getElementById('mp-code').value = roomParam;
    CS.Net.status('ROOM ' + roomParam + ' — press JOIN CO-OP');
  }
  document.getElementById('resume-btn').addEventListener('click', () => CS.scene.togglePause());
  document.getElementById('pause-restart-btn').addEventListener('click', () => {
    document.getElementById('pause-screen').classList.add('hidden');
    CS.requestStart();
  });
});
