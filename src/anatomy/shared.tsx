import { useEffect, useId, useState, type ReactNode, useRef } from "react";
import { useDatum } from "../lib/store";
import { Label, Mark, Sources } from "../ui/kit";
import { href, navigate, useRoute } from "../ui/router";
import type { Pt } from "./geom";
import type { Fact, PlateId } from "./parts";
import type { Mine } from "./personal";
import { PLATES, PLATE_BY_ID } from "./plates";

export const pad = (n: number) => String(n).padStart(2, "0");

export type Sex = "female" | "male";

/** The drawing's pelvis: chosen on the page, else the profile's sex if set, else female. */
export function useDrawnSex(): [Sex, (s: Sex) => void] {
  const route = useRoute();
  const state = useDatum();
  const q = route.query.get("sex");
  const sex: Sex = q === "male" || q === "female" ? q : state.profile?.sex === "male" ? "male" : "female";
  const set = (s: Sex) => {
    const p = new URLSearchParams(route.query);
    p.set("sex", s);
    navigate(`/${route.path.join("/")}?${p}`, { replace: true });
  };
  return [sex, set];
}

export function SexToggle({ sex, onChange }: { sex: Sex; onChange: (s: Sex) => void }) {
  return (
    <div className="seg" role="group" aria-label="Pelvis drawn as">
      <span className="seg-k" aria-hidden="true">
        Pelvis
      </span>
      {(["female", "male"] as const).map((s) => (
        <button key={s} type="button" aria-pressed={sex === s} onClick={() => onChange(s)}>
          {s === "female" ? "Female" : "Male"}
        </button>
      ))}
    </div>
  );
}

/** A small set of mutually exclusive views. */
export function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Array<[T, string]>; onChange: (v: T) => void }) {
  return (
    <div className={`seg${options.length > 3 ? " seg-many" : ""}`} role="group" aria-label={label}>
      <span className="seg-k" aria-hidden="true">
        {label}
      </span>
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  );
}

