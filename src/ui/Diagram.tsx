import { useMemo, useState, type KeyboardEvent } from "react";
import { LINKS, type LinkCheck } from "../lib/links";
import type { Reports } from "../lib/scoring";
import { SYSTEMS, STATUS_LABEL, balloon } from "../lib/systems";
import type { SystemId } from "../lib/types";
import { href } from "./router";
import { Mark, Sources } from "./kit";

const BOX = { w: 200, h: 76 };
const POS: Record<SystemId, [number, number]> = {
  movement: [20, 30],
  sleep: [20, 182],
  eyes: [20, 334],
  mood: [380, 106],
  metabolism: [380, 258],
  learning: [740, 106],
  heart: [740, 258],
};
const SHORT: Record<string, string> = { ok: "IN TOLERANCE", drift: "DRIFTING", off: "OUT OF TOL.", unknown: "UNCALIBRATED" };
const COL = (id: SystemId) => (POS[id][0] < 200 ? 0 : POS[id][0] < 600 ? 1 : 2);

interface Edge {
  from: SystemId;
  to: SystemId;
  d: string;
  check?: LinkCheck;
}

function buildEdges(checks: LinkCheck[]): Edge[] {
  const lanes = [202, 214, 226, 238];
  let lane = 0;
  return LINKS.map((l) => {
    const [fx, fy] = POS[l.from];
    const [tx, ty] = POS[l.to];
    const reverse = LINKS.some((o) => o.from === l.to && o.to === l.from);
    const off = reverse ? (l.from < l.to ? -10 : 10) : 0;
    const check = checks.find((c) => c.link === l);
    const cf = COL(l.from);
    const ct = COL(l.to);
    let d: string;
    if (cf === ct) {
      const x = fx + BOX.w / 2 + off;
      const down = ty > fy;
      d = `M${x},${down ? fy + BOX.h : fy} L${x},${down ? ty : ty + BOX.h}`;
    } else if (ct > cf) {
      const s = [fx + BOX.w, fy + BOX.h / 2 + off];
      const t = [tx, ty + BOX.h / 2 + off];
      if (ct - cf === 2) {
        const wy = lanes[lane++ % lanes.length];
        const wx = 480;
        d = `M${s[0]},${s[1]} C${s[0] + 110},${s[1]} ${wx - 140},${wy} ${wx},${wy} C${wx + 140},${wy} ${t[0] - 110},${t[1]} ${t[0]},${t[1]}`;
      } else {
        d = `M${s[0]},${s[1]} C${s[0] + 90},${s[1]} ${t[0] - 90},${t[1]} ${t[0]},${t[1]}`;
      }
    } else {
      const s = [fx, fy + BOX.h / 2 + off];
      const t = [tx + BOX.w, ty + BOX.h / 2 + off];
      d = `M${s[0]},${s[1]} C${s[0] - 90},${s[1]} ${t[0] + 90},${t[1]} ${t[0]},${t[1]}`;
    }
    return { from: l.from, to: l.to, d, check };
  });
}

