/**
 * Small geometry kit for the anatomy drawings: smooth curves through points, mirrored
 * outlines, ribbons with a width, muscle fibres and a seeded random source. Everything is
 * pure and returns SVG path strings, so the drawings are computed once per load.
 */

export type Pt = readonly [number, number];

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Catmull-Rom spline through the points, written as cubic Béziers. */
export function smooth(pts: readonly Pt[], closed = true, tension = 1): string {
  const n = pts.length;
  if (n < 2) return "";
  if (n === 2) return `M${r1(pts[0][0])},${r1(pts[0][1])}L${r1(pts[1][0])},${r1(pts[1][1])}`;
  const p = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${r1(pts[0][0])},${r1(pts[0][1])}`;
  const segs = closed ? n : n - 1;
  const k = tension / 6;
  for (let i = 0; i < segs; i++) {
    const p0 = p(i - 1);
    const p1 = p(i);
    const p2 = p(i + 1);
    const p3 = p(i + 2);
    d += `C${r1(p1[0] + (p2[0] - p0[0]) * k)},${r1(p1[1] + (p2[1] - p0[1]) * k)} ${r1(p2[0] - (p3[0] - p1[0]) * k)},${r1(p2[1] - (p3[1] - p1[1]) * k)} ${r1(p2[0])},${r1(p2[1])}`;
  }
  return closed ? `${d}Z` : d;
}

/** Straight segments through the points. */
export function poly(pts: readonly Pt[], closed = false): string {
  if (!pts.length) return "";
  return pts.map((q, i) => `${i ? "L" : "M"}${r1(q[0])},${r1(q[1])}`).join("") + (closed ? "Z" : "");
}

/** Points sampled along the Catmull-Rom curve, about `step` apart. */
export function sample(pts: readonly Pt[], closed = false, step = 4): Pt[] {
  const n = pts.length;
  if (n < 2) return [...pts];
  const p = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const out: Pt[] = [];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = p(i - 1);
    const p1 = p(i);
    const p2 = p(i + 1);
    const p3 = p(i + 2);
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const m = Math.max(2, Math.ceil(len / step));
    for (let j = 0; j < m; j++) {
      const t = j / m;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, e: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - e) * t2 + (-a + 3 * b - 3 * c + e) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}

/** Mirror across the body's midline (x = 0). */
export const mx = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => [-x, y] as Pt);

/**
 * A symmetric closed outline from its right half, given top-centre to bottom-centre.
 * The first and last points should sit on the midline.
 */
export function sym(half: readonly Pt[]): Pt[] {
  const back = mx(half.slice(1, -1)).reverse();
  return [...half, ...back];
}

/** Move and scale a point list. */
export function tf(pts: readonly Pt[], dx: number, dy: number, s = 1, sy = s): Pt[] {
  return pts.map(([x, y]) => [x * s + dx, y * sy + dy] as Pt);
}

/** Rotate points about a centre, in degrees (clockwise on screen). */
export function rot(pts: readonly Pt[], deg: number, cx = 0, cy = 0): Pt[] {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c] as Pt);
}

/** Shrink toward the centroid: used for the contour shading inside organs. */
export function inset(pts: readonly Pt[], k: number, bias: Pt = [0, 0]): Pt[] {
  const cx = pts.reduce((a, q) => a + q[0], 0) / pts.length + bias[0];
  const cy = pts.reduce((a, q) => a + q[1], 0) / pts.length + bias[1];
  return pts.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k] as Pt);
}

function normals(c: readonly Pt[]): Pt[] {
  return c.map((_, i) => {
    const a = c[Math.max(0, i - 1)];
    const b = c[Math.min(c.length - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    return [-dy / l, dx / l] as Pt;
  });
}

/**
 * A closed band around a centreline: bones, ducts and gut segments. Width may vary
 * along the line; `w(t)` gets t from 0 to 1.
 */
export function ribbon(center: readonly Pt[], w: number | ((t: number) => number), step = 3): string {
  const c = sample(center, false, step);
  const nn = normals(c);
  const wid = (i: number) => (typeof w === "number" ? w : w(i / (c.length - 1))) / 2;
  const left = c.map((q, i) => [q[0] + nn[i][0] * wid(i), q[1] + nn[i][1] * wid(i)] as Pt);
  const right = c.map((q, i) => [q[0] - nn[i][0] * wid(i), q[1] - nn[i][1] * wid(i)] as Pt).reverse();
  return poly([...left, ...right], true);
}

/** Lines across a band at regular steps: cartilage rings, haustra, vertebral discs. */
export function rungs(center: readonly Pt[], w: number | ((t: number) => number), every: number, from = 0.5): string {
  const c = sample(center, false, 2);
  const nn = normals(c);
  let acc = 0;
  let next = every * from;
  let d = "";
  for (let i = 1; i < c.length; i++) {
    acc += Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]);
    if (acc >= next) {
      next += every;
      const h = (typeof w === "number" ? w : w(i / (c.length - 1))) / 2;
      d += `M${r1(c[i][0] + nn[i][0] * h)},${r1(c[i][1] + nn[i][1] * h)}L${r1(c[i][0] - nn[i][0] * h)},${r1(c[i][1] - nn[i][1] * h)}`;
    }
  }
  return d;
}

/**
 * A muscle drawn from origin to insertion, the way plates draw them: an outline plus
 * fibres that run between the two attachments. `bulge` bows the outer fibres outward.
 */
export function muscle(origin: readonly Pt[], insertion: readonly Pt[], fibres = 7, bulge = 0): { outline: string; fibres: string } {
  const along = (line: readonly Pt[], t: number): Pt => {
    if (line.length === 1) return line[0];
    const pts = sample(line, false, 2);
    const lens = [0];
    for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = lens[lens.length - 1] * t;
    let i = 1;
    while (i < lens.length - 1 && lens[i] < L) i++;
    const a = pts[i - 1];
    const b = pts[i];
    const seg = lens[i] - lens[i - 1] || 1;
    const u = (L - lens[i - 1]) / seg;
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  };
  const o0 = along(origin, 0.5);
  const i0 = along(insertion, 0.5);
  const dx = i0[0] - o0[0];
  const dy = i0[1] - o0[1];
  const l = Math.hypot(dx, dy) || 1;
  const nrm: Pt = [-dy / l, dx / l];
  // Positive bulge always bows the two edges away from the muscle's axis.
  const side = (line: readonly Pt[], c: Pt) => {
    const q = along(line, 0);
    return Math.sign((q[0] - c[0]) * nrm[0] + (q[1] - c[1]) * nrm[1]);
  };
  const orient = -(side(origin, o0) || side(insertion, i0) || 1);
  const fibre = (t: number): Pt[] => {
    const a = along(origin, t);
    const b = along(insertion, t);
    const k = (t - 0.5) * 2 * bulge * orient;
    const m: Pt = [(a[0] + b[0]) / 2 + nrm[0] * k, (a[1] + b[1]) / 2 + nrm[1] * k];
    return [a, m, b];
  };
  const first = fibre(0);
  const last = fibre(1);
  const originPts = origin.length === 1 ? [origin[0]] : sample(origin, false, 3);
  const insertionPts = insertion.length === 1 ? [insertion[0]] : sample(insertion, false, 3).reverse();
  const outlinePts: Pt[] = [...originPts, ...sample(last, false, 3).slice(1), ...insertionPts.slice(1), ...sample([...first].reverse(), false, 3).slice(1, -1)];
  let f = "";
  for (let k = 1; k < fibres; k++) f += smooth(fibre(k / fibres), false);
  return { outline: poly(outlinePts, true), fibres: f };
}

/** A gentle wobble along a line's normals, for gyri, gut loops and vessel courses. */
export function wobble(pts: readonly Pt[], amp: number, waves: number, seed = 1, closed = false): Pt[] {
  const c = sample(pts, closed, 3);
  const nn = normals(c);
  const ph = seed * 1.7;
  return c.map((q, i) => {
    const t = i / c.length;
    const o = amp * (Math.sin(t * waves * Math.PI * 2 + ph) * 0.7 + Math.sin(t * waves * 5.3 + ph * 2.3) * 0.3);
    return [q[0] + nn[i][0] * o, q[1] + nn[i][1] * o] as Pt;
  });
}

/** Seeded random numbers (mulberry32), so drawings are the same on every load. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function circle(cx: number, cy: number, r: number): string {
  return `M${r1(cx - r)},${r1(cy)}a${r1(r)},${r1(r)} 0 1,0 ${r1(2 * r)},0a${r1(r)},${r1(r)} 0 1,0 ${r1(-2 * r)},0Z`;
}

export function ellipse(cx: number, cy: number, rx: number, ry: number, deg = 0): string {
  const pts: Pt[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return smooth(deg ? rot(pts, deg, cx, cy) : pts, true);
}

/** Points along a path written only with M, C and Z commands, `per` points per curve. */
export function pathPoints(d: string, per = 10): Pt[] {
  const nums = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
  const pts: Pt[] = [[nums[0], nums[1]]];
  for (let i = 2; i + 5 < nums.length; i += 6) {
    const [x0, y0] = pts[pts.length - 1];
    const [x1, y1, x2, y2, x3, y3] = nums.slice(i, i + 6);
    for (let k = 1; k <= per; k++) {
      const t = k / per;
      const u = 1 - t;
      pts.push([u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3]);
    }
  }
  return pts;
}

/** Distance from c to the edge of a closed polygon, along a direction in degrees (clockwise on screen). */
export function reach(polygon: readonly Pt[], c: Pt, deg: number): number {
  const r = (deg * Math.PI) / 180;
  const dx = Math.cos(r);
  const dy = Math.sin(r);
  let best = Infinity;
  for (let i = 0; i < polygon.length; i++) {
    const [ax, ay] = polygon[i];
    const [bx, by] = polygon[(i + 1) % polygon.length];
    const ex = bx - ax;
    const ey = by - ay;
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((ax - c[0]) * ey - (ay - c[1]) * ex) / den;
    const s = ((ax - c[0]) * dy - (ay - c[1]) * dx) / den;
    if (t > 0 && s >= 0 && s <= 1) best = Math.min(best, t);
  }
  return best;
}
