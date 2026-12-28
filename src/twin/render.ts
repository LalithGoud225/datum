import { SYSTEM_IDS, type Status, type SystemId } from "../lib/types";
import type { Model } from "./model";

/**
 * Draws the contour twin on a 2D canvas: orthographic projection, a small software depth
 * buffer for hidden-line removal, and batched strokes so ~8,000 segments draw in a few ms.
 */

export interface Camera {
  yaw: number;
  pitch: number;
}

/** Floor centre on screen and pixels per body height. */
export interface Frame {
  cx: number;
  cy: number;
  scale: number;
}

export interface TwinStyle {
  status: Record<SystemId, Status>;
  focus: SystemId | null;
  /** Height (0..1) of the scanning plane, or null. */
  scan: number | null;
  waistEstimated: boolean;
  hiddenLines: boolean;
}

export const INK = {
  base: [164, 179, 203] as const,
  cyan: [0, 232, 214] as const,
  amber: [242, 140, 56] as const,
  outline: [232, 237, 245] as const,
  signal: [30, 158, 191] as const,
  muted: [111, 120, 138] as const,
};

const rgba = (c: readonly number[], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
const mix = (a: readonly number[], b: readonly number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

export function tintFor(status: Status): { color: readonly number[]; strong: number; weak: number } | null {
  if (status === "ok") return { color: INK.cyan, strong: 0.55, weak: 0.3 };
  if (status === "drift") return { color: INK.amber, strong: 0.9, weak: 0.55 };
  if (status === "off") return { color: INK.amber, strong: 1, weak: 0.7 };
  return null;
}

const CELL = 2;

export class TwinRenderer {
  readonly sx: Float32Array;
  readonly sy: Float32Array;
  readonly dz: Float32Array;
  readonly nv: Float32Array;
  private depth = new Float32Array(0);
  private bw = 0;
  private bh = 0;
  private bx = 0;
  private by = 0;
  private batches: Float32Array[] = [];
  private counts: number[] = [];
  frame: Frame = { cx: 0, cy: 0, scale: 1 };
  cam: Camera = { yaw: 0, pitch: 0 };

  constructor(readonly model: Model) {
    this.sx = new Float32Array(model.n);
    this.sy = new Float32Array(model.n);
    this.dz = new Float32Array(model.n);
    this.nv = new Float32Array(model.n);
  }

  /** Model point to screen. Depth grows toward the viewer. */
  point(x: number, y: number, z: number): [number, number, number] {
    const { yaw, pitch } = this.cam;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const xr = x * cy + z * sy;
    const zr = -x * sy + z * cy;
    const Y = y * cp - zr * sp;
    return [this.frame.cx + xr * this.frame.scale, this.frame.cy - Y * this.frame.scale, y * sp + zr * cp];
  }

  project(cam: Camera, frame: Frame) {
    this.cam = cam;
    this.frame = frame;
    const { pos, nrm, n } = this.model;
    const cy = Math.cos(cam.yaw);
    const sy = Math.sin(cam.yaw);
    const cp = Math.cos(cam.pitch);
    const sp = Math.sin(cam.pitch);
    const vx = -sy * cp;
    const vy = sp;
    const vz = cy * cp;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let k = 0; k < n; k++) {
      const x = pos[k * 3];
      const y = pos[k * 3 + 1];
      const z = pos[k * 3 + 2];
      const xr = x * cy + z * sy;
      const zr = -x * sy + z * cy;
      const px = frame.cx + xr * frame.scale;
      const py = frame.cy - (y * cp - zr * sp) * frame.scale;
      this.sx[k] = px;
      this.sy[k] = py;
      this.dz[k] = y * sp + zr * cp;
      this.nv[k] = nrm[k * 3] * vx + nrm[k * 3 + 1] * vy + nrm[k * 3 + 2] * vz;
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    this.rasterize(minX - 4, minY - 4, maxX + 4, maxY + 4);
  }

  private rasterize(x0: number, y0: number, x1: number, y1: number) {
    this.bx = x0;
    this.by = y0;
    this.bw = Math.max(1, Math.ceil((x1 - x0) / CELL));
    this.bh = Math.max(1, Math.ceil((y1 - y0) / CELL));
    const size = this.bw * this.bh;
    if (this.depth.length < size) this.depth = new Float32Array(size);
    this.depth.fill(-Infinity, 0, size);
    const { parts } = this.model;
    const { sx, sy, dz, nv } = this;
    for (const p of parts) {
      for (let i = 0; i < p.rings - 1; i++) {
        const r0 = p.start + i * p.seg;
        const r1 = r0 + p.seg;
        for (let j = 0; j < p.seg; j++) {
          const j1 = (j + 1) % p.seg;
          const a = r0 + j;
          const b = r0 + j1;
          const c = r1 + j1;
          const d = r1 + j;
          if (nv[a] + nv[b] + nv[c] + nv[d] < -0.2) continue;
          this.tri(sx[a], sy[a], dz[a], sx[b], sy[b], dz[b], sx[c], sy[c], dz[c]);
          this.tri(sx[a], sy[a], dz[a], sx[c], sy[c], dz[c], sx[d], sy[d], dz[d]);
        }
      }
    }
  }

  private tri(ax: number, ay: number, ad: number, bx: number, by: number, bd: number, cx: number, cy: number, cd: number) {
    const ox = this.bx;
    const oy = this.by;
    const x0 = (ax - ox) / CELL;
    const y0 = (ay - oy) / CELL;
    const x1 = (bx - ox) / CELL;
    const y1 = (by - oy) / CELL;
    const x2 = (cx - ox) / CELL;
    const y2 = (cy - oy) / CELL;
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (area > -1e-6 && area < 1e-6) return;
    const inv = 1 / area;
    const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
    const maxX = Math.min(this.bw - 1, Math.ceil(Math.max(x0, x1, x2)));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
    const maxY = Math.min(this.bh - 1, Math.ceil(Math.max(y0, y1, y2)));
    const buf = this.depth;
    const bw = this.bw;
    for (let y = minY; y <= maxY; y++) {
      const py = y + 0.5;
      for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5;
        const w0 = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) * inv;
        const w1 = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) * inv;
        const w2 = 1 - w0 - w1;
        // A little slack closes hairline gaps between neighbouring triangles.
        if (w0 < -0.02 || w1 < -0.02 || w2 < -0.02) continue;
        const d = w0 * ad + w1 * bd + w2 * cd;
        const i = y * bw + x;
        if (d > buf[i]) buf[i] = d;
      }
    }
  }

  /** Is a screen point at this depth in front of everything drawn there? */
  visible(px: number, py: number, d: number, eps: number): boolean {
    const x = Math.floor((px - this.bx) / CELL);
    const y = Math.floor((py - this.by) / CELL);
    if (x < 0 || y < 0 || x >= this.bw || y >= this.bh) return true;
    return d >= this.depth[y * this.bw + x] - eps;
  }

  /* ───────────────────────── drawing ───────────────────────── */

  private batch(id: number) {
    if (!this.batches[id]) this.batches[id] = new Float32Array(this.model.n * 4 + 64);
    return this.batches[id];
  }

  private push(id: number, x1: number, y1: number, x2: number, y2: number) {
    const b = this.batch(id);
    let c = this.counts[id] ?? 0;
    if (c + 4 > b.length) return;
    b[c++] = x1;
    b[c++] = y1;
    b[c++] = x2;
    b[c++] = y2;
    this.counts[id] = c;
  }

  private flush(ctx: CanvasRenderingContext2D, id: number, stroke: string, width: number, dash: number[] = []) {
    const c = this.counts[id] ?? 0;
    if (!c) return;
    const b = this.batches[id];
    ctx.beginPath();
    let lx = NaN;
    let ly = NaN;
    for (let i = 0; i < c; i += 4) {
      if (Math.abs(b[i] - lx) > 0.01 || Math.abs(b[i + 1] - ly) > 0.01) ctx.moveTo(b[i], b[i + 1]);
      ctx.lineTo(b[i + 2], b[i + 3]);
      lx = b[i + 2];
      ly = b[i + 3];
    }
    ctx.setLineDash(dash);
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke();
    this.counts[id] = 0;
  }

  draw(ctx: CanvasRenderingContext2D, style: TwinStyle) {
    const { model, sx, sy, dz, nv } = this;
    const nSys = SYSTEM_IDS.length;
    // batch ids: 0 hidden, 1 base, 2 waist, 3.. tints (system * 2 + strength), then scan
    const TINT = 3;
    const SCAN = TINT + nSys * 2;
    const focusIdx = style.focus ? SYSTEM_IDS.indexOf(style.focus) : -1;
    const scanY = style.scan;
    const waistPart = model.parts[model.waistRing.part];
    const waistStart = waistPart.start + model.waistRing.ring * waistPart.seg;

    for (const p of model.parts) {
      const alongZ = p.name.startsWith("foot");
      for (let i = 0; i < p.rings; i++) {
        const r0 = p.start + i * p.seg;
        const ringY = p.centers[i * 3 + 1];
        const scanW = scanY === null || alongZ ? 0 : Math.exp(-(((ringY - scanY) / 0.014) ** 2));
        for (let j = 0; j < p.seg; j++) {
          const a = r0 + j;
          const b = r0 + ((j + 1) % p.seg);
          const mx = (sx[a] + sx[b]) / 2;
          const my = (sy[a] + sy[b]) / 2;
          const md = (dz[a] + dz[b]) / 2;
          const mn = (nv[a] + nv[b]) / 2;
          const eps = 0.006 + 0.03 * (1 - Math.min(1, Math.max(0, mn))) ** 2;
          const vis = mn > -0.3 && this.visible(mx, my, md, eps);
          if (!vis) {
            if (style.hiddenLines && (j & 1) === 0) this.push(0, sx[a], sy[a], sx[b], sy[b]);
            continue;
          }
          let id = 1;
          if (r0 === waistStart) id = 2;
          const s = model.sys[a];
          if (s >= 0 && id === 1) {
            const st = style.status[SYSTEM_IDS[s]];
            if (st !== "unknown") id = TINT + s * 2 + (model.w[a] > 0.55 ? 1 : 0);
          }
          this.push(id, sx[a], sy[a], sx[b], sy[b]);
          if (scanW > 0.04) this.push(SCAN, sx[a], sy[a], sx[b], sy[b]);
        }
      }
    }

    const dim = focusIdx >= 0 ? 0.45 : 1;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    this.flush(ctx, 0, rgba(INK.signal, 0.16 * dim), 0.8, [1.5, 3]);
    this.flush(ctx, 1, rgba(INK.base, 0.5 * dim), 0.9);
    this.flush(ctx, 2, rgba(INK.outline, 0.75 * dim), 1.3, style.waistEstimated ? [5, 3] : []);
    for (let s = 0; s < nSys; s++) {
      const t = tintFor(style.status[SYSTEM_IDS[s]]);
      if (!t) {
        this.counts[TINT + s * 2] = 0;
        this.counts[TINT + s * 2 + 1] = 0;
        continue;
      }
      const isFocus = s === focusIdx;
      const k = isFocus ? 1 : dim;
      for (const strong of [0, 1]) {
        const amt = strong ? t.strong : t.weak;
        const c = mix(INK.base, t.color, isFocus ? Math.min(1, amt + 0.2) : amt);
        this.flush(ctx, TINT + s * 2 + strong, rgba(c, (0.55 + 0.4 * amt) * k), isFocus ? 1.5 : strong ? 1.15 : 1);
      }
    }
    if (scanY !== null) this.flush(ctx, SCAN, rgba(INK.cyan, 0.5), 1.4);

    this.drawOutline(ctx, dim);
    this.drawFeatures(ctx, style, focusIdx);
  }

  /** Silhouette: where each ring turns away from the viewer. */
  private drawOutline(ctx: CanvasRenderingContext2D, dim: number) {
    const { model, sx, sy, dz, nv } = this;
    const OUT = 30;
    for (const p of model.parts) {
      let prev: number[] = [];
      for (let i = 0; i < p.rings; i++) {
        const r0 = p.start + i * p.seg;
        const cur: number[] = [];
        for (let j = 0; j < p.seg; j++) {
          const a = r0 + j;
          const b = r0 + ((j + 1) % p.seg);
          if ((nv[a] >= 0) === (nv[b] >= 0)) continue;
          const t = nv[a] / (nv[a] - nv[b]);
          cur.push(sx[a] + (sx[b] - sx[a]) * t, sy[a] + (sy[b] - sy[a]) * t, dz[a] + (dz[b] - dz[a]) * t);
        }
        const gap = Math.max(6, this.frame.scale * 0.03);
        for (let c = 0; c < cur.length; c += 3) {
          let best = -1;
          let bd = gap;
          for (let q = 0; q < prev.length; q += 3) {
            const dd = Math.hypot(cur[c] - prev[q], cur[c + 1] - prev[q + 1]);
            if (dd < bd) {
              bd = dd;
              best = q;
            }
          }
          if (best < 0) continue;
          const mx = (cur[c] + prev[best]) / 2;
          const my = (cur[c + 1] + prev[best + 1]) / 2;
          const md = (cur[c + 2] + prev[best + 2]) / 2;
          if (this.visible(mx, my, md, 0.035)) this.push(OUT, prev[best], prev[best + 1], cur[c], cur[c + 1]);
        }
        prev = cur;
      }
    }
    this.flush(ctx, OUT, rgba(INK.outline, 0.88 * dim), 1.5);
  }

  private drawFeatures(ctx: CanvasRenderingContext2D, style: TwinStyle, focusIdx: number) {
    const FEAT = 31;
    for (const f of this.model.features) {
      for (let i = 0; i < f.pts.length - 3; i += 3) {
        const a = this.point(f.pts[i], f.pts[i + 1], f.pts[i + 2]);
        const b = this.point(f.pts[i + 3], f.pts[i + 4], f.pts[i + 5]);
        if (this.visible((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 0.012)) this.push(FEAT, a[0], a[1], b[0], b[1]);
      }
    }
    const t = tintFor(style.status.eyes);
    const focus = focusIdx === SYSTEM_IDS.indexOf("eyes");
    const color = t ? mix(INK.outline, t.color, 0.85) : INK.outline;
    this.flush(ctx, FEAT, rgba(color, focusIdx >= 0 && !focus ? 0.45 : 0.95), focus ? 1.6 : 1.2);
  }

  /** Outline only, for an earlier revision drawn underneath. */
  drawGhost(ctx: CanvasRenderingContext2D, ghost: TwinRenderer) {
    const GH = 32;
    const { model, sx, sy, nv } = ghost;
    for (const p of model.parts) {
      let prev: number[] = [];
      for (let i = 0; i < p.rings; i++) {
        const r0 = p.start + i * p.seg;
        const cur: number[] = [];
        for (let j = 0; j < p.seg; j++) {
          const a = r0 + j;
          const b = r0 + ((j + 1) % p.seg);
          if ((nv[a] >= 0) === (nv[b] >= 0)) continue;
          const t = nv[a] / (nv[a] - nv[b]);
          cur.push(sx[a] + (sx[b] - sx[a]) * t, sy[a] + (sy[b] - sy[a]) * t);
        }
        for (let c = 0; c < cur.length; c += 2) {
          let best = -1;
          let bd = Math.max(6, ghost.frame.scale * 0.03);
          for (let q = 0; q < prev.length; q += 2) {
            const dd = Math.hypot(cur[c] - prev[q], cur[c + 1] - prev[q + 1]);
            if (dd < bd) {
              bd = dd;
              best = q;
            }
          }
          if (best >= 0) this.push(GH, prev[best], prev[best + 1], cur[c], cur[c + 1]);
        }
        prev = cur;
      }
    }
    this.flush(ctx, GH, rgba(INK.amber, 0.45), 1, [4, 4]);
  }
}

