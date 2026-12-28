import type { SystemId } from "../lib/types";
import { SYSTEM_IDS } from "../lib/types";

/**
 * The body as a stack of contour rings, like level sets on a map or slices on a CT scan.
 * Units are fractions of standing height H: y = 0 at the floor, 1 at the crown.
 * x is the subject's left (the viewer's right in a front view), z points forward.
 */

export type PartName = "torso" | "neck" | "head" | "legL" | "legR" | "footL" | "footR" | "armL" | "armR";

export interface Part {
  name: PartName;
  start: number;
  rings: number;
  seg: number;
  /** Centre of each ring, used to orient normals and to place features. */
  centers: Float32Array;
}

export interface Model {
  n: number;
  pos: Float32Array;
  nrm: Float32Array;
  /** Index into SYSTEM_IDS of the system that owns this vertex, or -1. */
  sys: Int8Array;
  /** How strongly the vertex belongs to that system, 0..1. */
  w: Float32Array;
  parts: Part[];
  /** Waist-to-height ratio the drawing was built for. */
  whtr: number;
  scale: number;
  anchors: Record<SystemId, [number, number, number]>;
  /** Small polylines drawn on the surface: the eyes. */
  features: Array<{ system: SystemId; pts: Float32Array }>;
  waistRing: { part: number; ring: number };
}

/* ───────────────────────── interpolation ───────────────────────── */

/** Monotone cubic interpolation (Fritsch–Carlson), so profiles never overshoot. */
export function pchip(xs: number[], ys: number[]): (x: number) => number {
  const n = xs.length;
  const h: number[] = [];
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    h[i] = xs[i + 1] - xs[i];
    d[i] = (ys[i + 1] - ys[i]) / h[i];
  }
  const m: number[] = new Array(n).fill(0);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else {
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }
  return (x: number) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const t = (x - xs[i]) / h[i];
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1];
  };
}

type Table = Array<[number, ...number[]]>;

function columns(table: Table) {
  const xs = table.map((r) => r[0]);
  const cols = table[0].length - 1;
  return Array.from({ length: cols }, (_, c) => pchip(xs, table.map((r) => r[c + 1])));
}

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/* ───────────────────────── profiles ───────────────────────── */

// y, half-width x, half-depth z, centre z, superellipse exponent
const TORSO: Table = [
  [0.47, 0.09, 0.06, -0.004, 2.3],
  [0.5, 0.1, 0.066, -0.007, 2.3],
  [0.53, 0.102, 0.068, -0.009, 2.3],
  [0.57, 0.095, 0.064, -0.004, 2.25],
  [0.625, 0.086, 0.06, 0.0, 2.2],
  [0.67, 0.091, 0.062, 0.004, 2.3],
  [0.72, 0.102, 0.066, 0.008, 2.45],
  [0.77, 0.11, 0.062, 0.002, 2.6],
  [0.8, 0.114, 0.055, -0.004, 2.7],
  [0.818, 0.106, 0.046, -0.008, 2.5],
  [0.83, 0.082, 0.04, -0.01, 2.2],
  [0.84, 0.054, 0.036, -0.01, 2.1],
  [0.848, 0.036, 0.033, -0.008, 2.0],
];

// How much of a change in girth each height takes: most at the waist.
const GIRTH_SHARE: Table = [
  [0.47, 0.5],
  [0.53, 0.62],
  [0.58, 0.95],
  [0.625, 1],
  [0.665, 0.95],
  [0.72, 0.45],
  [0.79, 0.15],
  [0.85, 0.1],
];

const NECK: Table = [
  [0.846, 0.034, 0.034, -0.008],
  [0.86, 0.032, 0.033, -0.004],
  [0.876, 0.031, 0.032, 0.0],
];

const HEAD: Table = [
  [0.866, 0.02, 0.022, 0.03, 2.0],
  [0.872, 0.03, 0.035, 0.022, 2.0],
  [0.885, 0.038, 0.048, 0.014, 2.0],
  [0.9, 0.043, 0.056, 0.008, 2.1],
  [0.92, 0.046, 0.06, 0.006, 2.2],
  [0.94, 0.048, 0.061, 0.004, 2.2],
  [0.96, 0.047, 0.058, 0.0, 2.1],
  [0.975, 0.043, 0.052, -0.002, 2.0],
  [0.988, 0.033, 0.04, -0.004, 2.0],
  [0.996, 0.018, 0.022, -0.004, 2.0],
  [1.0, 0.004, 0.005, -0.004, 2.0],
];

