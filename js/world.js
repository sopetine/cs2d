/* CS2D // World — map data, collision, raycasting, flow-field navigation */
window.CS = window.CS || {};

CS.WORLD_W = 1600;
CS.WORLD_H = 1000;

CS.Walls = [
  // outer border
  { x: 0, y: 0, w: 1600, h: 24 }, { x: 0, y: 976, w: 1600, h: 24 },
  { x: 0, y: 0, w: 24, h: 1000 }, { x: 1576, y: 0, w: 24, h: 1000 },
  // central compound (4 entrances)
  { x: 560, y: 340, w: 200, h: 32 }, { x: 840, y: 340, w: 200, h: 32 },
  { x: 560, y: 628, w: 200, h: 32 }, { x: 840, y: 628, w: 200, h: 32 },
  { x: 560, y: 340, w: 32, h: 150 }, { x: 560, y: 542, w: 32, h: 118 },
  { x: 1008, y: 340, w: 32, h: 150 }, { x: 1008, y: 542, w: 32, h: 118 },
  { x: 770, y: 480, w: 60, h: 40 }, // crate inside compound
  // big crates
  { x: 300, y: 170, w: 90, h: 90 }, { x: 1210, y: 170, w: 90, h: 90 },
  { x: 300, y: 740, w: 90, h: 90 }, { x: 1210, y: 740, w: 90, h: 90 },
  // small crates
  { x: 520, y: 250, w: 36, h: 36 }, { x: 1000, y: 750, w: 36, h: 36 },
  { x: 360, y: 636, w: 36, h: 36 }, { x: 1360, y: 316, w: 36, h: 36 },
  // original cover walls
  { x: 160, y: 300, w: 32, h: 220 }, { x: 1408, y: 480, w: 32, h: 220 },
  { x: 680, y: 110, w: 240, h: 32 }, { x: 680, y: 858, w: 240, h: 32 },
  { x: 440, y: 480, w: 32, h: 120 }, { x: 1128, y: 400, w: 32, h: 120 },
  // top tunnel (parallel walls, side openings, crate inside)
  { x: 520, y: 200, w: 240, h: 28 }, { x: 520, y: 300, w: 240, h: 28 },
  // bottom tunnel
  { x: 840, y: 700, w: 240, h: 28 }, { x: 840, y: 800, w: 240, h: 28 },
  // NW corner L
  { x: 200, y: 60, w: 180, h: 28 }, { x: 200, y: 60, w: 28, h: 140 },
  // site B nook (bottom-left)
  { x: 120, y: 640, w: 200, h: 28 }, { x: 120, y: 640, w: 28, h: 120 },
  // site A nook (top-right)
  { x: 1240, y: 380, w: 180, h: 28 }, { x: 1240, y: 380, w: 28, h: 100 },
  // staggered steps near site A
  { x: 1300, y: 560, w: 28, h: 110 }, { x: 1340, y: 600, w: 28, h: 110 },
  // left mid L
  { x: 240, y: 440, w: 120, h: 28 }, { x: 240, y: 440, w: 28, h: 100 },
];

CS.Sites = [
  { x: 1350, y: 500, label: 'A' },
  { x: 250, y: 560, label: 'B' },
];

CS.Spawns = [
  [1480, 100], [1480, 900], [800, 60], [800, 940], [1500, 500],
  [120, 120], [120, 880], [700, 500], [1100, 500], [500, 900], [500, 100],
];
CS.PLAYER_SPAWN = { x: 90, y: 560 };

/* Match settings (start screen) + bot difficulty presets */
CS.Settings = { blueBots: 3, redBots: 4, difficulty: 'normal', mode: 'single', map: 'de_dust2', mapSize: 'small', darkness: 0.80 };
CS.DIFFICULTY = {
  easy:   { aim: 0.45, reaction: 1.8, dmg: 0.7, speed: 0.85, burst: 1.35, detect: 0.8 },
  normal: { aim: 1, reaction: 1, dmg: 1, speed: 1, burst: 1, detect: 1 },
  hard:   { aim: 1.5, reaction: 0.55, dmg: 1.25, speed: 1.15, burst: 0.8, detect: 1.2 },
};