/* ───────────────────────── drawing furniture ───────────────────────── */

export function drawCentreLine(ctx: CanvasRenderingContext2D, r: TwinRenderer) {
  const top = r.point(0, 1.05, 0);
  const bottom = r.point(0, -0.03, 0);
  ctx.setLineDash([16, 4, 3, 4]);
  ctx.lineWidth = 1;
  ctx.strokeStyle = rgba(INK.signal, 0.55);
  ctx.beginPath();
  ctx.moveTo(top[0], top[1]);
  ctx.lineTo(bottom[0], bottom[1]);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** A rotary table under the feet, graduated in degrees, so rotation reads like a measurement. */
export function drawTurntable(ctx: CanvasRenderingContext2D, r: TwinRenderer, font: string) {
  const R = 0.21;
  ctx.lineWidth = 1;
  ctx.setLineDash([]);
  const ring = (radius: number, alpha: number) => {
    ctx.beginPath();
    let pen = false;
    for (let i = 0; i <= 120; i++) {
      const a = (i / 120) * Math.PI * 2;
      const p = r.point(radius * Math.sin(a), 0, radius * Math.cos(a));
      if (!r.visible(p[0], p[1], p[2], 0.004)) {
        pen = false;
        continue;
      }
      if (pen) ctx.lineTo(p[0], p[1]);
      else ctx.moveTo(p[0], p[1]);
      pen = true;
    }
    ctx.strokeStyle = rgba(INK.signal, alpha);
    ctx.stroke();
  };
  ring(R, 0.6);
  ring(R * 0.62, 0.25);
  ctx.beginPath();
  for (let deg = 0; deg < 360; deg += 5) {
    const a = (deg * Math.PI) / 180;
    const len = deg % 90 === 0 ? 0.03 : deg % 15 === 0 ? 0.016 : 0.008;
    const p0 = r.point(R * Math.sin(a), 0, R * Math.cos(a));
    const p1 = r.point((R + len) * Math.sin(a), 0, (R + len) * Math.cos(a));
    if (!r.visible(p0[0], p0[1], p0[2], 0.004)) continue;
    ctx.moveTo(p0[0], p0[1]);
    ctx.lineTo(p1[0], p1[1]);
  }
  ctx.strokeStyle = rgba(INK.signal, 0.75);
  ctx.stroke();
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const deg of [0, 90, 180, 270]) {
    const a = (deg * Math.PI) / 180;
    const p = r.point((R + 0.07) * Math.sin(a), 0, (R + 0.07) * Math.cos(a));
    // Labels on the far side of the table fade, so they never sit on top of the feet.
    const front = Math.cos(a - -r.cam.yaw);
    if (front < -0.35) continue;
    ctx.fillStyle = rgba(INK.base, 0.45 + 0.45 * Math.max(0, front));
    ctx.fillText(`${deg}°`, p[0], p[1]);
  }
}

