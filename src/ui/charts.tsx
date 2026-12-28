import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { addDays, diffDays, fmtLong, fmtShort, parseISODate, weekdayIndex } from "../lib/dates";
import type { ISODate } from "../lib/types";

/**
 * Charts follow one set of rules: 2px lines with round joins, 8px markers with a 2px
 * surface ring, hairline grid, dashed labelled reference lines, square bars no wider
 * than 24px, a crosshair tooltip that also works from the keyboard, and a table view.
 */

export interface Point {
  date: ISODate;
  value: number;
}

type Tone = "dark" | "paper";

const TONES = {
  dark: { series: "#00E8D6", muted: "#A4B3CB", text: "#A4B3CB", grid: "rgba(134,176,235,0.14)", axis: "rgba(134,176,235,0.3)", surface: "#0E1D39", ref: "#A4B3CB" },
  paper: { series: "#0C6377", muted: "#48566D", text: "#48566D", grid: "#E2E5EA", axis: "#CFD2D8", surface: "#FFFFFF", ref: "#48566D" },
};

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

export function niceTicks(lo: number, hi: number, count = 4): number[] {
  if (!(hi > lo)) {
    const pad = Math.abs(lo) * 0.1 || 1;
    lo -= pad;
    hi += pad;
  }
  const raw = (hi - lo) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const start = Math.floor(lo / step) * step;
  const out: number[] = [];
  for (let v = start; v <= hi + step * 0.5; v += step) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}

export interface TimeChartProps {
  title: string;
  points: Point[];
  trend?: Point[];
  trendLabel?: string;
  pointsLabel?: string;
  start: ISODate;
  end: ISODate;
  kind?: "line" | "bar";
  format?: (v: number) => string;
  refs?: Array<{ value: number; label: string }>;
  yMin?: number;
  yMax?: number;
  tone?: Tone;
  height?: number;
  /** Break the line when consecutive points are further apart than this many days. */
  maxGap?: number;
}