// y, centre x (left leg; mirrored), centre z, radius x, radius z
const LEG: Table = [
  [0.045, 0.046, -0.004, 0.019, 0.021],
  [0.08, 0.046, -0.006, 0.021, 0.023],
  [0.12, 0.046, -0.008, 0.026, 0.028],
  [0.17, 0.045, -0.009, 0.033, 0.035],
  [0.22, 0.044, -0.008, 0.038, 0.04],
  [0.26, 0.044, -0.002, 0.035, 0.037],
  [0.285, 0.044, 0.003, 0.034, 0.036],
  [0.31, 0.045, 0.002, 0.037, 0.039],
  [0.36, 0.046, 0.0, 0.043, 0.045],
  [0.42, 0.047, -0.001, 0.05, 0.052],
  [0.47, 0.048, -0.002, 0.054, 0.056],
  [0.5, 0.048, -0.003, 0.055, 0.058],
];

// z, centre x, centre y, half-width, half-height
const FOOT: Table = [
  [-0.036, 0.046, 0.02, 0.006, 0.006],
  [-0.03, 0.046, 0.021, 0.016, 0.017],
  [-0.016, 0.046, 0.025, 0.022, 0.024],
  [0.004, 0.047, 0.027, 0.024, 0.027],
  [0.03, 0.048, 0.021, 0.028, 0.021],
  [0.06, 0.05, 0.016, 0.032, 0.016],
  [0.088, 0.052, 0.012, 0.03, 0.012],
  [0.108, 0.054, 0.009, 0.023, 0.009],
  [0.12, 0.055, 0.0065, 0.012, 0.006],
  [0.124, 0.055, 0.006, 0.004, 0.003],
];

// y, centre x (left arm), centre z, radius across (x), radius front-back (z)
const ARM: Table = [
  [0.395, 0.163, 0.012, 0.005, 0.01],
  [0.41, 0.162, 0.011, 0.009, 0.02],
  [0.44, 0.159, 0.008, 0.012, 0.025],
  [0.47, 0.156, 0.005, 0.013, 0.024],
  [0.49, 0.154, 0.003, 0.015, 0.02],
  [0.505, 0.152, 0.002, 0.017, 0.021],
  [0.59, 0.143, -0.008, 0.025, 0.027],
  [0.632, 0.138, -0.014, 0.024, 0.025],
  [0.71, 0.128, -0.012, 0.029, 0.031],
  [0.775, 0.118, -0.008, 0.034, 0.036],
  [0.808, 0.106, -0.006, 0.039, 0.04],
  [0.826, 0.1, -0.006, 0.033, 0.034],
  [0.838, 0.096, -0.006, 0.02, 0.021],
  [0.843, 0.095, -0.006, 0.006, 0.006],
];

const PITCH = 0.0105;

/* ───────────────────────── builder ───────────────────────── */

interface Ring {
  pts: number[];
  c: [number, number, number];
}

function superRing(seg: number, cx: number, y: number, cz: number, a: number, b: number, p: number): Ring {
  const pts: number[] = [];
  const e = 2 / p;
  for (let j = 0; j < seg; j++) {
    // j = 0 is the front centre; angle grows toward the subject's left (+x).
    const t = (j / seg) * Math.PI * 2;
    const s = Math.sin(t);
    const c = Math.cos(t);
    pts.push(cx + a * Math.sign(s) * Math.abs(s) ** e, y, cz + b * Math.sign(c) * Math.abs(c) ** e);
  }
  return { pts, c: [cx, y, cz] };
}

function ringsAlongY(y0: number, y1: number): number[] {
  const n = Math.max(2, Math.round((y1 - y0) / PITCH));
  return Array.from({ length: n + 1 }, (_, i) => y0 + ((y1 - y0) * i) / n);
}

function circumference(r: Ring): number {
  let c = 0;
  const p = r.pts;
  const n = p.length / 3;
  for (let j = 0; j < n; j++) {
    const k = ((j + 1) % n) * 3;
    c += Math.hypot(p[k] - p[j * 3], p[k + 2] - p[j * 3 + 2]);
  }
  return c;
}