export function drawGround(ctx: CanvasRenderingContext2D, r: TwinRenderer, halfWidth = 0.26) {
  const a = r.point(-halfWidth, 0, 0);
  const b = r.point(halfWidth, 0, 0);
  ctx.setLineDash([]);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = rgba(INK.base, 0.8);
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.strokeStyle = rgba(INK.signal, 0.6);
  ctx.beginPath();
  for (let x = a[0] + 4; x < b[0]; x += 8) {
    ctx.moveTo(x, a[1] + 1);
    ctx.lineTo(x - 7, a[1] + 8);
  }
  ctx.stroke();
}

function arrow(ctx: CanvasRenderingContext2D, x: number, y: number, dir: 1 | -1) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - 3, y + dir * 9);
  ctx.lineTo(x + 3, y + dir * 9);
  ctx.closePath();
  ctx.fill();
}

/** Height dimension: extension lines, arrowheads and the value in millimetres. */
export function drawHeightDimension(ctx: CanvasRenderingContext2D, r: TwinRenderer, label: string, font: string, offset = 0.3) {
  const top = r.point(0, 1, 0);
  const bottom = r.point(0, 0, 0);
  const x = r.frame.cx + offset * r.frame.scale;
  const crownX = r.frame.cx + 0.04 * r.frame.scale;
  ctx.setLineDash([]);
  ctx.lineWidth = 1;
  ctx.strokeStyle = rgba(INK.base, 0.7);
  ctx.fillStyle = rgba(INK.base, 0.9);
  ctx.beginPath();
  ctx.moveTo(crownX, top[1]);
  ctx.lineTo(x + 8, top[1]);
  ctx.moveTo(r.frame.cx + 0.12 * r.frame.scale, bottom[1]);
  ctx.lineTo(x + 8, bottom[1]);
  ctx.stroke();
  ctx.font = font;
  const tw = ctx.measureText(label).width;
  const mid = (top[1] + bottom[1]) / 2;
  ctx.beginPath();
  ctx.moveTo(x, top[1]);
  ctx.lineTo(x, mid - tw / 2 - 8);
  ctx.moveTo(x, mid + tw / 2 + 8);
  ctx.lineTo(x, bottom[1]);
  ctx.stroke();
  arrow(ctx, x, top[1], 1);
  arrow(ctx, x, bottom[1], -1);
  ctx.save();
  ctx.translate(x, mid);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 0, 0);
  ctx.restore();
}

export function drawScanPlane(ctx: CanvasRenderingContext2D, r: TwinRenderer, y: number) {
  const a = r.point(-0.34, y, 0);
  const b = r.point(0.34, y, 0);
  ctx.setLineDash([2, 5]);
  ctx.lineWidth = 1;
  ctx.strokeStyle = rgba(INK.cyan, 0.32);
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
  ctx.setLineDash([]);
}
