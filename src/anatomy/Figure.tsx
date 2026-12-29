import { memo, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BODY, CLIPS, EAR, FIGURE, HEAD, SURFACE, type FigPart, type SysKey } from "./figure";
import type { Pt } from "./geom";

/** A region of the figure to frame: x, y, width, height in figure units. */
export type Box = readonly [number, number, number, number];

export interface FigureLabel {
  id: string;
  n: number;
  text: string;
}

export interface Camera {
  s: number;
  tx: number;
  ty: number;
}

interface Props {
  /** Active system, or "all" for the overview of the main organs. */
  sys: SysKey | "all";
  box: Box;
  sex: "female" | "male";
  sel?: string | null;
  onSelect?: (id: string) => void;
  /** Parts to name in the side columns (wide layout only). */
  labels?: FigureLabel[];
  /** Extra drawing in figure units, above the parts. */
  overlay?: ReactNode;
  /** Draw only these parts (and the outline), whatever the system. */
  only?: readonly string[];
  /** Extra classes per part, e.g. to fade or mark parts on a plate. */
  partClass?: (id: string) => string | undefined;
  /** Accessible name for the drawing. */
  title: string;
  desc?: string;
  /** Height of the drawing in px: [narrow, wide]. */
  height?: readonly [number, number];
  /** Never show label columns. */
  compact?: boolean;
  className?: string;
  /** Hide the body outline. */
  bare?: boolean;
}