const [tHx, tHz, tCz, tP] = columns(TORSO);
const [gShare] = columns(GIRTH_SHARE);
const WAIST_Y = 0.625;

function torsoRing(y: number, seg: number, s: number): Ring {
  const k = gShare(y) * (s - 1);
  const hx = tHx(y) * (1 + 0.85 * k);
  const hz = tHz(y) * (1 + 1.2 * k);
  // A larger belly pushes forward more than it widens.
  const cz = tCz(y) + (hz - tHz(y)) * 0.35 * smooth(0.55, 0.62, y) * (1 - smooth(0.7, 0.76, y));
  return superRing(seg, 0, y, cz, hx, hz, tP(y));
}

export const BASE_WHTR = circumference(torsoRing(WAIST_Y, 96, 1));

/** Girth multiplier that makes the drawn waist match a waist-to-height ratio. */
export function girthFor(whtr: number): number {
  const target = Math.min(0.75, Math.max(0.36, whtr));
  let lo = 0.6;
  let hi = 2.2;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (circumference(torsoRing(WAIST_Y, 96, mid)) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

const SYS_INDEX = Object.fromEntries(SYSTEM_IDS.map((s, i) => [s, i])) as Record<SystemId, number>;

export function buildModel(whtr: number = BASE_WHTR): Model {
  const s = girthFor(whtr);
  const parts: Array<{ name: PartName; rings: Ring[]; seg: number }> = [];

  // torso
  {
    const seg = 64;
    parts.push({ name: "torso", seg, rings: ringsAlongY(0.47, 0.848).map((y) => torsoRing(y, seg, s)) });
  }
  // neck
  {
    const seg = 32;
    const [hx, hz, cz] = columns(NECK);
    const k = 1 + 0.3 * (s - 1);
    parts.push({ name: "neck", seg, rings: ringsAlongY(0.846, 0.876).map((y) => superRing(seg, 0, y, cz(y), hx(y) * k, hz(y) * k, 2)) });
  }
  // head, with a nose
  {
    const seg = 48;
    const [hx, hz, cz, p] = columns(HEAD);
    const rings = ringsAlongY(0.866, 1.0).map((y) => {
      const r = superRing(seg, 0, y, cz(y), hx(y), hz(y), p(y));
      const ny = smooth(0.898, 0.908, y) * (1 - smooth(0.912, 0.936, y));
      if (ny > 0) {
        for (let j = 0; j < seg; j++) {
          const t = (j / seg) * Math.PI * 2;
          const a = Math.cos(t);
          if (a > 0.9) r.pts[j * 3 + 2] += 0.013 * ny * ((a - 0.9) / 0.1) ** 1.5;
        }
      }
      return r;
    });
    parts.push({ name: "head", seg, rings });
  }
  // legs
  for (const side of [1, -1] as const) {
    const seg = 40;
    const [cx, cz, rx, rz] = columns(LEG);
    const kTop = (y: number) => 1 + (0.15 + 0.25 * smooth(0.3, 0.46, y)) * (s - 1);
    parts.push({
      name: side > 0 ? "legL" : "legR",
      seg,
      rings: ringsAlongY(0.045, 0.5).map((y) => superRing(seg, side * cx(y), y, cz(y), rx(y) * kTop(y), rz(y) * kTop(y), 2)),
    });
  }
  // feet: rings run front to back
  for (const side of [1, -1] as const) {
    const seg = 24;
    const [cx, cy, hw, hh] = columns(FOOT);
    const zs = ringsAlongY(-0.036, 0.124);
    const rings: Ring[] = zs.map((z) => {
      const pts: number[] = [];
      for (let j = 0; j < seg; j++) {
        const t = (j / seg) * Math.PI * 2;
        // Flat sole: squash the lower half.
        const sy = Math.cos(t);
        const yy = cy(z) + hh(z) * (sy >= 0 ? sy : sy * 0.55 + Math.sign(sy) * 0.45 * Math.abs(sy) ** 4);
        // Keep the sole a hair above the floor plane so it never z-fights the ground ring.
        pts.push(side * cx(z) + hw(z) * Math.sin(t), Math.max(0.0005, yy), z);
      }
      return { pts, c: [side * cx(z), cy(z), z] };
    });
    parts.push({ name: side > 0 ? "footL" : "footR", seg, rings });
  }
  // arms: rings perpendicular to the arm
  for (const side of [1, -1] as const) {
    const seg = 24;
    const [cx, cz, rx, rz] = columns(ARM);
    const k = 1 + 0.25 * (s - 1);
    const ys = ringsAlongY(0.395, 0.843);
    const rings: Ring[] = ys.map((y) => {
      const e = 0.002;
      const tx = (cx(y + e) - cx(y - e)) / (2 * e);
      const tz = (cz(y + e) - cz(y - e)) / (2 * e);
      const tl = Math.hypot(tx, 1, tz);
      const T = [tx / tl, 1 / tl, tz / tl];
      // U: across the arm, close to x; W: front to back, close to z.
      let U = [1 - T[0] * T[0], -T[0] * T[1], -T[0] * T[2]];
      const ul = Math.hypot(U[0], U[1], U[2]);
      U = U.map((v) => v / ul);
      const W = [T[1] * U[2] - T[2] * U[1], T[2] * U[0] - T[0] * U[2], T[0] * U[1] - T[1] * U[0]];
      if (W[2] < 0) W.forEach((v, i) => (W[i] = -v));
      const c: [number, number, number] = [side * cx(y), y, cz(y)];
      const Us = [side * U[0], U[1], U[2]];
      const pts: number[] = [];
      for (let j = 0; j < seg; j++) {
        const t = (j / seg) * Math.PI * 2;
        const a = Math.sin(t) * rx(y) * k;
        const b = Math.cos(t) * rz(y) * k;
        pts.push(c[0] + Us[0] * a + W[0] * b, c[1] + Us[1] * a + W[1] * b, c[2] + Us[2] * a + W[2] * b);
      }
      return { pts, c };
    });
    parts.push({ name: side > 0 ? "armL" : "armR", seg, rings });
  }

  /* pack */
  const n = parts.reduce((a, p) => a + p.rings.length * p.seg, 0);
  const pos = new Float32Array(n * 3);
  const nrm = new Float32Array(n * 3);
  const sys = new Int8Array(n).fill(-1);
  const w = new Float32Array(n);
  const packed: Part[] = [];
  let off = 0;
  for (const p of parts) {
    const centers = new Float32Array(p.rings.length * 3);
    p.rings.forEach((r, i) => {
      pos.set(r.pts, (off + i * p.seg) * 3);
      centers.set(r.c, i * 3);
    });
    packed.push({ name: p.name, start: off, rings: p.rings.length, seg: p.seg, centers });
    off += p.rings.length * p.seg;
  }

  /* normals from the grid, pointing away from each ring's centre */
  for (const p of packed) {
    for (let i = 0; i < p.rings; i++) {
      const ia = Math.max(0, i - 1);
      const ib = Math.min(p.rings - 1, i + 1);
      for (let j = 0; j < p.seg; j++) {
        const v = (k: number, jj: number) => (p.start + k * p.seg + ((jj + p.seg) % p.seg)) * 3;
        const a = v(i, j - 1);
        const b = v(i, j + 1);
        const c = v(ia, j);
        const d = v(ib, j);
        const tx = pos[b] - pos[a];
        const ty = pos[b + 1] - pos[a + 1];
        const tz = pos[b + 2] - pos[a + 2];
        const ux = pos[d] - pos[c];
        const uy = pos[d + 1] - pos[c + 1];
        const uz = pos[d + 2] - pos[c + 2];
        let nx = ty * uz - tz * uy;
        let ny = tz * ux - tx * uz;
        let nz = tx * uy - ty * ux;
        const o = v(i, j);
        const ox = pos[o] - p.centers[i * 3];
        const oy = pos[o + 1] - p.centers[i * 3 + 1];
        const oz = pos[o + 2] - p.centers[i * 3 + 2];
        if (nx * ox + ny * oy + nz * oz < 0) {
          nx = -nx;
          ny = -ny;
          nz = -nz;
        }
        const l = Math.hypot(nx, ny, nz) || 1;
        nrm[o] = nx / l;
        nrm[o + 1] = ny / l;
        nrm[o + 2] = nz / l;
      }
    }
  }

  /* which system owns each vertex */
  const near = (x: number, y: number, z: number, cx: number, cy: number, cz: number, r0: number, r1: number) =>
    1 - smooth(r0, r1, Math.hypot(x - cx, y - cy, z - cz));
  for (const p of packed) {
    for (let k = p.start; k < p.start + p.rings * p.seg; k++) {
      const x = pos[k * 3];
      const y = pos[k * 3 + 1];
      const z = pos[k * 3 + 2];
      const ws: Partial<Record<SystemId, number>> = {};
      if (p.name === "head") {
        ws.learning = smooth(0.95, 0.972, y) * (1 - smooth(-0.02, -0.045, z));
        ws.sleep = near(x, y, z, 0, 0.93, -0.06, 0.02, 0.05);
        ws.mood = near(x, y, z, 0, 0.889, 0.05, 0.012, 0.03);
        ws.eyes = Math.max(near(x, y, z, 0.021, 0.929, 0.05, 0.009, 0.022), near(x, y, z, -0.021, 0.929, 0.05, 0.009, 0.022));
      } else if (p.name === "torso") {
        ws.heart = near(x, y, z, 0.032, 0.728, 0.066, 0.018, 0.05);
        ws.metabolism = 1 - smooth(0.03, 0.055, Math.abs(y - 0.615));
      } else if (p.name.startsWith("leg")) {
        ws.movement = 1 - smooth(0.43, 0.49, y);
      } else if (p.name.startsWith("foot")) {
        ws.movement = 1;
      } else if (p.name.startsWith("arm")) {
        ws.movement = 0.45 * (1 - smooth(0.76, 0.82, y));
      }
      let best: SystemId | null = null;
      let bw = 0.04;
      for (const [id, v] of Object.entries(ws) as Array<[SystemId, number]>) {
        if (v > bw) {
          best = id;
          bw = v;
        }
      }
      if (best) {
        sys[k] = SYS_INDEX[best];
        w[k] = bw;
      }
    }
  }

  /* anchors on the surface */
  const partOf = (name: PartName) => packed.find((p) => p.name === name)!;
  const surface = (name: PartName, y: number, deg: number): [number, number, number] => {
    const p = partOf(name);
    let ring = 0;
    let bd = Infinity;
    for (let i = 0; i < p.rings; i++) {
      const d = Math.abs(p.centers[i * 3 + 1] - y);
      if (d < bd) {
        bd = d;
        ring = i;
      }
    }
    const j = Math.round(((((deg % 360) + 360) % 360) / 360) * p.seg) % p.seg;
    const k = (p.start + ring * p.seg + j) * 3;
    return [pos[k] + nrm[k] * 0.003, pos[k + 1] + nrm[k + 1] * 0.003, pos[k + 2] + nrm[k + 2] * 0.003];
  };
  const anchors: Record<SystemId, [number, number, number]> = {
    learning: surface("head", 0.984, 0),
    mood: surface("head", 0.889, 0),
    sleep: surface("head", 0.935, 180),
    eyes: surface("head", 0.929, 26),
    heart: surface("torso", 0.728, 22),
    metabolism: surface("torso", 0.615, 0),
    movement: surface("legL", 0.285, 0),
  };

  /* eyes: small almonds on the face */
  const head = partOf("head");
  const features: Model["features"] = [];
  for (const side of [1, -1]) {
    const pts: number[] = [];
    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const ex = side * 0.021 + Math.cos(t) * 0.0085;
      const ey = 0.929 + Math.sin(t) * 0.0032 * (1 - 0.35 * Math.cos(t));
      // project onto the head surface along +z
      let ring = 0;
      let bd = Infinity;
      for (let r = 0; r < head.rings; r++) {
        const d = Math.abs(head.centers[r * 3 + 1] - ey);
        if (d < bd) {
          bd = d;
          ring = r;
        }
      }
      let bz = -1;
      let bx = Infinity;
      for (let j = 0; j < head.seg; j++) {
        const k = (head.start + ring * head.seg + j) * 3;
        if (pos[k + 2] <= 0) continue;
        const dx = Math.abs(pos[k] - ex);
        if (dx < bx) {
          bx = dx;
          bz = pos[k + 2];
        }
      }
      pts.push(ex, ey, bz + 0.0015);
    }
    features.push({ system: "eyes", pts: new Float32Array(pts) });
  }

  const torso = packed.findIndex((p) => p.name === "torso");
  const waistRing = Math.round((WAIST_Y - 0.47) / ((0.848 - 0.47) / (packed[torso].rings - 1)));

  return { n, pos, nrm, sys, w, parts: packed, whtr, scale: s, anchors, features, waistRing: { part: torso, ring: waistRing } };
}
