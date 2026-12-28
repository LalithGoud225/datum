import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { SYSTEMS, STATUS_LABEL, balloon } from "../lib/systems";
import { SYSTEM_IDS, type Status, type SystemId } from "../lib/types";
import { BASE_WHTR, buildModel } from "./model";
import { INK, TwinRenderer, drawCentreLine, drawGround, drawHeightDimension, drawScanPlane, drawTurntable, tintFor, type Camera, type Frame } from "./render";

export interface TwinSystem {
  id: SystemId;
  status: Status;
  score: number | null;
  delta: number | null;
}

export interface TwinTitle {
  subject: string;
  rev: string;
  date: string;
}

export interface TwinProps {
  systems: TwinSystem[];
  whtr?: number;
  whtrEstimated?: boolean;
  ghostWhtr?: number;
  heightMm?: number;
  mode?: "orbit" | "elevation";
  onModeChange?: (m: "orbit" | "elevation") => void;
  callouts?: boolean;
  focus?: SystemId | null;
  onOpen?: (id: SystemId) => void;
  title?: TwinTitle | null;
  label: string;
}

const PITCH = 0.17;
const SWAY = 0.5;
const PERIOD = 19000;
const SCAN_PERIOD = 7500;
const LEFT: SystemId[] = ["learning", "sleep", "mood"];
const RIGHT: SystemId[] = ["eyes", "heart", "metabolism", "movement"];
const CALLOUT_W = 208;
const CALLOUT_H = 66;
const BALLOON = 30;

const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const MONO = (px: number) => `400 ${px}px "JetBrains Mono", ui-monospace, monospace`;
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