export function MineList({ items }: { items: Mine[] }) {
  return (
    <ul className="mine">
      {items.map((m) => (
        <li key={m.key}>
          <span className="mine-k">{m.label}</span>
          <span className="mine-v">
            {m.level && <Mark status={m.level} />}
            {m.value}
          </span>
          {(m.note || m.src?.length) && (
            <span className="mine-n">
              {m.note} {m.src?.length ? <Sources ids={m.src} compact /> : null}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function FactList({ facts }: { facts: Fact[] }) {
  return (
    <dl className="ap-facts">
      {facts.map(([k, v, src]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>
            {v}
            {src && (
              <>
                {" "}
                <Sources ids={[src]} compact />
              </>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/* ───────────────────────── plates ───────────────────────── */

export function PlateShell({ id, title, lead, children }: { id: PlateId; title: ReactNode; lead: ReactNode; children: ReactNode }) {
  const meta = PLATE_BY_ID.get(id)!;
  const i = PLATES.indexOf(meta);
  const prev = PLATES[i - 1];
  const next = PLATES[i + 1];
  return (
    <div className="plate">
      <section className="band compact plate-head" aria-labelledby="plate-title">
        <div className="inner">
          <nav className="crumbs" aria-label="Breadcrumb">
            <a className="link" href={href("/anatomy")}>
              Atlas
            </a>
            <span aria-hidden="true"> / </span>
            <span>Plate {pad(meta.n)}</span>
          </nav>
          <Label>
            Plate {pad(meta.n)} of {pad(PLATES.length)} · {meta.title}
          </Label>
          <h1 id="plate-title">{title}</h1>
          <p className="lead">{lead}</p>
        </div>
      </section>
      {children}
      <nav className="band tight plate-nav" aria-label="Other plates">
        <div className="inner plate-nav-in">
          {prev ? (
            <a className="pn" href={href(`/anatomy/${prev.id}`)}>
              <span className="pn-k">← Plate {pad(prev.n)}</span>
              <span className="pn-t">{prev.title}</span>
            </a>
          ) : (
            <a className="pn" href={href("/anatomy")}>
              <span className="pn-k">← Atlas</span>
              <span className="pn-t">All systems</span>
            </a>
          )}
          {next ? (
            <a className="pn pn-next" href={href(`/anatomy/${next.id}`)}>
              <span className="pn-k">Plate {pad(next.n)} →</span>
              <span className="pn-t">{next.title}</span>
            </a>
          ) : (
            <a className="pn pn-next" href={href("/anatomy")}>
              <span className="pn-k">Atlas →</span>
              <span className="pn-t">All systems</span>
            </a>
          )}
        </div>
      </nav>
    </div>
  );
}

export function Section({ label, title, lead, children, tone, id }: { label: string; title: ReactNode; lead?: ReactNode; children: ReactNode; tone?: "alt" | "paper" | "raised"; id?: string }) {
  const hid = useId();
  return (
    <section className={`band compact${tone ? ` ${tone}` : ""}`} aria-labelledby={hid} id={id}>
      <div className="inner">
        <Label>{label}</Label>
        <h2 className="smaller" id={hid}>
          {title}
        </h2>
        {lead && <p className="lead plate-lead">{lead}</p>}
        {children}
      </div>
    </section>
  );
}

export interface NumberItem {
  v: ReactNode;
  k: string;
  note?: string;
  src?: string[];
}

export function Numbers({ items }: { items: NumberItem[] }) {
  return (
    <div className="cells plate-nums">
      {items.map((it) => (
        <div key={it.k}>
          <span className="cell-k">{it.k}</span>
          <span className="num">{it.v}</span>
          {(it.note || it.src) && (
            <small>
              {it.note} {it.src && <Sources ids={it.src} compact />}
            </small>
          )}
        </div>
      ))}
    </div>
  );
}

export interface Step {
  key: string;
  /** Short name in the step list. */
  name: string;
  title: string;
  body: ReactNode;
  meta?: Array<[string, ReactNode]>;
}

/** A walk-through: numbered stops, one open at a time, with previous and next. */
export function Stepper({ steps, at, onAt, label, playable }: { steps: Step[]; at: number; onAt: (i: number) => void; label: string; playable?: boolean }) {
  const [playing, setPlaying] = useState(false);
  const listRef = useRef<HTMLOListElement>(null);
  const s = steps[at];
  // On phones the stop list is a sideways strip: keep the current stop in view without moving the page.
  useEffect(() => {
    const list = listRef.current;
    const btn = list?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!list || !btn || list.scrollWidth <= list.clientWidth) return;
    list.scrollTo({ left: btn.offsetLeft - list.clientWidth / 2 + btn.offsetWidth / 2, behavior: "smooth" });
  }, [at]);
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => {
      if (at < steps.length - 1) onAt(at + 1);
      else setPlaying(false);
    }, 4200);
    return () => clearTimeout(t);
  }, [playing, at, steps.length, onAt]);
  return (
    <div className="stepper">
      <ol className="stepper-list" aria-label={label} ref={listRef}>
        {steps.map((st, i) => (
          <li key={st.key}>
            <button type="button" aria-current={i === at ? "step" : undefined} onClick={() => (setPlaying(false), onAt(i))}>
              <span className="st-n">{pad(i + 1)}</span>
              <span className="st-t">{st.name}</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="stepper-body" aria-live="polite">
        <p className="st-k">
          Stop {pad(at + 1)} of {pad(steps.length)}
        </p>
        <h3 className="st-title">{s.title}</h3>
        <div className="st-text">{s.body}</div>
        {s.meta && s.meta.length > 0 && (
          <dl className="st-meta">
            {s.meta.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="st-nav">
          <button type="button" className="ghost" disabled={at === 0} onClick={() => (setPlaying(false), onAt(at - 1))}>
            ← Back
          </button>
          {playable && (
            <button type="button" className="ghost" aria-pressed={playing} onClick={() => (at === steps.length - 1 && !playing ? (onAt(0), setPlaying(true)) : setPlaying(!playing))}>
              {playing ? "Pause" : at === steps.length - 1 ? "Replay" : "Play"}
            </button>
          )}
          <button type="button" className="ghost" disabled={at === steps.length - 1} onClick={() => (setPlaying(false), onAt(at + 1))}>
            Next →
          </button>
        </div>
      </div>
    </div>
  );
}

/** Personal readout block for a plate, with an empty state that says what to add. */
export function YourPart({ items, empty }: { items: Mine[]; empty: ReactNode }) {
  return items.length ? <MineList items={items} /> : <p className="muted plate-empty">{empty}</p>;
}

/** A labelled SVG frame with a caption strip, used for plate diagrams. */
export function Diagram({ title, caption, children, tools, className }: { title: string; caption?: ReactNode; children: ReactNode; tools?: ReactNode; className?: string }) {
  return (
    <figure className={`diagram-frame ${className ?? ""}`}>
      <div className="df-head">
        <span className="df-t">{title}</span>
        {tools}
      </div>
      <div className="df-body">{children}</div>
      {caption && <figcaption className="df-cap">{caption}</figcaption>}
    </figure>
  );
}

/** True when the person has asked the system for less motion. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    if (typeof matchMedia === "undefined") return;
    const m = matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return reduced;
}

/** While playing, moves to the next of `values` every `ms`. `values` must be a stable array. */
export function useCycle<T>(playing: boolean, value: T, values: readonly T[], set: (v: T) => void, ms: number) {
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => set(values[(values.indexOf(value) + 1) % values.length]), ms);
    return () => clearTimeout(t);
  }, [playing, value, values, set, ms]);
}

/** Numbered call-outs for a drawing: a badge, and a leader line to the part when `at` is given. */
export function Tags<T extends string>({ items, sel, hl, onPick, className }: { items: ReadonlyArray<{ id: T; tag: Pt; at?: Pt | null }>; sel?: T | null; hl?: (id: T) => boolean; onPick?: (id: T) => void; className?: string }) {
  return (
    <g className={`hx-tags${className ? ` ${className}` : ""}`}>
      {items.map((k, i) => (
        <g key={k.id} className={`hx-tag${sel === k.id ? " is-sel" : hl?.(k.id) ? " is-hl" : ""}`} onClick={onPick ? () => onPick(k.id) : undefined}>
          {k.at && <path d={`M${k.tag[0]} ${k.tag[1]}L${k.at[0]} ${k.at[1]}`} />}
          {k.at && <circle className="hx-anchor" cx={k.at[0]} cy={k.at[1]} r={3} />}
          <g className="hx-badge">
            <circle cx={k.tag[0]} cy={k.tag[1]} r={13} />
            <text x={k.tag[0]} y={k.tag[1] + 4.5} textAnchor="middle">
              {i + 1}
            </text>
          </g>
        </g>
      ))}
    </g>
  );
}