/* Map sizes: uniform scale of the selected 1600x1000 layout */
CS.MAP_SCALES = { small: 1, medium: 1.5, large: 2 };
CS.WallsBase = CS.Walls.map(w => ({ ...w }));
CS.SpawnsBase = CS.Spawns.map(s => [...s]);
CS.SitesBase = CS.Sites.map(s => ({ ...s }));
CS.PlayerSpawnBase = { ...CS.PLAYER_SPAWN };
CS.MAPS = {
  cs2d: {
    walls: CS.WallsBase,
    sites: CS.SitesBase,
    spawns: CS.SpawnsBase,
    playerSpawn: CS.PlayerSpawnBase,
  },
  de_dust2: {
    walls: [
      ...CS.WallsBase.slice(0, 4).map(w => ({ ...w })),
      // Long A corridor and site A entrance
      { x: 900, y: 110, w: 500, h: 28 },
      { x: 900, y: 270, w: 180, h: 28 }, { x: 1240, y: 270, w: 160, h: 28 },
      // Mid compound with four entrances
      { x: 620, y: 400, w: 140, h: 28 }, { x: 840, y: 400, w: 140, h: 28 },
      { x: 620, y: 600, w: 140, h: 28 }, { x: 840, y: 600, w: 140, h: 28 },
      { x: 620, y: 400, w: 28, h: 100 }, { x: 620, y: 528, w: 28, h: 100 },
      { x: 952, y: 400, w: 28, h: 100 }, { x: 952, y: 528, w: 28, h: 100 },
      { x: 760, y: 480, w: 60, h: 40 },
      // B tunnel with side openings
      { x: 150, y: 700, w: 180, h: 28 }, { x: 430, y: 700, w: 170, h: 28 },
      { x: 150, y: 860, w: 180, h: 28 }, { x: 430, y: 860, w: 170, h: 28 },
      // Cover and sight-line breakers
      { x: 300, y: 170, w: 90, h: 90 }, { x: 1210, y: 420, w: 90, h: 90 },
      { x: 300, y: 480, w: 90, h: 90 }, { x: 1210, y: 740, w: 90, h: 90 },
      { x: 520, y: 250, w: 36, h: 36 }, { x: 1000, y: 750, w: 36, h: 36 },
      { x: 360, y: 636, w: 36, h: 36 }, { x: 1360, y: 316, w: 36, h: 36 },
      { x: 160, y: 300, w: 32, h: 220 }, { x: 1408, y: 480, w: 32, h: 220 },
      { x: 680, y: 110, w: 240, h: 32 }, { x: 680, y: 858, w: 240, h: 32 },
      { x: 440, y: 480, w: 32, h: 120 }, { x: 1128, y: 400, w: 32, h: 120 },
    ],
    sites: [
      { x: 1370, y: 190, label: 'A' },
      { x: 300, y: 780, label: 'B' },
    ],
    spawns: [
      [1480, 100], [1480, 900], [800, 60], [800, 940], [1500, 500],
      [120, 120], [120, 880], [700, 500], [1100, 500], [500, 920], [500, 100],
    ],
    playerSpawn: { x: 90, y: 560 },
  },
};
CS.setMap = function (mapId, mult = 1) {
  const def = CS.MAPS[mapId] || CS.MAPS.cs2d;
  CS.WORLD_W = 1600 * mult;
  CS.WORLD_H = 1000 * mult;
  CS.Walls = def.walls.map(w => ({ ...w, x: w.x * mult, y: w.y * mult, w: w.w * mult, h: w.h * mult }));
  CS.Spawns = def.spawns.map(s => [s[0] * mult, s[1] * mult]);
  CS.Sites = def.sites.map(s => ({ ...s, x: s.x * mult, y: s.y * mult }));
  CS.PLAYER_SPAWN = { x: def.playerSpawn.x * mult, y: def.playerSpawn.y * mult };
};
CS.setMapScale = function (mult) { CS.setMap(CS.Settings.map || 'cs2d', mult); };
CS.setMap(CS.Settings.map, 1);

/* circle vs rect */
CS.circleRect = function (cx, cy, r, rect) {
  const nx = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const ny = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - nx, dy = cy - ny;
  return dx * dx + dy * dy < r * r;
};

CS.collidesWall = function (x, y, r) {
  for (const w of CS.Walls) if (CS.circleRect(x, y, r, w)) return true;
  return false;
};

/* segment vs rect (slab method) -> t in [0,1] or -1 */
CS.segRect = function (x1, y1, x2, y2, rect) {
  const dx = x2 - x1, dy = y2 - y1;
  let tmin = 0, tmax = 1;
  for (const [p, d, min, max] of [[x1, dx, rect.x, rect.x + rect.w], [y1, dy, rect.y, rect.y + rect.h]]) {
    if (Math.abs(d) < 1e-9) {
      if (p < min || p > max) return -1;
    } else {
      let t1 = (min - p) / d, t2 = (max - p) / d;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) return -1;
    }
  }
  return tmin;
};

/* nearest wall hit distance along ray; maxDist cap. returns {dist, x, y, wall} */
CS.rayWall = function (ox, oy, angle, maxDist) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  let best = maxDist, hit = null;
  for (const w of CS.Walls) {
    // skip walls containing the ray origin (degenerate case)
    if (ox > w.x && ox < w.x + w.w && oy > w.y && oy < w.y + w.h) continue;
    const t = CS.segRect(ox, oy, ox + dx * maxDist, oy + dy * maxDist, w);
    if (t >= 0) {
      const d = t * maxDist;
      if (d < best) { best = d; hit = w; }
    }
  }
  return { dist: best, x: ox + dx * best, y: oy + dy * best, wall: hit };
};

