/* CS2D // Boot — Phaser game, DOM input, resize, UI wiring */
window.CS = window.CS || {};

CS.SettingsStorage = {
  key: 'cs2d.settings.v1',

  load() {
    try {
      const raw = window.localStorage.getItem(this.key);
      if (!raw) return {};
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {};
      const settings = {};
      if (Number.isInteger(saved.blueBots)) settings.blueBots = Math.max(0, Math.min(5, saved.blueBots));
      if (Number.isInteger(saved.redBots)) settings.redBots = Math.max(0, Math.min(7, saved.redBots));
      if (['easy', 'normal', 'hard'].includes(saved.difficulty)) settings.difficulty = saved.difficulty;
      if (['single', 'multiplayer'].includes(saved.mode)) settings.mode = saved.mode;
      if (typeof saved.map === 'string' && Object.prototype.hasOwnProperty.call(CS.MAPS, saved.map)) settings.map = saved.map;
      if (typeof saved.mapSize === 'string' && Object.prototype.hasOwnProperty.call(CS.MAP_SCALES, saved.mapSize)) settings.mapSize = saved.mapSize;
      if (typeof saved.darkness === 'number' && Number.isFinite(saved.darkness)) settings.darkness = Math.max(0, Math.min(1, saved.darkness));
      return settings;
    } catch {
      return {};
    }
  },

  save() {
    const settings = {
      blueBots: CS.Settings.blueBots,
      redBots: CS.Settings.redBots,
      difficulty: CS.Settings.difficulty,
      mode: CS.Settings.mode,
      map: CS.Settings.map,
      mapSize: CS.Settings.mapSize,
      darkness: CS.Settings.darkness,
    };
    try {
      window.localStorage.setItem(this.key, JSON.stringify(settings));
    } catch {
      // The current tab still works when browser storage is unavailable.
    }
  },

  restore() {
    Object.assign(CS.Settings, this.load());
    if (CS.setMap) CS.setMap(CS.Settings.map, CS.MAP_SCALES[CS.Settings.mapSize] || 1);
  },

  applyToControls() {
    if (typeof document === 'undefined') return;
    const values = {
      'set-blue': CS.Settings.blueBots,
      'set-red': CS.Settings.redBots,
      'set-diff': CS.Settings.difficulty,
      'set-mode': CS.Settings.mode,
      'set-map-choice': CS.Settings.map,
      'set-map': CS.Settings.mapSize,
      'set-dark': CS.Settings.darkness,
    };
    for (const [id, value] of Object.entries(values)) {
      const control = document.getElementById(id);
      if (control) control.value = String(value);
    }
  },
};

CS.SettingsStorage.restore();
CS.SettingsStorage.applyToControls();

CS.Input = {
  keys: {},
  mouse: { x: 800, y: 500, down: false, justDown: false, clientX: 0, clientY: 0 },
};

window.addEventListener('DOMContentLoaded', () => {
  CS.SettingsStorage.applyToControls();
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
    if (e.code === 'Enter' && CS.scene.state !== 'menu') {
      e.preventDefault();
      CS.scene.returnToMenu();
    }
    if (e.code === 'Digit1' || e.code === 'Numpad1') CS.scene.switchWeapon(1);
    if (e.code === 'Digit2' || e.code === 'Numpad2') CS.scene.switchWeapon(2);
    if (e.code === 'Digit3' || e.code === 'Numpad3') CS.scene.switchWeapon(3);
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
    CS.SettingsStorage.save();
  }
  const settingsChanged = () => {
    readSettings();
    if (CS.scene) CS.scene.applyLightingParams();
  };
  for (const control of document.querySelectorAll('#settings input, #settings select')) {
    control.addEventListener('input', settingsChanged);
    control.addEventListener('change', settingsChanged);
  }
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