interface Slot {
  id: SystemId;
  side: "left" | "right";
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Layout {
  w: number;
  h: number;
  frame: Frame;
  frames2?: [Frame, Frame];
  compact: boolean;
  slots: Slot[];
}

function stack(slots: Slot[], gap: number, lo: number, hi: number) {
  slots.sort((a, b) => a.y - b.y);
  for (let i = 0; i < slots.length; i++) slots[i].y = Math.max(slots[i].y, lo, i ? slots[i - 1].y + gap : lo);
  for (let i = slots.length - 1; i >= 0; i--) slots[i].y = Math.min(slots[i].y, i === slots.length - 1 ? hi : slots[i + 1].y - gap);
  for (let i = 0; i < slots.length; i++) slots[i].y = Math.max(slots[i].y, lo + i * gap);
}

function computeLayout(w: number, h: number, mode: "orbit" | "elevation", callouts: boolean, renderer: TwinRenderer, hasTitle: boolean): Layout {
  const compact = w < 760;
  if (mode === "elevation") {
    const scale = Math.max(120, Math.min(h - 120, w / (compact ? 1.25 : 1.45)));
    const floor = h - 70;
    return {
      w,
      h,
      compact,
      slots: [],
      frame: { cx: w * 0.32, cy: floor, scale },
      frames2: [
        { cx: w * (compact ? 0.3 : 0.28), cy: floor, scale },
        { cx: w * (compact ? 0.74 : 0.62), cy: floor, scale },
      ],
    };
  }
  const side = callouts ? (compact ? BALLOON + 28 : CALLOUT_W + 40) : 24;
  const usable = w - 2 * side;
  const bottom = compact ? 64 : 92;
  const scale = Math.max(140, Math.min(h - bottom - 44, usable / (compact ? 0.44 : 0.56)));
  const frame: Frame = { cx: w / 2, cy: h - bottom, scale };
  const slots: Slot[] = [];
  if (callouts) {
    renderer.project({ yaw: 0, pitch: PITCH }, frame);
    const sw = compact ? BALLOON : CALLOUT_W;
    const sh = compact ? BALLOON : CALLOUT_H;
    const gap = sh + (compact ? 8 : 10);
    const model = renderer.model;
    const place = (ids: SystemId[], s: "left" | "right") => {
      const list = ids.map((id) => {
        const a = model.anchors[id];
        const p = renderer.point(a[0], a[1], a[2]);
        return { id, side: s, x: s === "left" ? 12 : w - 12 - sw, y: p[1] - sh / 2, w: sw, h: sh };
      });
      const hi = h - sh - (s === "right" && hasTitle && !compact ? 132 : 14);
      stack(list, gap, 12, hi);
      slots.push(...list);
    };
    place(LEFT, "left");
    place(RIGHT, "right");
  }
  return { w, h, frame, compact, slots };
}

function Mark({ status }: { status: Status }) {
  return <span className={`mark mark-${status}`} aria-hidden="true" />;
}

export function fmtDelta(d: number | null | undefined): string {
  if (d === null || d === undefined || d === 0) return d === 0 ? "±0" : "";
  return d > 0 ? `▲${d}` : `▼${-d}`;
}

export default function Twin(props: TwinProps) {
  const {
    systems,
    whtr = BASE_WHTR,
    whtrEstimated = true,
    ghostWhtr,
    heightMm,
    mode = "orbit",
    onModeChange,
    callouts = true,
    focus: focusProp = null,
    onOpen,
    title,
    label,
  } = props;
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [hover, setHover] = useState<SystemId | null>(null);
  const focus = hover ?? focusProp;

  const model = useMemo(() => buildModel(whtr), [whtr]);
  const renderer = useMemo(() => new TwinRenderer(model), [model]);
  const ghost = useMemo(() => {
    if (ghostWhtr === undefined || Math.abs(ghostWhtr - whtr) < 0.006) return null;
    return new TwinRenderer(buildModel(ghostWhtr));
  }, [ghostWhtr, whtr]);

  const status = useMemo(() => {
    const s = Object.fromEntries(SYSTEM_IDS.map((id) => [id, "unknown"])) as Record<SystemId, Status>;
    for (const x of systems) s[x.id] = x.status;
    return s;
  }, [systems]);

  const layout = useMemo(
    () => (size.w ? computeLayout(size.w, size.h, mode, callouts, renderer, !!title) : null),
    [size.w, size.h, mode, callouts, renderer, title],
  );

  // live values for the animation loop
  const live = useRef({ status, focus, layout, mode, heightMm, whtrEstimated, ghost, renderer });
  live.current = { status, focus, layout, mode, heightMm, whtrEstimated, ghost, renderer };
  const cam = useRef({ yaw: -0.35, pitch: PITCH, vel: 0, dragging: false, lastX: 0, lastY: 0, idleAt: 0, t0: 0, swayPhase: 0 });
  const invalidate = useRef<() => void>(() => {});

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const r = e.contentRect;
      setSize({ w: Math.round(r.width), h: Math.round(r.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv || !layout) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(layout.w * dpr);
    cv.height = Math.round(layout.h * dpr);
    cv.style.width = `${layout.w}px`;
    cv.style.height = `${layout.h}px`;

    const still = reducedMotion();
    let raf = 0;
    let visible = true;
    let pending = false;
    const c = cam.current;
    if (!c.t0) c.t0 = performance.now();

    const draw = (now: number) => {
      pending = false;
      const L = live.current;
      if (!L.layout) return;
      const { w, h } = L.layout;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const animate = !still && L.mode === "orbit";
      const r = L.renderer;

      if (L.mode === "elevation" && L.layout.frames2) {
        const views: Array<[Camera, Frame, string]> = [
          [{ yaw: 0, pitch: 0 }, L.layout.frames2[0], "VIEW A · FRONT"],
          [{ yaw: -Math.PI / 2, pitch: 0 }, L.layout.frames2[1], "VIEW B · RIGHT SIDE"],
        ];
        views.forEach(([camera, frame, caption], i) => {
          r.project(camera, frame);
          if (L.ghost) {
            L.ghost.project(camera, frame);
            r.drawGhost(ctx, L.ghost);
          }
          drawGround(ctx, r, i ? 0.16 : 0.24);
          drawCentreLine(ctx, r);
          r.draw(ctx, { status: L.status, focus: L.focus, scan: null, waistEstimated: L.whtrEstimated, hiddenLines: true });
          if (i === 0 && L.heightMm) drawHeightDimension(ctx, r, fmtMm(L.heightMm), MONO(12), 0.27);
          ctx.font = MONO(12);
          ctx.fillStyle = `rgba(${INK.base.join(",")},0.95)`;
          ctx.textAlign = "center";
          ctx.textBaseline = "top";
          ctx.fillText(caption, frame.cx, frame.cy + 18);
        });
        return;
      }

      // camera
      const target = L.focus ? L.renderer.model.anchors[L.focus] : null;
      const t = now - c.t0;
      if (!c.dragging) {
        if (Math.abs(c.vel) > 0.0004) {
          c.yaw += c.vel;
          c.vel *= 0.93;
        } else if (target) {
          const want = Math.atan2(-target[0], target[2]);
          c.yaw += wrapAngle(want - c.yaw) * 0.09;
          c.pitch += (PITCH - c.pitch) * 0.08;
        } else if (animate && now - c.idleAt > 2600) {
          const sway = Math.sin((t / PERIOD) * Math.PI * 2 + c.swayPhase) * SWAY;
          c.yaw += wrapAngle(sway - c.yaw) * 0.025;
          c.pitch += (PITCH - c.pitch) * 0.03;
        }
      }
      r.project({ yaw: c.yaw, pitch: c.pitch }, L.layout.frame);
      if (L.ghost) {
        L.ghost.project({ yaw: c.yaw, pitch: c.pitch }, L.layout.frame);
        r.drawGhost(ctx, L.ghost);
      }
      drawTurntable(ctx, r, MONO(12));
      drawCentreLine(ctx, r);
      const scanY = animate ? ((t % SCAN_PERIOD) / SCAN_PERIOD) * 1.16 - 0.08 : null;
      r.draw(ctx, { status: L.status, focus: L.focus, scan: scanY, waistEstimated: L.whtrEstimated, hiddenLines: true });
      if (scanY !== null) drawScanPlane(ctx, r, scanY);
      if (L.heightMm && !L.layout.compact) drawHeightDimension(ctx, r, fmtMm(L.heightMm), MONO(12), 0.3);
      drawLeaders(ctx, r, L.layout, L.status, L.focus);

      if (animate && visible) schedule();
    };
    const schedule = () => {
      if (pending) return;
      pending = true;
      raf = requestAnimationFrame(draw);
    };
    invalidate.current = schedule;

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) schedule();
    });
    io.observe(cv);
    const onVis = () => {
      visible = document.visibilityState === "visible";
      if (visible) schedule();
    };
    document.addEventListener("visibilitychange", onVis);
    schedule();
    void document.fonts?.ready.then(schedule);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      invalidate.current = () => {};
    };
  }, [layout]);

  // redraw when anything visual changes
  useEffect(() => invalidate.current(), [status, focus, mode, heightMm, whtrEstimated, ghost, renderer]);

  const onPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (mode !== "orbit") return;
    const c = cam.current;
    c.dragging = true;
    c.lastX = e.clientX;
    c.lastY = e.clientY;
    c.vel = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const c = cam.current;
    if (!c.dragging) return;
    const dx = e.clientX - c.lastX;
    const dy = e.clientY - c.lastY;
    c.lastX = e.clientX;
    c.lastY = e.clientY;
    c.yaw += dx * 0.011;
    c.vel = dx * 0.011;
    c.pitch = Math.min(0.5, Math.max(-0.08, c.pitch + dy * 0.004));
    invalidate.current();
  };
  const onPointerUp = () => {
    const c = cam.current;
    if (!c.dragging) return;
    c.dragging = false;
    c.idleAt = performance.now();
    // Resume the sway from wherever the drag left the drawing.
    const t = performance.now() - c.t0;
    const base = Math.asin(Math.max(-1, Math.min(1, wrapAngle(c.yaw) / SWAY)));
    if (Math.abs(wrapAngle(c.yaw)) <= SWAY) c.swayPhase = base - (t / PERIOD) * Math.PI * 2;
    invalidate.current();
    if (reducedMotion()) c.vel = 0;
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (mode !== "orbit") return;
    const c = cam.current;
    const step = Math.PI / 12;
    if (e.key === "ArrowLeft") c.yaw -= step;
    else if (e.key === "ArrowRight") c.yaw += step;
    else if (e.key === "ArrowUp") c.pitch = Math.min(0.5, c.pitch + 0.06);
    else if (e.key === "ArrowDown") c.pitch = Math.max(-0.08, c.pitch - 0.06);
    else if (e.key === "Home") {
      c.yaw = 0;
      c.pitch = PITCH;
    } else return;
    e.preventDefault();
    c.vel = 0;
    c.idleAt = performance.now() + 4000;
    invalidate.current();
  };

  const byId = Object.fromEntries(systems.map((s) => [s.id, s])) as Partial<Record<SystemId, TwinSystem>>;

  return (
    <figure className={`twin ${layout?.compact ? "is-compact" : ""}`} aria-label={label}>
      <div ref={wrap} className="twin-stage" tabIndex={mode === "orbit" ? 0 : -1} onKeyDown={onKey} aria-label="Drawing view. Use the arrow keys to rotate, Home to face front.">
        <canvas
          ref={canvas}
          aria-hidden="true"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className={mode === "orbit" ? "is-orbit" : ""}
        />
        {layout?.slots.map((s) => {
          const sys = byId[s.id];
          const st = sys?.status ?? "unknown";
          const def = SYSTEMS[s.id];
          const text = `${balloon(s.id)} ${def.name}: ${sys?.score ?? "no score"}, ${STATUS_LABEL[st]}`;
          return (
            <button
              key={s.id}
              type="button"
              className={`callout callout-${st} ${focus === s.id ? "is-focus" : ""} ${layout.compact ? "is-balloon" : ""}`}
              style={{ left: s.x, top: s.y, width: s.w, height: s.h }}
              onMouseEnter={() => setHover(s.id)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(s.id)}
              onBlur={() => setHover(null)}
              onClick={() => onOpen?.(s.id)}
              aria-label={layout.compact ? `${text}. Open ${def.name}.` : undefined}
            >
              {layout.compact ? (
                <span className="balloon-n">{balloon(s.id)}</span>
              ) : (
                <>
                  <span className="callout-head">
                    <span className="callout-n">{balloon(s.id)}</span> {def.name}
                  </span>
                  <span className="callout-score">
                    <b>{sys?.score ?? <span aria-label="no score">—</span>}</b>
                    {sys?.delta ? (
                      <>
                        <small aria-hidden="true">{fmtDelta(sys.delta)}</small>
                        <span className="sr-only">
                          , {sys.delta > 0 ? "up" : "down"} {Math.abs(sys.delta)} on last week,
                        </span>
                      </>
                    ) : null}
                  </span>
                  <span className="callout-status">
                    <Mark status={st} /> {STATUS_LABEL[st]}
                  </span>
                </>
              )}
            </button>
          );
        })}
        {title && layout && !layout.compact && <TitleBlock title={title} />}
        {onModeChange && !layout?.compact && <ViewTools mode={mode} onChange={onModeChange} />}
      </div>
      {layout?.compact && (title || onModeChange) && (
        <div className="twin-strip">
          <p>{title ? `DATUM · REV ${title.rev} · ${title.date} · NTS` : "DATUM · NTS"}</p>
          {onModeChange && <ViewTools mode={mode} onChange={onModeChange} />}
        </div>
      )}
    </figure>
  );
}