/* exact segment-vs-walls test (line of sight) */
CS.segmentBlocked = function (x1, y1, x2, y2) {
  for (const w of CS.Walls) {
    if (CS.segRect(x1, y1, x2, y2, w) >= 0) return true;
  }
  return false;
};

/* segment vs circle -> t of first hit or -1 */
CS.segCircle = function (x1, y1, x2, y2, cx, cy, r) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 > 0 ? ((cx - x1) * dx + (cy - y1) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const px = x1 + dx * t, py = y1 + dy * t;
  const d2 = (px - cx) * (px - cx) + (py - cy) * (py - cy);
  if (d2 > r * r) return -1;
  // approximate entry t by stepping back along the segment
  const back = Math.sqrt(Math.max(0, (r * r - d2) / len2));
  return Math.max(0, t - back);
};

/* angle difference normalized to [-PI, PI] */
CS.angleDiff = function (a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};

/* Flow field: BFS distance grid toward a target, for bot navigation */
CS.FlowField = class {
  constructor(cell = 32) {
    this.cell = cell;
    this.cols = Math.ceil(CS.WORLD_W / cell);
    this.rows = Math.ceil(CS.WORLD_H / cell);
    this.dist = new Int32Array(this.cols * this.rows);
    this.blocked = new Uint8Array(this.cols * this.rows);
    for (let gy = 0; gy < this.rows; gy++) {
      for (let gx = 0; gx < this.cols; gx++) {
        const x = gx * cell + cell / 2, y = gy * cell + cell / 2;
        this.blocked[gy * this.cols + gx] =
          (x < 0 || y < 0 || x > CS.WORLD_W || y > CS.WORLD_H || CS.collidesWall(x, y, 15)) ? 1 : 0;
      }
    }
    this.targetCell = -1;
  }
  idx(gx, gy) { return gy * this.cols + gx; }
  compute(tx, ty) {
    const gx = Math.max(0, Math.min(this.cols - 1, Math.floor(tx / this.cell)));
    const gy = Math.max(0, Math.min(this.rows - 1, Math.floor(ty / this.cell)));
    let start = this.idx(gx, gy);
    if (this.blocked[start]) {
      start = -1;
      // Actors can stand close to a wall; route to the nearest open cell.
      for (let radius = 1; radius <= 4 && start < 0; radius++) {
        for (let oy = -radius; oy <= radius && start < 0; oy++) {
          for (let ox = -radius; ox <= radius; ox++) {
            if (Math.max(Math.abs(ox), Math.abs(oy)) !== radius) continue;
            const nx = gx + ox, ny = gy + oy;
            if (nx < 0 || ny < 0 || nx >= this.cols || ny >= this.rows) continue;
            const ni = this.idx(nx, ny);
            if (!this.blocked[ni]) { start = ni; break; }
          }
        }
      }
    }
    if (start < 0) { this.targetCell = -1; this.dist.fill(-1); return; }
    if (start === this.targetCell) return;
    this.targetCell = start;
    this.dist.fill(-1);
    const queue = new Int32Array(this.cols * this.rows);
    let head = 0, tail = 0;
    this.dist[start] = 0; queue[tail++] = start;
    while (head < tail) {
      const cur = queue[head++];
      const cx = cur % this.cols, cy = (cur / this.cols) | 0;
      const d = this.dist[cur] + 1;
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + ox, ny = cy + oy;
        if (nx < 0 || ny < 0 || nx >= this.cols || ny >= this.rows) continue;
        const ni = this.idx(nx, ny);
        if (this.blocked[ni] || this.dist[ni] !== -1) continue;
        this.dist[ni] = d;
        queue[tail++] = ni;
      }
    }
  }
  /* direction (unit vector) from world pos toward lowest-dist neighbor cell */
  direction(x, y) {
    const gx = Math.max(0, Math.min(this.cols - 1, Math.floor(x / this.cell)));
    const gy = Math.max(0, Math.min(this.rows - 1, Math.floor(y / this.cell)));
    const cur = this.idx(gx, gy);
    let best = this.dist[cur], bx = -1, by = -1;
    if (best < 0) best = Infinity;
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        if (!ox && !oy) continue;
        const nx = gx + ox, ny = gy + oy;
        if (nx < 0 || ny < 0 || nx >= this.cols || ny >= this.rows) continue;
        if (ox && oy) { // no corner cutting
          if (this.blocked[this.idx(gx + ox, gy)] || this.blocked[this.idx(gx, gy + oy)]) continue;
        }
        const ni = this.idx(nx, ny);
        const d = this.dist[ni];
        if (d >= 0 && d < best) { best = d; bx = nx; by = ny; }
      }
    }
    if (bx < 0) return null;
    const tx = bx * this.cell + this.cell / 2, ty = by * this.cell + this.cell / 2;
    const dx = tx - x, dy = ty - y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: dx / len, y: dy / len };
  }
};