export default function Diagram({ reports, checks, lever }: { reports: Reports; checks: LinkCheck[]; lever: SystemId | null }) {
  const [sel, setSel] = useState<SystemId | null>(null);
  const edges = useMemo(() => buildEdges(checks), [checks]);
  const focus = sel;
  const onKey = (e: KeyboardEvent<SVGGElement>, id: SystemId) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setSel((s) => (s === id ? null : id));
    }
  };
  const confirmed = checks.filter((c) => c.confirmed);
  const near = focus ? new Set<SystemId>([focus, ...LINKS.filter((l) => l.from === focus || l.to === focus).flatMap((l) => [l.from, l.to])]) : null;

  return (
    <div className="diagram">
      <p className="scroll-hint" aria-hidden="true">Drawing scrolls sideways →</p>
      <div className="canvas diagram-canvas">
        <svg viewBox="0 0 960 440" className="diagram-svg" role="group" aria-label="How the seven systems feed each other">
          <defs>
            {(["base", "sel", "lever"] as const).map((k) => (
              <marker key={k} id={`arrow-${k}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0,0 L10,5 L0,10 z" className={`arrow-${k}`} />
              </marker>
            ))}
          </defs>
          {edges.map((e) => {
            const isLever = lever !== null && e.from === lever && !focus;
            const touches = focus && (e.from === focus || e.to === focus);
            const faded = focus ? !touches : lever !== null && !isLever;
            const cls = ["edge", e.check?.confirmed ? "is-confirmed" : "is-unconfirmed", isLever || (focus === lever && e.from === lever && touches) ? "is-lever" : "", touches ? "is-sel" : "", faded ? "is-faded" : ""].join(" ");
            const marker = isLever || (focus === lever && e.from === lever && touches) ? "lever" : touches ? "sel" : "base";
            return <path key={`${e.from}-${e.to}`} d={e.d} className={cls} markerEnd={`url(#arrow-${marker})`} />;
          })}
          {(Object.keys(POS) as SystemId[]).map((id) => {
            const [x, y] = POS[id];
            const r = reports.systems[id];
            const isSel = focus === id;
            const isLever = lever === id;
            return (
              <g
                key={id}
                transform={`translate(${x},${y})`}
                className={`dbox dbox-${r.status} ${isSel ? "is-sel" : ""} ${isLever ? "is-lever" : ""} ${near && !near.has(id) ? "is-faded" : ""}`}
                role="button"
                tabIndex={0}
                aria-pressed={isSel}
                aria-label={`${balloon(id)} ${SYSTEMS[id].name} ${r.score ?? "—"} ${isLever ? "Lever" : SHORT[r.status]}: ${r.score ?? "no score"}, ${STATUS_LABEL[r.status].toLowerCase()}${isLever ? ", this week's lever" : ""}. Show its links.`}
                onClick={() => setSel((s) => (s === id ? null : id))}
                onKeyDown={(e) => onKey(e, id)}
              >
                <rect width={BOX.w} height={BOX.h} />
                <text x={12} y={25} className="dbox-label">
                  {balloon(id)} {SYSTEMS[id].name.toUpperCase()}
                </text>{" "}
                <g transform={`translate(${BOX.w - 22},13)`} className={`dmark dmark-${r.status}`} aria-hidden="true">
                  <rect width={10} height={10} />
                  {r.status === "drift" && <path d="M0 10 L10 0 L10 10 Z" />}
                </g>
                <text x={12} y={62} className="dbox-score">
                  {r.score ?? "—"}
                </text>{" "}
                <text x={BOX.w - 12} y={61} className="dbox-status" textAnchor="end">
                  {isLever ? "LEVER" : SHORT[r.status]}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <DiagramPanel id={focus ?? lever} reports={reports} checks={checks} lever={lever} />
      <div className="diagram-list">
        <p className="muted small">
          {confirmed.length
            ? `${confirmed.length} of ${checks.length} research links already show up in your own data.`
            : "None of the research links show up in your data yet. Two weeks of check-ins is usually enough."}
        </p>
      </div>
    </div>
  );
}

function DiagramPanel({ id, reports, checks, lever }: { id: SystemId | null; reports: Reports; checks: LinkCheck[]; lever: SystemId | null }) {
  if (!id) {
    return (
      <div className="panel quiet diagram-panel">
        <p className="label plain">Select a system</p>
        <p className="muted">
          Choose a box to see what feeds it and what it feeds. Solid lines are patterns confirmed in your own logs; dashed lines are research links not yet seen in your data.
        </p>
      </div>
    );
  }
  const out = checks.filter((c) => c.link.from === id);
  const inn = checks.filter((c) => c.link.to === id);
  const r = reports.systems[id];
  const row = (c: LinkCheck, other: SystemId) => (
    <li key={`${c.link.from}-${c.link.to}`}>
      <b>{SYSTEMS[other].name}</b>
      {c.confirmed ? <span className="tag">In your data</span> : <span className="tag quiet">Research</span>}
      <span className="muted">{c.link.mechanism}</span>
      {c.confirmed && c.effect && <span className="effect">{c.effect}</span>}
      {!c.confirmed && c.link.pair && <span className="muted small">{c.n < 14 ? `${c.n} paired days so far; 14 needed to check.` : "Not seen in your data so far."}</span>}
      <Sources ids={c.link.evidence} compact />
    </li>
  );
  return (
    <div className={`panel diagram-panel ${lever === id ? "attn" : ""}`} aria-live="polite">
      <div className="dp-head">
        <p className="label plain">
          {balloon(id)} {SYSTEMS[id].name}
          {lever === id ? " · this week's lever" : ""}
        </p>
        <p className="panel-score">
          <b>{r.score ?? "—"}</b> <Mark status={r.status} /> <span className="muted">{STATUS_LABEL[r.status]}</span>
        </p>
        <a className="textbtn" href={href(`/system/${id}`)}>
          Open {SYSTEMS[id].name} →
        </a>
      </div>
      <div className="dp-cols">
        <div>
          <p className="panel-k">Feeds</p>
          {out.length ? <ul className="links-list">{out.map((c) => row(c, c.link.to))}</ul> : <p className="muted small">Nothing downstream.</p>}
        </div>
        <div>
          <p className="panel-k">Fed by</p>
          {inn.length ? <ul className="links-list">{inn.map((c) => row(c, c.link.from))}</ul> : <p className="muted small">Nothing upstream.</p>}
        </div>
      </div>
    </div>
  );
}
