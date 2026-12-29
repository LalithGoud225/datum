import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ComponentType, type LazyExoticComponent } from "react";
import Figure, { inSystem, type FigureLabel } from "../anatomy/Figure";
import { FIGURE, FIGURE_BY_ID, type SysKey } from "../anatomy/figure";
import { PARTS, SYSTEMS_A, SYSTEM_BY_KEY, partLabel, type PartInfo, type PlateId, type SystemInfo } from "../anatomy/parts";
import { PLATES, PLATE_BY_ID } from "../anatomy/plates";
import { hasMine, mineFor, type Mine } from "../anatomy/personal";
import { FactList, MineList, SexToggle, pad, useDrawnSex } from "../anatomy/shared";
import "../anatomy/anatomy.css";
import { today } from "../lib/dates";
import { useDatum } from "../lib/store";
import { SYSTEMS } from "../lib/systems";
import { Label, Loading, Sources } from "../ui/kit";
import { href, navigate, useRoute } from "../ui/router";

const VIEWS: Record<PlateId, LazyExoticComponent<ComponentType>> = {
  digestion: lazy(() => import("../anatomy/plates/Digestion")),
  liver: lazy(() => import("../anatomy/plates/Liver")),
  heart: lazy(() => import("../anatomy/plates/Heart")),
  lungs: lazy(() => import("../anatomy/plates/Lungs")),
  kidney: lazy(() => import("../anatomy/plates/Kidney")),
  brain: lazy(() => import("../anatomy/plates/Brain")),
  eye: lazy(() => import("../anatomy/plates/Eye")),
};

/** The plate that goes deeper into a whole system. */
const SYSTEM_PLATE: Partial<Record<SysKey, PlateId>> = {
  digestive: "digestion",
  cardiovascular: "heart",
  respiratory: "lungs",
  urinary: "kidney",
  nervous: "brain",
};