function ViewTools({ mode, onChange }: { mode: "orbit" | "elevation"; onChange: (m: "orbit" | "elevation") => void }) {
  return (
    <div className="twin-tools" role="group" aria-label="Drawing view">
      <button type="button" className="chip" aria-pressed={mode === "orbit"} onClick={() => onChange("orbit")}>
        Orbit
      </button>
      <button type="button" className="chip" aria-pressed={mode === "elevation"} onClick={() => onChange("elevation")}>
        Elevation
      </button>
    </div>
  );
}

function fmtMm(mm: number) {
  return `${Math.round(mm).toLocaleString("en-US").replace(/,/g, " ")}`;
}

function drawLeaders(ctx: CanvasRenderingContext2D, r: TwinRenderer, layout: Layout, status: Record<SystemId, Status>, focus: SystemId | null) {
  for (const s of layout.slots) {
    const a = r.model.anchors[s.id];
    const p = r.point(a[0], a[1], a[2]);
    const seen = r.visible(p[0], p[1], p[2], 0.012);
    const cx = s.side === "left" ? s.x + s.w : s.x;
    const cy = s.y + s.h / 2;
    const sx = s.side === "left" ? cx + 18 : cx - 18;
    const t = tintFor(status[s.id]);
    const isFocus = focus === s.id;
    const dim = focus && !isFocus ? 0.4 : 1;
    const color = isFocus && t ? t.color : INK.base;
    ctx.strokeStyle = `rgba(${color.join(",")},${(isFocus ? 0.95 : 0.55) * dim})`;
    ctx.lineWidth = isFocus ? 1.4 : 1;
    ctx.setLineDash(seen ? [] : [3, 3]);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(sx, cy);
    ctx.lineTo(p[0], p[1]);
    ctx.stroke();
    ctx.setLineDash([]);
    // dot with a 2px surface ring
    ctx.fillStyle = "#0E1D39";
    ctx.beginPath();
    ctx.arc(p[0], p[1], 5, 0, Math.PI * 2);
    ctx.fill();
    const dot = t ? t.color : INK.base;
    ctx.beginPath();
    ctx.arc(p[0], p[1], 3, 0, Math.PI * 2);
    if (seen) {
      ctx.fillStyle = `rgba(${dot.join(",")},${dim})`;
      ctx.fill();
    } else {
      ctx.strokeStyle = `rgba(${dot.join(",")},${0.9 * dim})`;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
}

function ProjectionSymbol() {
  // Third-angle projection symbol (ASME Y14.3): a truncated cone seen end-on and from the side.
  return (
    <svg viewBox="0 0 54 24" width="54" height="24" aria-hidden="true" className="proj">
      <g fill="none" stroke="currentColor" strokeWidth="1">
        <path d="M2 2 L24 7 L24 17 L2 22 Z" />
        <circle cx="42" cy="12" r="10" />
        <circle cx="42" cy="12" r="5" />
        <path d="M0 12 H26 M30 12 H54 M42 0 V24" strokeDasharray="5 2 1 2" opacity="0.7" />
      </g>
    </svg>
  );
}

function TitleBlock({ title }: { title: TwinTitle }) {
  return (
    <div className="titleblock" aria-label="Title block">
      <div className="tb-brand">
        <svg viewBox="0 0 24 30" width="20" height="25" aria-hidden="true">
          <rect x="2" y="1" width="20" height="17" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <text x="12" y="14" textAnchor="middle" fontSize="12" fontFamily="JetBrains Mono, monospace" fill="currentColor">
            A
          </text>
          <path d="M12 18 V23 M6 29 L12 23 L18 29 Z" stroke="currentColor" strokeWidth="1.5" fill="currentColor" />
        </svg>
        <span>
          <b>DATUM</b>
          <small>{title.subject}</small>
        </span>
      </div>
      <dl>
        <div>
          <dt>REV</dt>
          <dd>{title.rev}</dd>
        </div>
        <div>
          <dt>DATE</dt>
          <dd>{title.date}</dd>
        </div>
        <div>
          <dt>SCALE</dt>
          <dd>NTS</dd>
        </div>
        <div>
          <dt>UNITS</dt>
          <dd>MM</dd>
        </div>
        <div className="tb-proj">
          <ProjectionSymbol />
        </div>
      </dl>
    </div>
  );
}
