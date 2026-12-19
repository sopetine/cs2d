/* CS2D // Visibility — raycast visibility polygon (Byron Knoll-style)
   Player optics: forward cone + short 360° peripheral circle. */
window.CS = window.CS || {};

CS.Visibility = class {
  constructor() {
    this.coneHalf = 1.0;       // ~57° half-angle => 114° cone
    this.coneRange = 900;
    this.nearRadius = 125;
    this.rays = 240;
    this.polygon = [];         // [{x,y}] around full circle, angular order
    this.origin = { x: 0, y: 0 };
  }

  compute(ox, oy, aimAngle, dead = false) {
    this.origin.x = ox; this.origin.y = oy;
    const pts = [];
    const near = dead ? 90 : this.nearRadius;
    const range = dead ? 90 : this.coneRange;
    const half = dead ? Math.PI : this.coneHalf;
    for (let i = 0; i < this.rays; i++) {
      const a = (i / this.rays) * Math.PI * 2;
      const inCone = Math.abs(CS.angleDiff(a, aimAngle)) <= half;
      // peripheral field: smaller and egg-shaped, tapering behind the soldier
      const nearShape = dead ? 1 : 0.62 + 0.38 * (0.5 + 0.5 * Math.cos(CS.angleDiff(a, aimAngle)));
      const maxDist = inCone ? range : near * nearShape;
      const hit = CS.rayWall(ox, oy, a, maxDist);
      if (hit.dist < 4) { hit.x = ox + Math.cos(a) * 4; hit.y = oy + Math.sin(a) * 4; }
      pts.push({ x: hit.x, y: hit.y });
    }
    this.polygon = pts;
    return pts;
  }

  /* scale polygon points around origin (for soft-edge erase layers) */
  scaledPoints(scale) {
    const o = this.origin;
    return this.polygon.map(p => ({ x: o.x + (p.x - o.x) * scale, y: o.y + (p.y - o.y) * scale }));
  }

  /* full-circle raycast polygon: line-of-sight in all directions (muzzle flash) */
  computeCircle(ox, oy, range, rays = 140) {
    const pts = [];
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2;
      const hit = CS.rayWall(ox, oy, a, range);
      if (hit.dist < 4) { hit.x = ox + Math.cos(a) * 4; hit.y = oy + Math.sin(a) * 4; }
      pts.push({ x: hit.x, y: hit.y });
    }
    return pts;
  }

  containsIn(poly, x, y) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  contains(x, y) {
    return this.containsIn(this.polygon, x, y);
  }
};