const COL_MIN = 640;

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState<[number, number]>([0, 0]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize([el.clientWidth, el.clientHeight]);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

export function inSystem(p: FigPart, sys: SysKey | "all"): boolean {
  if (sys === "all") return !!p.ov;
  return p.sys === sys || !!p.also?.includes(sys);
}

/** Leader-line anchor for a part, on the side its label sits. */
function anchorFor(p: FigPart, side: "l" | "r"): Pt {
  const [x, y] = p.at;
  if (!p.mirror) return p.at;
  return side === "l" ? [-Math.abs(x), y] : [Math.abs(x), y];
}

interface Placed {
  id: string;
  n: number;
  text: string;
  side: "l" | "r";
  y: number;
  ax: number;
  ay: number;
}

/** Parts this close to the midline (figure units) may be labelled on either side. */
const MIDLINE = 56;

function layoutLabels(labels: FigureLabel[], cam: Camera, W: number, H: number): Placed[] {
  const parts = labels.map((l) => ({ l, p: FIGURE_INDEX.get(l.id) })).filter((x): x is { l: FigureLabel; p: FigPart } => !!x.p);
  const cx = W / 2;
  const px = (q: Pt): Pt => [cam.tx + q[0] * cam.s, cam.ty + q[1] * cam.s];
  const placed: Placed[] = [];
  const free: { l: FigureLabel; p: FigPart }[] = [];
  for (const it of parts) {
    if (it.p.mirror || Math.abs(it.p.at[0]) < MIDLINE) free.push(it);
    else {
      const a = px(it.p.at);
      placed.push({ id: it.l.id, n: it.l.n, text: it.l.text, side: a[0] < cx ? "l" : "r", y: a[1], ax: a[0], ay: a[1] });
    }
  }
  // Flexible labels go where there is room: fewest neighbours nearby, then fewest overall.
  free.sort((a, b) => a.p.at[1] - b.p.at[1]);
  for (const it of free) {
    const ay = px(it.p.at)[1];
    const near = (s: "l" | "r") => placed.filter((f) => f.side === s && Math.abs(f.ay - ay) < 72).length;
    const total = (s: "l" | "r") => placed.filter((f) => f.side === s).length;
    const own: "l" | "r" = it.p.at[0] < 0 ? "l" : "r";
    const other: "l" | "r" = own === "l" ? "r" : "l";
    const d = near(own) - near(other);
    const side = d > 0 ? other : d < 0 ? own : total(other) < total(own) ? other : own;
    const a = px(anchorFor(it.p, side));
    placed.push({ id: it.l.id, n: it.l.n, text: it.l.text, side, y: a[1], ax: a[0], ay: a[1] });
  }
  const gap = 28;
  const top = 18;
  const bottom = H - 18;
  for (const side of ["l", "r"] as const) {
    const col = placed.filter((f) => f.side === side).sort((a, b) => a.ay - b.ay || a.n - b.n);
    for (let i = 0; i < col.length; i++) col[i].y = Math.max(col[i].ay, i ? col[i - 1].y + gap : top);
    for (let i = col.length - 1; i >= 0; i--) col[i].y = Math.min(col[i].y, i < col.length - 1 ? col[i + 1].y - gap : bottom);
    for (let i = 0; i < col.length; i++) col[i].y = Math.max(col[i].y, i ? col[i - 1].y + gap : top);
  }
  return placed;
}

const FIGURE_INDEX = new Map(FIGURE.map((p) => [p.id, p]));

function PartPaths({ p }: { p: FigPart }) {
  const s = p.shape;
  const body = (
    <>
      {s.o?.map((d, i) => <path key={`o${i}`} className="fo" d={d} />)}
      {s.h?.map((d, i) => <path key={`h${i}`} className="fh" d={d} />)}
      {s.d?.map((d, i) => <path key={`d${i}`} className="fd" d={d} />)}
      {s.k?.map((d, i) => <path key={`k${i}`} className="fk" d={d} />)}
      {s.s?.map((d, i) => <path key={`s${i}`} className="fs" d={d} />)}
      {!s.o?.length && !s.h?.length && (s.k?.length || s.d?.length) ? [...(s.k ?? []), ...(s.d ?? [])].map((d, i) => <path key={`x${i}`} className="fx" d={d} />) : null}
    </>
  );
  if (!p.mirror) return body;
  return (
    <>
      {body}
      <g transform="scale(-1 1)">{body}</g>
    </>
  );
}

const Part = memo(function Part({ p, cls, clip, onSelect }: { p: FigPart; cls: string; clip?: string; onSelect?: (id: string) => void }) {
  return (
    <g className={cls} data-part={p.id} clipPath={clip} onClick={onSelect ? () => onSelect(p.as ?? p.id) : undefined}>
      <PartPaths p={p} />
    </g>
  );
});

export function cameraFor(box: Box, x0: number, w: number, h: number, pad = 0.96): Camera {
  const s = Math.min(w / box[2], h / box[3]) * pad;
  return { s, tx: x0 + (w - box[2] * s) / 2 - box[0] * s, ty: (h - box[3] * s) / 2 - box[1] * s };
}

export default function Figure({ sys, box, sex, sel = null, onSelect, labels = [], overlay, only, partClass, title, desc, height = [560, 900], compact, className, bare }: Props) {
  const [ref, [W, measuredH]] = useSize<HTMLDivElement>();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const wide = !compact && W >= COL_MIN;
  const H = measuredH || (wide ? height[1] : height[0]);
  const col = wide ? Math.round(Math.min(220, Math.max(172, W * 0.22))) : 0;
  const cam = useMemo(() => cameraFor(box, col, Math.max(1, W - 2 * col), Math.max(1, H)), [box, col, W, H]);
  const [hover, setHover] = useState<string | null>(null);

  const onlySet = useMemo(() => (only ? new Set(only) : null), [only]);
  const parts = useMemo(() => {
    const vis = FIGURE.filter((p) => (!p.sex || p.sex === sex) && (onlySet ? onlySet.has(p.id) : inSystem(p, sys) || p.ctx));
    const on = (p: FigPart) => (onlySet ? true : inSystem(p, sys));
    return [...vis.filter((p) => !on(p)).sort((a, b) => a.z - b.z), ...vis.filter(on).sort((a, b) => a.z - b.z)].map((p) => ({ p, on: on(p) }));
  }, [sys, sex, onlySet]);

  const placed = useMemo(() => (wide && W > 0 ? layoutLabels(labels, cam, W, H) : []), [wide, labels, cam, W, H]);
  const selPart = sel ? FIGURE_INDEX.get(sel) : undefined;
  const focusId = hover ?? sel;
  const camStyle = { transform: `translate(${cam.tx}px, ${cam.ty}px) scale(${cam.s})` };
  const ready = W > 0;

  return (
    <div ref={ref} className={`fig ${wide ? "fig-wide" : "fig-narrow"} fig-${sys}${sel ? " has-sel" : ""} ${className ?? ""}`} style={{ height: wide ? height[1] : height[0] }}>
      <svg className="fig-svg" width={W || undefined} height={H} viewBox={`0 0 ${W || 1} ${H}`} role="img" aria-labelledby={`${uid}-t`} onPointerLeave={() => setHover(null)}>
        <title id={`${uid}-t`}>{title}</title>
        {desc && <desc>{desc}</desc>}
        <defs>
          {Object.entries(CLIPS).map(([k, ds]) => (
            <clipPath key={k} id={`${uid}-${k}`}>
              {ds.map((d, i) => (
                <path key={i} d={d} />
              ))}
            </clipPath>
          ))}
        </defs>
        {ready && (
          <g className="fig-cam" style={camStyle}>
            {!bare && (
              <g className={`fig-skin${sys === "integumentary" || sel === "skin" ? " is-on" : ""}${sel === "skin" ? " is-sel" : ""}`} onClick={onSelect && sys === "integumentary" ? () => onSelect("skin") : undefined}>
                <path className="fo" d={BODY} />
                <path className="fo" d={HEAD} />
                <path className="fo" d={EAR} />
                <path className="fo" d={EAR} transform="scale(-1 1)" />
                {SURFACE.map((d, i) => (
                  <path key={i} className="fd" d={d} />
                ))}
              </g>
            )}
            {parts.map(({ p, on }) => {
              const key = p.as ?? p.id;
              const cls = ["fp", on ? "is-on" : "is-ctx", sel === key ? "is-sel" : "", focusId === key ? "is-focus" : "", partClass?.(key) ?? ""].filter(Boolean).join(" ");
              return (
                <g key={p.id} onPointerEnter={on && onSelect ? () => setHover(key) : undefined}>
                  <Part p={p} cls={cls} clip={p.clip ? `url(#${uid}-${p.clip})` : undefined} onSelect={on ? onSelect : undefined} />
                </g>
              );
            })}
            {overlay}
          </g>
        )}
        {ready && wide && (
          <g className="fig-leaders" key={`${sys}-${box.join(",")}`}>
            {placed.map((l) => {
              const x0 = l.side === "l" ? col + 4 : W - col - 4;
              const x1 = l.side === "l" ? x0 + 16 : x0 - 16;
              const on = focusId === l.id;
              return (
                <g key={l.id} className={on ? "is-focus" : undefined}>
                  <path d={`M${x0},${l.y}H${x1}L${l.ax},${l.ay}`} />
                  <circle cx={l.ax} cy={l.ay} r={on ? 3.5 : 2.5} />
                </g>
              );
            })}
          </g>
        )}
        {ready && !wide && selPart && (
          <g className="fig-pin">
            {(() => {
              const a = anchorFor(selPart, "r");
              const x = cam.tx + a[0] * cam.s;
              const y = cam.ty + a[1] * cam.s;
              return <circle cx={x} cy={y} r={5} />;
            })()}
          </g>
        )}
      </svg>
      {ready && wide && (
        <div className="fig-labels" key={`${sys}-${box.join(",")}`}>
          {placed.map((l) => {
            const cls = `fig-label fig-label-${l.side}${sel === l.id ? " is-sel" : ""}${hover === l.id ? " is-focus" : ""}`;
            const style = { top: l.y, ...(l.side === "l" ? { left: 0, width: col } : { right: 0, width: col }) };
            const inner = (
              <>
                <span className="fig-n">{String(l.n).padStart(2, "0")}</span>
                <span className="fig-t">{l.text}</span>
              </>
            );
            // Without onSelect the labels only name parts, so they are not buttons.
            if (!onSelect)
              return (
                <span key={l.id} className={cls} style={style}>
                  {inner}
                </span>
              );
            return (
              <button
                key={l.id}
                type="button"
                className={cls}
                style={style}
                aria-pressed={sel === l.id}
                onPointerEnter={() => setHover(l.id)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(l.id)}
                onBlur={() => setHover(null)}
                onClick={() => onSelect(l.id)}
              >
                {inner}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
