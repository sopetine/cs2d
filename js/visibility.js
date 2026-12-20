/* CS2D // Visibility — raycast visibility polygon (Byron Knoll-style)
   Player optics: forward cone + short 360° peripheral circle. */
window.CS = window.CS || {};

CS.Visibility = class {
  constructor() {
    this.coneHalf = 1.0;       // ~57° half-angle => 114° cone
    this.coneRange = 900;
    this.nearRadius = 125;
    this.softWallExtension = 96;
    this.rays = 240;
    this.polygon = [];         // [{x,y}] around full circle, angular order
    this.origin = { x: 0, y: 0 };
  }

  rayAngles(ox, oy, rays, corners = true, range = Infinity) {
    const TAU = Math.PI * 2;
    const angles = [];
    for (let i = 0; i < rays; i++) angles.push(i / rays * TAU);
    const epsilon = 0.0002;
    // Uniform rays alone round off wall corners and fill shadows with light.
    if (corners) for (const w of CS.Walls) {
      const xs = [w.x, w.x + w.w], ys = [w.y, w.y + w.h];
      for (const x of xs) for (const y of ys) {
        if (x === ox && y === oy) continue;
        const dx = x - ox, dy = y - oy;
        if (dx * dx + dy * dy > (range + 64) * (range + 64)) continue;
        const base = (Math.atan2(dy, dx) + TAU) % TAU;
        angles.push((base - epsilon + TAU) % TAU, base, (base + epsilon) % TAU);
      }
    }
    angles.sort((a, b) => a - b);
    return angles;
  }

  compute(ox, oy, aimAngle, dead = false, time = 0) {
    this.origin.x = ox; this.origin.y = oy;
    this.polygon = this.computePoints(ox, oy, aimAngle, dead, time);
    return this.polygon;
  }

  computePoints(ox, oy, aimAngle, dead = false, time = 0, rays = this.rays, corners = true, softEdges = false) {
    const pts = [];
    const near = dead ? 90 : this.nearRadius;
    const range = dead ? 90 : this.coneRange;
    const half = dead ? Math.PI : this.coneHalf;
    for (const a of this.rayAngles(ox, oy, rays, corners, range)) {
      let maxDist;
      if (dead) {
        maxDist = near;
      } else {
        const rel = CS.angleDiff(a, aimAngle);
        // egg-shaped peripheral field, tapering behind the soldier
        const nearShape = 0.62 + 0.38 * (0.5 + 0.5 * Math.cos(rel));
        const nearD = near * nearShape;
        // The rear transition is wider and longer than the frontal cone edge.
        const ar = Math.abs(rel);
        const feather = 0.35 + 0.75 * (0.5 - 0.5 * Math.cos(rel));
        let coneF = ar <= half ? 1 : ar >= half + feather ? 0 : 1 - (ar - half) / feather;
        coneF = coneF * coneF * (3 - 2 * coneF); // smoothstep
        maxDist = nearD + (range - nearD) * coneF;
        // Low-frequency variation avoids a geometric, flickering boundary.
        maxDist *= 1 + 0.006 * Math.sin(time * 1.7 + a * 5);
      }
      const hit = CS.rayWall(ox, oy, a, maxDist);
      if (softEdges && hit.wall) {
        // Extend wall-hit rays only for the soft rendering pass. A normal
        // wall-raycast clip in the renderer will restore the sharp shadow.
        const d = maxDist + this.softWallExtension;
        hit.x = ox + Math.cos(a) * d;
        hit.y = oy + Math.sin(a) * d;
      } else if (hit.dist < 4) {
        hit.x = ox + Math.cos(a) * 4; hit.y = oy + Math.sin(a) * 4;
      }
      pts.push({ x: hit.x, y: hit.y });
    }
    return pts;
  }

  /* full-circle raycast polygon: line-of-sight in all directions (muzzle flash) */
  computeCircle(ox, oy, range, rays = 140, corners = true, softEdges = false) {
    const pts = [];
    for (const a of this.rayAngles(ox, oy, rays, corners, range)) {
      const hit = CS.rayWall(ox, oy, a, range);
      if (softEdges && hit.wall) {
        const d = range + this.softWallExtension;
        hit.x = ox + Math.cos(a) * d;
        hit.y = oy + Math.sin(a) * d;
      } else if (hit.dist < 4) {
        hit.x = ox + Math.cos(a) * 4; hit.y = oy + Math.sin(a) * 4;
      }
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
