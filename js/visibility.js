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

  rayAngles(ox, oy, rays) {
    const TAU = Math.PI * 2;
    const angles = [];
    for (let i = 0; i < rays; i++) angles.push(i / rays * TAU);
    const epsilon = 0.0002;
    // Uniform rays alone round off wall corners and fill shadows with light.
    for (const w of CS.Walls) {
      const xs = [w.x, w.x + w.w], ys = [w.y, w.y + w.h];
      for (const x of xs) for (const y of ys) {
        if (x === ox && y === oy) continue;
        const base = (Math.atan2(y - oy, x - ox) + TAU) % TAU;
        angles.push((base - epsilon + TAU) % TAU, base, (base + epsilon) % TAU);
      }
    }
    angles.sort((a, b) => a - b);
    return angles;
  }

  compute(ox, oy, aimAngle, dead = false, time = 0) {
    this.origin.x = ox; this.origin.y = oy;
    const pts = [];
    const near = dead ? 90 : this.nearRadius;
    const range = dead ? 90 : this.coneRange;
    const half = dead ? Math.PI : this.coneHalf;
    for (const a of this.rayAngles(ox, oy, this.rays)) {
      let maxDist;
      if (dead) {
        maxDist = near;
      } else {
        const rel = CS.angleDiff(a, aimAngle);
        // egg-shaped peripheral field, tapering behind the soldier
        const nearShape = 0.62 + 0.38 * (0.5 + 0.5 * Math.cos(rel));
        const nearD = near * nearShape;
        // soft angular feather at the cone edge instead of a hard geometric step
        const ar = Math.abs(rel);
        const feather = 0.25;
        let coneF = ar <= half ? 1 : ar >= half + feather ? 0 : 1 - (ar - half) / feather;
        coneF = coneF * coneF * (3 - 2 * coneF); // smoothstep
        maxDist = nearD + (range - nearD) * coneF;
        // organic shimmer of the light boundary (slow, subtle)
        maxDist *= 1 + 0.015 * Math.sin(time * 2.1 + a * 13) + 0.01 * Math.sin(time * 4.7 + a * 7);
      }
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
    for (const a of this.rayAngles(ox, oy, rays)) {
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