function useViewportHeight() {
  const [vh, setVh] = useState(() => (typeof window === "undefined" ? 900 : window.innerHeight));
  useEffect(() => {
    const f = () => setVh(window.innerHeight);
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  return vh;
}

function systemsOf(id: string): SysKey[] {
  const p = FIGURE_BY_ID.get(id);
  if (!p) return [];
  return [p.sys, ...(p.also ?? [])];
}

export default function Anatomy({ plate }: { plate?: string }) {
  if (plate) {
    const View = VIEWS[plate as PlateId];
    if (!View) return <NotFound />;
    return (
      <Suspense fallback={<Loading>Opening the plate…</Loading>}>
        <View />
      </Suspense>
    );
  }
  return <Atlas />;
}

function NotFound() {
  return (
    <section className="band">
      <div className="inner narrow">
        <Label>Anatomy</Label>
        <h1>No such plate</h1>
        <p className="lead">
          <a className="link" href={href("/anatomy")}>
            Back to the atlas
          </a>
        </p>
      </div>
    </section>
  );
}

function Atlas() {
  const route = useRoute();
  const state = useDatum();
  const asOf = today();
  const vh = useViewportHeight();
  const [sex, setSex] = useDrawnSex();
  const stageRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);

  const sysKey = (route.query.get("sys") ?? "all") as SystemInfo["key"];
  const sys = SYSTEM_BY_KEY.get(sysKey) ?? SYSTEMS_A[0];
  const sysIndex = SYSTEMS_A.indexOf(sys);
  const rawSel = route.query.get("part");
  const sel = rawSel && PARTS[rawSel] && FIGURE_BY_ID.has(rawSel) ? rawSel : null;

  const labels: FigureLabel[] = useMemo(
    () =>
      sys.parts
        .filter((id) => {
          const p = FIGURE_BY_ID.get(id);
          return !!p && (!p.sex || p.sex === sex);
        })
        // Number from top to bottom, the way a textbook figure is read.
        .sort((a, b) => FIGURE_BY_ID.get(a)!.at[1] - FIGURE_BY_ID.get(b)!.at[1])
        .map((id, i) => ({ id, n: i + 1, text: partLabel(id) })),
    [sys, sex],
  );
  const hasSexParts = useMemo(() => FIGURE.some((p) => p.sex && inSystem(p, sys.key)), [sys]);

  const go = (next: { sys?: string; part?: string | null }, scroll?: "stage" | "panel") => {
    const q = new URLSearchParams(route.query);
    if (next.sys !== undefined) {
      if (next.sys === "all") q.delete("sys");
      else q.set("sys", next.sys);
    }
    if (next.part !== undefined) {
      if (next.part) q.set("part", next.part);
      else q.delete("part");
    }
    const s = q.toString();
    navigate(`/anatomy${s ? `?${s}` : ""}`, { replace: true });
    if (scroll) requestAnimationFrame(() => (scroll === "stage" ? stageRef.current : panelRef.current)?.scrollIntoView({ block: "start", behavior: "smooth" }));
  };

  const select = (id: string | null, scroll?: "stage" | "panel") => {
    if (!id || id === sel) return go({ part: null }, scroll);
    const fig = FIGURE_BY_ID.get(id);
    const inThis = sys.parts.includes(id) || (fig && sys.key !== "all" && inSystem(fig, sys.key));
    go(inThis ? { part: id } : { sys: fig?.sys ?? "all", part: id }, scroll);
  };

  useEffect(() => {
    if (!sel) return;
    const f = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !(e.target instanceof HTMLInputElement)) go({ part: null });
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  });

  const info = sel ? PARTS[sel] : null;
  const selLabel = sel ? labels.find((l) => l.id === sel) : undefined;
  const mine = useMemo(() => (sel ? mineFor(sel, { state, asOf }) : []), [sel, state, asOf]);
  const wideH = Math.round(Math.min(900, Math.max(600, vh - 200)));
  const narrowH = sys.box[3] / sys.box[2] > 1.9 ? 600 : 440;
  const sysPlate = sys.key === "all" ? undefined : SYSTEM_PLATE[sys.key];
  const desc = `Numbered parts: ${labels.map((l) => `${l.n} ${l.text}`).join(", ")}.`;

  return (
    <>
      <section className="band compact" aria-labelledby="atlas-title">
        <div className="inner">
          <Label>Anatomy · Atlas</Label>
          <h1 id="atlas-title">
            The body, <em>drawn to learn</em>
          </h1>
          <p className="lead">
            Eleven organ systems on one figure, laid out the way a biology textbook draws them. Pick a system, then tap any part to read what it does, how it works and what your own numbers say about it.
            Seven plates go deeper, from how a meal is digested to how your eye focuses.
          </p>
        </div>
      </section>

      <section className="band tight atlas" aria-label="Atlas">
        <div className="inner">
          <div className="atlas-bar">
            <Label as="h2" id="sys-title">
              Systems
            </Label>
            <div className="chips atlas-chips" role="group" aria-labelledby="sys-title">
              {SYSTEMS_A.map((s, i) => (
                <button key={s.key} type="button" className="chip" aria-pressed={s.key === sys.key} onClick={() => go({ sys: s.key, part: sel && s.parts.includes(sel) ? sel : null })}>
                  {i > 0 && <span className="chip-n">{pad(i)}</span>}
                  {s.name}
                </button>
              ))}
            </div>
          </div>

          <div className="atlas-grid">
            <div className="atlas-stage" ref={stageRef}>
              <div className="atlas-tb">
                <span>
                  <b>A{sysIndex}</b> {sys.title}
                </span>
                <span className="atlas-tb-r">Front view · schematic</span>
              </div>
              <div className="atlas-fig">
                <Figure sys={sys.key} box={sys.box} sex={sex} sel={sel} onSelect={(id) => select(id)} labels={labels} title={`Front view of the body: ${sys.title}`} desc={desc} height={[narrowH, wideH]} />
                <span className="orient orient-r" title="The body's right side">
                  R
                </span>
                <span className="orient orient-l" title="The body's left side">
                  L
                </span>
              </div>
              <div className="atlas-foot">
                <p className="atlas-hint">
                  You are facing the body, so its right side (R) is on your left. {sel ? "Tap the part again or press Escape to deselect." : "Tap a part or a name."}
                </p>
                {hasSexParts && <SexToggle sex={sex} onChange={setSex} />}
              </div>
              {info && selLabel && (
                <div className="atlas-caption">
                  <span className="ac-n">{pad(selLabel.n)}</span>
                  <span className="ac-t">
                    <b>{info.name}.</b> {info.what}
                  </span>
                  <button type="button" className="textbtn" onClick={() => panelRef.current?.scrollIntoView({ block: "start", behavior: "smooth" })}>
                    Details
                  </button>
                </div>
              )}
            </div>

            <aside className="atlas-panel" ref={panelRef} aria-live="polite" aria-labelledby="ap-title">
              {info && sel ? (
                <PartCard
                  id={sel}
                  info={info}
                  sys={sys}
                  n={selLabel?.n}
                  of={labels.length}
                  mine={mine}
                  onClose={() => select(null)}
                  onSystem={(k) => go({ sys: k, part: sel })}
                  prev={selLabel && selLabel.n > 1 ? labels[selLabel.n - 2] : undefined}
                  next={selLabel && selLabel.n < labels.length ? labels[selLabel.n] : undefined}
                  onStep={(id) => select(id)}
                />
              ) : (
                <div className="ap-card">
                  <Label>{sysIndex === 0 ? "Overview" : `System ${pad(sysIndex)} of ${SYSTEMS_A.length - 1}`}</Label>
                  <h2 className="smaller" id="ap-title">
                    {sys.title}
                  </h2>
                  <p className="ap-what">{sys.what}</p>
                  {sys.facts.length > 0 && <FactList facts={sys.facts} />}
                  <h3 className="label ap-h">Parts on this sheet</h3>
                  <ol className="ap-list">
                    {labels.map((l) => (
                      <li key={l.id}>
                        <button type="button" onClick={() => select(l.id, "stage")}>
                          <span className="ap-n">{pad(l.n)}</span>
                          <span>{PARTS[l.id]?.name ?? l.text}</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                  {sysPlate && (
                    <div className="actions ap-actions">
                      <a className="btn" href={href(`/anatomy/${sysPlate}`)}>
                        Plate {PLATE_BY_ID.get(sysPlate)!.n}: {PLATE_BY_ID.get(sysPlate)!.title}
                      </a>
                    </div>
                  )}
                </div>
              )}
            </aside>
          </div>
        </div>
      </section>

      <section className="band paper compact" aria-labelledby="pl-title">
        <div className="inner">
          <Label>Parts list · {sys.name}</Label>
          <h2 id="pl-title" className="smaller">
            What each part <em>does</em>
          </h2>
          <div className="sheet-scroll">
            <table className="sheet ev-table parts-table">
              <caption>
                Sheet A{sysIndex} · {sys.title} · {labels.length} parts
              </caption>
              <thead>
                <tr>
                  <th scope="col">No.</th>
                  <th scope="col">Part</th>
                  <th scope="col">What it does</th>
                  <th scope="col">Plate</th>
                </tr>
              </thead>
              <tbody>
                {labels.map((l) => {
                  const p = PARTS[l.id];
                  const pl = p?.plate ? PLATE_BY_ID.get(p.plate) : undefined;
                  return (
                    <tr key={l.id}>
                      <td className="ref">{pad(l.n)}</td>
                      <td>
                        <button type="button" className="pt-name" onClick={() => select(l.id, "stage")} aria-pressed={sel === l.id}>
                          {p?.name ?? l.text}
                        </button>
                      </td>
                      <td className="wrap">{p?.what}</td>
                      <td className="pt-plate">
                        {pl ? (
                          <a className="link" href={href(`/anatomy/${pl.id}`)}>
                            {pad(pl.n)} · {pl.title}
                          </a>
                        ) : (
                          <span className="muted">–</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="band alt" aria-labelledby="plates-title">
        <div className="inner">
          <Label>Plates</Label>
          <h2 id="plates-title" className="smaller">
            Seven organs, <em>up close</em>
          </h2>
          <p className="lead">Each plate takes one organ apart: its structure, how it works step by step, its numbers with sources, and what your own data says about it.</p>
          <ul className="plate-cards">
            {PLATES.map((p) => (
              <li key={p.id}>
                <a className="plate-card" href={href(`/anatomy/${p.id}`)}>
                  <span className="pc-fig" aria-hidden="true">
                    <Figure sys={p.sys} box={p.box} sex={sex} compact height={[170, 170]} title={p.title} partClass={(id) => (p.focus.includes(id) ? "is-sel" : "is-dim")} />
                  </span>
                  <span className="pc-n">Plate {pad(p.n)}</span>
                  <span className="pc-t">{p.title}</span>
                  <span className="pc-b">{p.blurb}</span>
                </a>
              </li>
            ))}
            <li>
              <a className="plate-card pc-src" href={href("/evidence")}>
                <span className="pc-n">Sources</span>
                <span className="pc-t">Where the numbers come from</span>
                <span className="pc-b">Every number in the atlas and the plates links to a textbook, guideline or study. The full list, with what each one says, is on the sources page.</span>
              </a>
            </li>
          </ul>
          <p className="muted atlas-src">
            Descriptions follow <Sources ids={["openstaxAP"]} compact />, an open university textbook. Every number links to its source;{" "}
            <a className="link" href={href("/evidence")}>
              see all sources
            </a>
            . The drawings are schematic: positions follow real anatomy, shapes are simplified.
          </p>
        </div>
      </section>
    </>
  );
}

function PartCard({
  id,
  info,
  sys,
  n,
  of,
  mine,
  onClose,
  onSystem,
  prev,
  next,
  onStep,
}: {
  id: string;
  info: PartInfo;
  sys: SystemInfo;
  n?: number;
  of: number;
  mine: Mine[];
  onClose: () => void;
  onSystem: (k: SysKey) => void;
  prev?: FigureLabel;
  next?: FigureLabel;
  onStep: (id: string) => void;
}) {
  const plate = info.plate ? PLATE_BY_ID.get(info.plate) : undefined;
  const others = systemsOf(id).filter((k) => k !== sys.key);
  return (
    <div className="ap-card" key={id}>
      <div className="ap-top">
        <Label>
          {sys.name}
          {n ? ` · ${pad(n)} of ${pad(of)}` : ""}
        </Label>
        <button type="button" className="textbtn" onClick={onClose}>
          All parts
        </button>
      </div>
      <h2 className="smaller" id="ap-title">
        {info.name}
      </h2>
      <p className="ap-what">{info.what}</p>
      <h3 className="label ap-h">How it works</h3>
      <p className="ap-how">{info.how}</p>
      {info.facts && info.facts.length > 0 && (
        <>
          <h3 className="label ap-h">Numbers</h3>
          <FactList facts={info.facts} />
        </>
      )}
      {(mine.length > 0 || hasMine(id)) && (
        <>
          <h3 className="label ap-h">In your body</h3>
          {mine.length ? (
            <MineList items={mine} />
          ) : (
            <p className="muted ap-empty">
              Nothing logged yet that touches this part.{" "}
              <a className="link" href={href("/log")}>
                Log a check-in
              </a>{" "}
              or{" "}
              <a className="link" href={href("/body")}>
                add a measurement
              </a>{" "}
              and it shows here.
            </p>
          )}
        </>
      )}
      {info.care && (
        <>
          <h3 className="label ap-h">Look after it</h3>
          <p className="ap-care">
            {info.care} {info.careSrc && <Sources ids={info.careSrc} compact />}
          </p>
        </>
      )}
      {(others.length > 0 || (info.links && info.links.length > 0)) && (
        <div className="ap-rel">
          {others.length > 0 && (
            <p>
              <span className="ap-rel-k">Also in</span>{" "}
              {others.map((k) => (
                <button key={k} type="button" className="tag quiet ap-tag" onClick={() => onSystem(k)}>
                  {SYSTEM_BY_KEY.get(k)?.name ?? k}
                </button>
              ))}
            </p>
          )}
          {info.links && info.links.length > 0 && (
            <p>
              <span className="ap-rel-k">In Datum</span>{" "}
              {info.links.map((k) => (
                <a key={k} className="tag quiet ap-tag" href={href(`/system/${k}`)}>
                  {SYSTEMS[k].name}
                </a>
              ))}
            </p>
          )}
        </div>
      )}
      {plate && (
        <div className="actions ap-actions">
          <a className="btn" href={href(`/anatomy/${plate.id}`)}>
            Plate {plate.n}: {plate.title}
          </a>
        </div>
      )}
      {(prev || next) && (
        <nav className="ap-step" aria-label="Neighbouring parts">
          {prev ? (
            <button type="button" className="textbtn" onClick={() => onStep(prev.id)}>
              ← {pad(prev.n)} {prev.text}
            </button>
          ) : (
            <span />
          )}
          {next && (
            <button type="button" className="textbtn" onClick={() => onStep(next.id)}>
              {pad(next.n)} {next.text} →
            </button>
          )}
        </nav>
      )}
    </div>
  );
}