export function TimeChart(props: TimeChartProps) {
  const {
    title,
    points,
    trend,
    trendLabel = "Trend",
    pointsLabel = "Readings",
    start,
    end,
    kind = "line",
    format = (v) => String(Math.round(v * 10) / 10),
    refs = [],
    tone = "dark",
    height = 220,
    maxGap = 2,
  } = props;
  const [wrap, W] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const id = useId();
  const T = TONES[tone];
  const n = diffDays(start, end) + 1;
  const pts = useMemo(() => points.filter((p) => p.date >= start && p.date <= end).sort((a, b) => (a.date < b.date ? -1 : 1)), [points, start, end]);
  const tr = useMemo(() => (trend ?? []).filter((p) => p.date >= start && p.date <= end), [trend, start, end]);

  const M = { l: 46, r: 14, t: 14, b: 28 };
  const pw = Math.max(10, W - M.l - M.r);
  const ph = height - M.t - M.b;
  const values = [...pts.map((p) => p.value), ...tr.map((p) => p.value), ...refs.map((r) => r.value)];
  let lo = props.yMin ?? (kind === "bar" ? 0 : Math.min(...values));
  let hi = props.yMax ?? Math.max(...values);
  if (!values.length) {
    lo = 0;
    hi = 1;
  }
  if (kind === "line" && props.yMin === undefined) {
    const pad = (hi - lo) * 0.12 || Math.abs(hi) * 0.05 || 1;
    lo -= pad;
    hi += pad;
  }
  const ticks = niceTicks(lo, hi, 4);
  lo = Math.min(lo, ticks[0]);
  hi = Math.max(hi, ticks[ticks.length - 1]);
  const x = (d: ISODate) => M.l + ((diffDays(start, d) + 0.5) / n) * pw;
  const y = (v: number) => M.t + ph - ((v - lo) / (hi - lo || 1)) * ph;

  const xTicks = useMemo(() => {
    const out: ISODate[] = [];
    if (n <= 14) for (let i = 0; i < n; i += 2) out.push(addDays(start, i));
    else {
      const step = n <= 35 ? 7 : n <= 100 ? 14 : 30;
      for (let i = 0; i < n; i++) {
        const d = addDays(start, i);
        if (step === 30 ? parseISODate(d).getDate() === 1 : weekdayIndex(d) === 0 && Math.floor(i / 7) % (step / 7) === 0) out.push(d);
      }
    }
    return out;
  }, [n, start]);

  const line = (list: Point[]) => {
    let dPath = "";
    let prev: ISODate | null = null;
    for (const p of list) {
      const cmd = prev && diffDays(prev, p.date) <= maxGap ? "L" : "M";
      dPath += `${cmd}${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`;
      prev = p.date;
    }
    return dPath;
  };
  const main = tr.length ? tr : pts;
  const area = kind === "line" && !tr.length && pts.length > 1 ? `${line(pts)}L${x(pts[pts.length - 1].date)},${M.t + ph}L${x(pts[0].date)},${M.t + ph}Z` : "";
  const barW = Math.max(2, Math.min(24, pw / n - 2));
  const showMarkers = kind === "line" && (pts.length <= 40 || tr.length > 0);

  const nearest = (px: number) => {
    if (!pts.length) return null;
    let best = 0;
    let bd = Infinity;
    pts.forEach((p, i) => {
      const d = Math.abs(x(p.date) - px);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  };
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setActive(nearest(e.clientX - r.left));
  };
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (!pts.length) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      setActive((a) => {
        const cur = a ?? (e.key === "ArrowRight" ? -1 : pts.length);
        return Math.max(0, Math.min(pts.length - 1, cur + (e.key === "ArrowRight" ? 1 : -1)));
      });
    } else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(pts.length - 1);
    else if (e.key === "Escape") setActive(null);
  };
  const act = active !== null ? pts[active] : null;
  const trendAt = act ? tr.find((p) => p.date === act.date) : undefined;
  const summary = pts.length
    ? `${title}. ${pts.length} readings from ${fmtLong(pts[0].date)} to ${fmtLong(pts[pts.length - 1].date)}. Latest ${format(pts[pts.length - 1].value)}.${refs.map((r) => ` ${r.label}: ${format(r.value)}.`).join("")} Use the arrow keys to read values.`
    : `${title}. No readings in this period.`;

  return (
    <div className={`chart chart-${tone}`} ref={wrap}>
      {tr.length > 0 && (
        <p className="chart-legend" aria-hidden="true">
          <span>
            <i className="lg-dot" /> {pointsLabel}
          </span>
          <span>
            <i className="lg-line" /> {trendLabel}
          </span>
        </p>
      )}
      {W > 0 && (
        <svg
          width={W}
          height={height}
          role="img"
          aria-label={summary}
          tabIndex={0}
          onPointerMove={onMove}
          onPointerLeave={() => setActive(null)}
          onKeyDown={onKey}
          onBlur={() => setActive(null)}
          className="chart-svg"
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={M.l} x2={M.l + pw} y1={y(t)} y2={y(t)} stroke={T.grid} strokeWidth={1} />
              <text x={M.l - 8} y={y(t)} fill={T.text} fontSize={12} textAnchor="end" dominantBaseline="middle" fontFamily="JetBrains Mono, monospace">
                {format(t)}
              </text>
            </g>
          ))}
          <line x1={M.l} x2={M.l + pw} y1={M.t + ph} y2={M.t + ph} stroke={T.axis} strokeWidth={1} />
          {xTicks.map((d) => (
            <text key={d} x={x(d)} y={height - 8} fill={T.text} fontSize={12} textAnchor="middle" fontFamily="JetBrains Mono, monospace">
              {fmtShort(d)}
            </text>
          ))}
          {kind === "bar" &&
            pts.map((p) => (
              <rect key={p.date} x={x(p.date) - barW / 2} y={Math.min(y(p.value), y(Math.max(lo, 0)))} width={barW} height={Math.max(1, Math.abs(y(Math.max(lo, 0)) - y(p.value)))} fill={T.series} opacity={act && act.date !== p.date ? 0.55 : 1} />
            ))}
          {area && <path d={area} fill={T.series} opacity={0.1} />}
          {kind === "line" && (
            <path d={line(main)} fill="none" stroke={T.series} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          )}
          {showMarkers &&
            pts.map((p) => (
              <circle key={p.date} cx={x(p.date)} cy={y(p.value)} r={4} fill={tr.length ? T.muted : T.series} stroke={T.surface} strokeWidth={2} />
            ))}
          {refs.map((r) => (
            <g key={r.label}>
              <line x1={M.l} x2={M.l + pw} y1={y(r.value)} y2={y(r.value)} stroke={T.ref} strokeWidth={1.5} strokeDasharray="6 4" />
              <text x={M.l + pw - 2} y={y(r.value) - 6} fill={T.text} fontSize={12} textAnchor="end" fontFamily="JetBrains Mono, monospace" paintOrder="stroke" stroke={T.surface} strokeWidth={4}>
                {r.label} {format(r.value)}
              </text>
            </g>
          ))}
          {act && (
            <g pointerEvents="none">
              <line x1={x(act.date)} x2={x(act.date)} y1={M.t} y2={M.t + ph} stroke={T.text} strokeWidth={1} />
              {kind === "line" && <circle cx={x(act.date)} cy={y(act.value)} r={5} fill={T.series} stroke={T.surface} strokeWidth={2} />}
            </g>
          )}
        </svg>
      )}
      {act && W > 0 && (
        <div
          className="chart-tip"
          style={{ left: Math.min(Math.max(x(act.date) + 10, 0), W - 170), top: 8 }}
          aria-hidden="true"
        >
          <b>{fmtLong(act.date)}</b>
          <span>
            {pointsLabel}: {format(act.value)}
          </span>
          {trendAt && (
            <span>
              {trendLabel}: {format(trendAt.value)}
            </span>
          )}
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        {act ? `${fmtLong(act.date)}: ${format(act.value)}${trendAt ? `, ${trendLabel.toLowerCase()} ${format(trendAt.value)}` : ""}` : ""}
      </p>
      <button type="button" className="textbtn chart-toggle" aria-expanded={table} aria-controls={`${id}-t`} onClick={() => setTable((t) => !t)}>
        {table ? "Hide table" : "Show table"}
      </button>
      {table && (
        <div className="sheet-scroll" id={`${id}-t`}>
          <table className={`sheet ${tone === "dark" ? "dark-sheet" : ""} chart-table`}>
            <caption>{title}</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">{pointsLabel}</th>
                {tr.length > 0 && <th scope="col">{trendLabel}</th>}
              </tr>
            </thead>
            <tbody>
              {[...pts].reverse().map((p) => (
                <tr key={p.date}>
                  <td>{fmtLong(p.date)}</td>
                  <td>{format(p.value)}</td>
                  {tr.length > 0 && <td>{(() => {
                    const t = tr.find((q) => q.date === p.date);
                    return t ? format(t.value) : "—";
                  })()}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── sparkline ───────────────────────── */

export function Spark({ values, label, tone = "dark", width = 104, height = 30 }: { values: Array<number | null>; label: string; tone?: Tone; width?: number; height?: number }) {
  const T = TONES[tone];
  const pts = values.map((v, i) => ({ v, i })).filter((p): p is { v: number; i: number } => p.v !== null);
  if (pts.length < 2) return <span className="spark-empty">{pts.length ? "" : ""}</span>;
  const lo = Math.min(...pts.map((p) => p.v), 40);
  const hi = Math.max(...pts.map((p) => p.v), 100);
  const x = (i: number) => 4 + (i / (values.length - 1)) * (width - 8);
  const y = (v: number) => 4 + (1 - (v - lo) / (hi - lo || 1)) * (height - 8);
  const d = pts.map((p, k) => `${k ? "L" : "M"}${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`).join("");
  const last = pts[pts.length - 1];
  return (
    <svg width={width} height={height} role="img" aria-label={`${label}: ${pts.map((p) => p.v).join(", ")}`} className="spark">
      <path d={d} fill="none" stroke={T.series} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(last.i)} cy={y(last.v)} r={3.5} fill={T.series} stroke={T.surface} strokeWidth={2} />
    </svg>
  );
}

/* ───────────────────────── lab range bar ───────────────────────── */

export function RangeBar({ value, lo, hi, level, label }: { value: number; lo: number | null; hi: number | null; level: "ok" | "drift" | "off"; label: string }) {
  // Scale: the healthy span sits in the middle third when both ends are known.
  const a = lo ?? (hi !== null ? hi * 0.4 : value * 0.5);
  const b = hi ?? (lo !== null ? lo * 2.2 : value * 1.5);
  const span = b - a || 1;
  const min = a - span * 0.6;
  const max = b + span * 0.6;
  const pos = (v: number) => `${Math.min(100, Math.max(0, ((v - min) / (max - min)) * 100))}%`;
  return (
    <span className={`rangebar rbl-${level}`} role="img" aria-label={label}>
      <span className="rb-track" />
      <span className="rb-ok" style={{ left: lo === null ? "0%" : pos(a), right: hi === null ? "0%" : `calc(100% - ${pos(b)})` }} />
      <span className="rb-val" style={{ left: pos(value) }} />
    </span>
  );
}

/* ───────────────────────── axis dial ───────────────────────── */

/** TABO notation: 0° and 180° horizontal, 90° vertical, measured counter-clockwise. */
export function AxisDial({ axis, label }: { axis: number | undefined; label: string }) {
  const R = 54;
  const cx = 64;
  const cy = 64;
  const pt = (deg: number, r: number) => [cx + r * Math.cos((deg * Math.PI) / 180), cy - r * Math.sin((deg * Math.PI) / 180)];
  return (
    <svg viewBox="-18 -14 164 98" width="164" height="98" role="img" aria-label={axis === undefined ? `${label}: no cylinder axis` : `${label}: cylinder axis ${axis} degrees`} className="dial">
      <path d={`M${cx - R},${cy} A${R},${R} 0 0 1 ${cx + R},${cy}`} fill="none" stroke="currentColor" strokeOpacity={0.45} />
      {Array.from({ length: 13 }, (_, i) => i * 15).map((d) => {
        const [x1, y1] = pt(d, R);
        const [x2, y2] = pt(d, d % 45 === 0 ? R - 9 : R - 5);
        return <line key={d} x1={x1} y1={y1} x2={x2} y2={y2} stroke="currentColor" strokeOpacity={0.6} />;
      })}
      {[0, 90, 180].map((d) => {
        const [x1, y1] = pt(d, R + 8);
        return (
          <text key={d} x={x1} y={y1 + (d === 90 ? -1 : 4)} fontSize={12} textAnchor="middle" fill="currentColor" fillOpacity={0.8} fontFamily="JetBrains Mono, monospace">
            {d}
          </text>
        );
      })}
      <line x1={cx - R} x2={cx + R} y1={cy} y2={cy} stroke="currentColor" strokeOpacity={0.25} strokeDasharray="5 2 1 2" />
      {axis !== undefined && (() => {
        const [x1, y1] = pt(axis, R - 2);
        const [x2, y2] = pt(axis + 180, R - 2);
        return (
          <g>
            <line x1={x1} y1={y1} x2={x2} y2={Math.min(y2, cy + 18)} className="dial-axis" strokeWidth={2} strokeLinecap="round" />
            <circle cx={cx} cy={cy} r={3} className="dial-hub" />
          </g>
        );
      })()}
    </svg>
  );
}
