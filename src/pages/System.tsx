import { useMemo, useState, type ReactElement } from "react";
import { bpCategory, healthyWeightRange, measuresOf, milestoneKg, weightSeries, weightTrend } from "../lib/body";
import { addDays, fmtLong, lastNDays, today } from "../lib/dates";
import { astigmatismLabel, axisOrientation, axisText, diopter, hasAntiFatigueNote, latestRx, refractionLabel, rxStatus, sphericalEquivalent } from "../lib/eyes";
import { candidates, confirmedLinks } from "../lib/focus";
import { classifyLab, fmtLabValue, latestLabs, marker, MARKERS } from "../lib/labs";
import { computeReports, dayView, scoreHistory, type DayView, type Driver } from "../lib/scoring";
import { useDatum } from "../lib/store";
import { isNum } from "../lib/stats";
import { SYSTEMS, STATUS_LABEL, balloon } from "../lib/systems";
import { SYSTEM_IDS, type DatumState, type ISODate, type SystemId } from "../lib/types";
import { fmtNum, weightUnit, weightValue } from "../lib/units";
import { AxisDial, RangeBar, TimeChart, type Point } from "../ui/charts";
import type { PlateId } from "../anatomy/parts";
import { PLATE_BY_ID } from "../anatomy/plates";
import { Label, Mark, Sources, StatusText } from "../ui/kit";
import { href } from "../ui/router";
import { fmtDelta } from "../twin/Twin";

const WINDOWS = [
  [28, "4 weeks"],
  [90, "13 weeks"],
] as const;

function series(state: DatumState, asOf: ISODate, days: number, pick: (v: DayView) => number | undefined): Point[] {
  return lastNDays(asOf, days)
    .map((d) => ({ date: d, value: pick(dayView(state, d)) }))
    .filter((p): p is Point => isNum(p.value));
}

/** The anatomy atlas plates that explain the organs behind each system. */
const ATLAS: Record<SystemId, PlateId[]> = {
  learning: ["brain"],
  mood: ["brain"],
  sleep: ["brain"],
  eyes: ["eye"],
  heart: ["heart", "lungs"],
  metabolism: ["digestion", "liver", "kidney"],
  movement: ["heart", "lungs"],
};

export default function SystemPage({ id: raw }: { id?: string }) {
  const state = useDatum();
  const asOf = today();
  const id = (SYSTEM_IDS as readonly string[]).includes(raw ?? "") ? (raw as SystemId) : null;
  const [win, setWin] = useState<number>(28);
  const reports = computeReports(state, asOf);
  const checks = confirmedLinks(state, asOf);
  const actions = useMemo(() => (id ? candidates(state, asOf).filter((c) => c.item.system === id).slice(0, 4) : []), [state, asOf, id]);
  if (!id) {
    return (
      <section className="band">
        <div className="inner narrow">
          <Label>Not found</Label>
          <h2>There's no system by that name.</h2>
          <p style={{ marginTop: "var(--space-4)" }}>
            <a className="btn" href={href("/")}>
              Back to today
            </a>
          </p>
        </div>
      </section>
    );
  }
  const sys = SYSTEMS[id];
  const r = reports.systems[id];
  const hist = scoreHistory(state, id, asOf, 8);
  const start = addDays(asOf, -(win - 1));
  const out = checks.filter((c) => c.link.from === id);
  const inn = checks.filter((c) => c.link.to === id);
  const idx = SYSTEM_IDS.indexOf(id);
  const prevId = SYSTEM_IDS[(idx + SYSTEM_IDS.length - 1) % SYSTEM_IDS.length];
  const nextId = SYSTEM_IDS[(idx + 1) % SYSTEM_IDS.length];

  return (
    <>
      <section className="band compact sys-head" aria-labelledby="sys-title">
        <div className="inner">
          <nav className="crumbs" aria-label="Breadcrumb">
            <a className="link" href={href("/")}>
              Today
            </a>
            <span aria-hidden="true"> / </span>
            <span>
              {balloon(id)} {sys.name}
            </span>
          </nav>
          <div className="sys-title-row">
            <div>
              <Label>
                {balloon(id)} · {sys.domain === "mind" ? "Mind" : "Body"}
              </Label>
              <h1 id="sys-title">{sys.name}</h1>
              <p className="lead">{sys.description}</p>
              <p className="sys-atlas">
                <span className="cell-k">In the anatomy atlas</span>
                {ATLAS[id].map((p) => (
                  <a key={p} className="link" href={href(`/anatomy/${p}`)}>
                    {PLATE_BY_ID.get(p)?.title}
                  </a>
                ))}
              </p>
            </div>
            <div className={`sys-score panel ${r.status === "drift" || r.status === "off" ? "attn" : r.status === "unknown" ? "quiet" : ""}`}>
              <span className="cell-k">Score this week</span>
              <span className={`num ${r.status === "drift" || r.status === "off" ? "attn" : r.status === "unknown" ? "plain" : ""}`}>{r.score ?? "—"}</span>
              <StatusText status={r.status}>
                {STATUS_LABEL[r.status]}
                {r.delta ? ` · ${fmtDelta(r.delta)} on last week` : ""}
              </StatusText>
              <small className="muted">{r.confidence > 0 ? `Based on ${Math.round(r.confidence * 100)}% of the usual readings.` : "No readings yet."}</small>
            </div>
          </div>
          <p className="key">{r.headline}</p>
          {r.alerts.map((a, i) => (
            <p key={i} className={`alert alert-${a.level}`} role={a.level === "urgent" ? "alert" : undefined}>
              <b>{a.level === "urgent" ? "Act now" : a.level === "support" ? "Support" : a.level === "info" ? "Note" : "Check with a clinician"}</b>
              <span>{a.text}</span>
            </p>
          ))}
        </div>
      </section>

      <section className="band tight alt" aria-labelledby="drivers-title">
        <div className="inner">
          <Label as="h2" id="drivers-title">
            What sets the score
          </Label>
          <div className="sheet-scroll">
            <table className="sheet dark-sheet drivers">
              <caption className="sr-only">Score drivers for {sys.name}</caption>
              <thead>
                <tr>
                  <th scope="col">Driver</th>
                  <th scope="col">Now</th>
                  <th scope="col" className="hide-s">Tolerance</th>
                  <th scope="col">Score</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="hide-s">Weight</th>
                </tr>
              </thead>
              <tbody>
                {r.drivers.map((d) => (
                  <DriverRow key={d.id} d={d} />
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small" style={{ marginTop: "var(--space-3)" }}>
            The score is the weighted mean of drivers with a reading. Score history, last 8 weeks:{" "}
            {hist.map((h, i) => (
              <span key={i} className="mono">
                {i ? " · " : ""}
                {h ?? "—"}
              </span>
            ))}
          </p>
        </div>
      </section>

      <section className="band" aria-labelledby="trend-title">
        <div className="inner">
          <div className="section-head">
            <Label as="h2" id="trend-title">
              Readings
            </Label>
            <div className="chips" role="group" aria-label="Time window">
              {WINDOWS.map(([n, l]) => (
                <button key={n} type="button" className="chip" aria-pressed={win === n} onClick={() => setWin(n)}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <SystemCharts id={id} state={state} asOf={asOf} start={start} days={win} />
        </div>
      </section>

      {id === "eyes" && <EyesSheet state={state} asOf={asOf} />}
      {id === "heart" && <LabsSheet state={state} system="heart" />}
      {id === "metabolism" && <LabsSheet state={state} system="metabolism" />}

      <section className="band alt" aria-labelledby="act-title">
        <div className="inner">
          <Label>What to do</Label>
          <h2 id="act-title" className="smaller">
            {actions.length ? (
              <>
                {actions.length === 1 ? "One change" : `${actions.length} changes`}, ranked by <em>leverage</em>.
              </>
            ) : (
              <>
                Nothing to change: <em>hold</em> what you're doing.
              </>
            )}
          </h2>
          <div className="action-list">
            {actions.map(({ item, priority }, i) => (
              <article key={item.id} className={`panel action ${i === 0 ? "attn" : ""}`}>
                <p className="label plain">
                  {item.kind === "task" ? "One-off task" : "Daily habit"} · priority {Math.round(priority)}
                </p>
                <h3>{item.title}</h3>
                <p>{item.why}</p>
                <ul className="how">
                  {item.how.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
                <p className="muted small">
                  <b>Measure:</b> {item.measure}
                </p>
                <Sources ids={item.evidence} compact />
              </article>
            ))}
          </div>
          {actions.length > 0 && (
            <p className="muted small" style={{ marginTop: "var(--space-3)" }}>
              Your weekly plan picks the top habits across all seven systems. <a className="link" href={href("/focus")}>See this week's plan</a>.
            </p>
          )}
        </div>
      </section>

      <section className="band" aria-labelledby="conn-title">
        <div className="inner">
          <Label>Connected systems</Label>
          <h2 id="conn-title" className="smaller">
            What {sys.name.toLowerCase()} <em>feeds</em>, and what feeds it.
          </h2>
          <div className="cells two conn">
            <div>
              <span className="cell-k">Feeds</span>
              <ul className="links-list">
                {out.map((c) => (
                  <li key={c.link.to}>
                    <a className="link" href={href(`/system/${c.link.to}`)}>
                      {SYSTEMS[c.link.to].name}
                    </a>
                    {c.confirmed ? <span className="tag">In your data</span> : <span className="tag quiet">Research</span>}
                    <span className="muted">{c.link.mechanism}</span>
                    {c.confirmed && c.effect && <span className="effect">{c.effect}</span>}
                  </li>
                ))}
                {!out.length && <li className="muted">No outgoing links.</li>}
              </ul>
            </div>
            <div>
              <span className="cell-k">Fed by</span>
              <ul className="links-list">
                {inn.map((c) => (
                  <li key={c.link.from}>
                    <a className="link" href={href(`/system/${c.link.from}`)}>
                      {SYSTEMS[c.link.from].name}
                    </a>
                    {c.confirmed ? <span className="tag">In your data</span> : <span className="tag quiet">Research</span>}
                    <span className="muted">{c.link.mechanism}</span>
                    {c.confirmed && c.effect && <span className="effect">{c.effect}</span>}
                  </li>
                ))}
                {!inn.length && <li className="muted">No incoming links.</li>}
              </ul>
            </div>
          </div>
          <nav className="pager" aria-label="Other systems">
            <a className="ghost" href={href(`/system/${prevId}`)}>
              ← {balloon(prevId)} {SYSTEMS[prevId].name}
            </a>
            <a className="ghost" href={href(`/system/${nextId}`)}>
              {balloon(nextId)} {SYSTEMS[nextId].name} →
            </a>
          </nav>
        </div>
      </section>
    </>
  );
}

function DriverRow({ d }: { d: Driver }) {
  return (
    <tr>
      <td>
        <b>{d.label}</b>
        {d.status === "unknown" && d.hint && <span className="muted small block">{d.hint}</span>}
      </td>
      <td className="ref">{d.value || "—"}</td>
      <td className="ref hide-s">{d.target}</td>
      <td>{d.score ?? "—"}</td>
      <td>
        <span className="status">
          <Mark status={d.status} />
          {STATUS_LABEL[d.status]}
        </span>
      </td>
      <td className="ref hide-s">{Math.round(d.weight * 100)}%</td>
    </tr>
  );
}

function SystemCharts({ id, state, asOf, start, days }: { id: SystemId; state: DatumState; asOf: ISODate; start: ISODate; days: number }) {
  const t = state.targets;
  const p = state.profile;
  const s = (pick: (v: DayView) => number | undefined) => series(state, asOf, days, pick);
  const one = (v: number) => fmtNum(v, 1);
  const int = (v: number) => fmtNum(v, 0);
  const charts: ReactElement[] = [];
  const push = (key: string, title: string, el: ReactElement) =>
    charts.push(
      <figure key={key} className="chart-fig">
        <figcaption className="cell-k">{title}</figcaption>
        {el}
      </figure>,
    );

  if (id === "sleep") {
    push("sh", "Hours asleep", <TimeChart title="Hours asleep" points={s((v) => v.sleepTotal)} start={start} end={asOf} kind="bar" format={one} refs={[{ value: 7, label: "Floor" }, { value: t.sleepHours, label: "Target" }].filter((r, i, a) => i === 0 || r.value !== a[0].value)} yMin={0} />);
    push("sq", "Sleep quality, 1–5", <TimeChart title="Sleep quality" points={s((v) => v.sleepQuality)} start={start} end={asOf} format={int} yMin={1} yMax={5} />);
  } else if (id === "mood") {
    push("m", "Mood, 1–5", <TimeChart title="Mood" points={s((v) => v.mood)} start={start} end={asOf} format={int} yMin={1} yMax={5} />);
    push("st", "Stress, 1–5 (lower is better)", <TimeChart title="Stress" points={s((v) => v.stress)} start={start} end={asOf} format={int} yMin={1} yMax={5} />);
    push("en", "Energy, 1–5", <TimeChart title="Energy" points={s((v) => v.energy)} start={start} end={asOf} format={int} yMin={1} yMax={5} />);
  } else if (id === "learning") {
    push("sm", "Study minutes", <TimeChart title="Study minutes" points={s((v) => v.studyTotal)} start={start} end={asOf} kind="bar" format={int} refs={[{ value: t.studyMinutes, label: "Target" }]} />);
    push("fo", "Focus, 1–5", <TimeChart title="Focus" points={s((v) => v.focus)} start={start} end={asOf} format={int} yMin={1} yMax={5} />);
  } else if (id === "eyes") {
    push("eb", "Eye breaks", <TimeChart title="Eye breaks" points={s((v) => v.eyeBreaksTotal)} start={start} end={asOf} kind="bar" format={int} refs={[{ value: t.eyeBreaks, label: "Target" }]} />);
    push("sc", "Screen hours", <TimeChart title="Screen hours" points={s((v) => v.screenHours)} start={start} end={asOf} kind="bar" format={one} refs={[{ value: t.screenHoursMax, label: "Cap" }]} />);
    push("es", "Eye strain, 1–5 (lower is better)", <TimeChart title="Eye strain" points={s((v) => v.eyeStrain)} start={start} end={asOf} format={int} yMin={1} yMax={5} />);
  } else if (id === "heart") {
    const bp = measuresOf(state, "bp").filter((m) => m.date >= start);
    push("bs", "Blood pressure, systolic (mm Hg)", <TimeChart title="Systolic blood pressure" points={bp.map((m) => ({ date: m.date, value: m.value }))} start={start} end={asOf} format={int} refs={[{ value: 120, label: "Normal under" }, { value: 130, label: "Stage 1" }]} maxGap={30} />);
    push("bd", "Blood pressure, diastolic (mm Hg)", <TimeChart title="Diastolic blood pressure" points={bp.filter((m) => m.value2 !== undefined).map((m) => ({ date: m.date, value: m.value2! }))} start={start} end={asOf} format={int} refs={[{ value: 80, label: "Stage 1" }]} maxGap={30} />);
    push("rh", "Resting pulse (bpm)", <TimeChart title="Resting pulse" points={measuresOf(state, "rhr").filter((m) => m.date >= start).map((m) => ({ date: m.date, value: m.value }))} start={start} end={asOf} format={int} maxGap={30} />);
  } else if (id === "metabolism") {
    const w = weightSeries(state).filter((x) => x.date >= start);
    const trend = weightTrend(state, asOf);
    const refs = trend ? [{ value: weightValue(milestoneKg(trend.current), p), label: "5% milestone" }] : [];
    if (p?.heightCm) {
      const [, hi] = healthyWeightRange(p.heightCm, p.bmiScale);
      refs.push({ value: weightValue(hi, p), label: "Healthy BMI top" });
    }
    push(
      "w",
      `Weight (${weightUnit(p)})`,
      <TimeChart
        title="Weight"
        points={w.map((x) => ({ date: x.date, value: weightValue(x.raw, p) }))}
        trend={w.map((x) => ({ date: x.date, value: weightValue(x.trend, p) }))}
        pointsLabel="Weigh-ins"
        trendLabel="Trend"
        start={start}
        end={asOf}
        format={one}
        refs={refs}
        maxGap={14}
      />,
    );
    push("wa", "Water (L)", <TimeChart title="Water" points={s((v) => v.waterL)} start={start} end={asOf} kind="bar" format={one} refs={[{ value: t.waterL, label: "Target" }]} />);
    push("ve", "Fruit and veg portions", <TimeChart title="Fruit and veg" points={s((v) => v.veg)} start={start} end={asOf} kind="bar" format={int} refs={[{ value: t.veg, label: "Target" }]} />);
  } else if (id === "movement") {
    push("sp", "Steps", <TimeChart title="Steps" points={s((v) => v.steps)} start={start} end={asOf} kind="bar" format={(v) => (v >= 1000 ? `${fmtNum(v / 1000, v % 1000 ? 1 : 0)}k` : int(v))} refs={[{ value: t.steps, label: "Target" }]} />);
    push("am", "Active minutes", <TimeChart title="Active minutes" points={s((v) => v.activeMinutes)} start={start} end={asOf} kind="bar" format={int} refs={[{ value: Math.round(t.activeMinutesWeek / 7), label: "Daily share" }]} />);
  }
  return <div className="chart-grid">{charts}</div>;
}

function EyesSheet({ state, asOf }: { state: DatumState; asOf: ISODate }) {
  const rx = latestRx(state);
  if (!rx) {
    return (
      <section className="band paper" aria-labelledby="rx-title">
        <div className="inner">
          <Label>Prescription</Label>
          <h2 id="rx-title" className="smaller">
            No prescription on file.
          </h2>
          <p className="lead">If you wear glasses or contacts, add your prescription to track exam dates and expiry.</p>
          <p style={{ marginTop: "var(--space-4)" }}>
            <a className="ghost" href={href("/body#rx")}>
              Add a prescription
            </a>
          </p>
        </div>
      </section>
    );
  }
  const st = rxStatus(rx, asOf);
  const sides = [
    ["OD", "Right eye", rx.od],
    ["OS", "Left eye", rx.os],
  ] as const;
  return (
    <section className="band paper" aria-labelledby="rx-title">
      <div className="inner">
        <Label>Prescription</Label>
        <h2 id="rx-title" className="smaller">
          Exam {fmtLong(rx.examDate)}
          {rx.provider ? `, ${rx.provider}` : ""}.
        </h2>
        <div className="sheet-scroll">
          <table className="sheet rx-sheet">
            <caption>Glasses prescription</caption>
            <thead>
              <tr>
                <th scope="col">Eye</th>
                <th scope="col">SPH</th>
                <th scope="col">CYL</th>
                <th scope="col">AXIS</th>
                <th scope="col">ADD</th>
                <th scope="col" className="hide-s">Spherical equivalent</th>
                <th scope="col" className="hide-s">Reading</th>
              </tr>
            </thead>
            <tbody>
              {sides.map(([code, name, side]) => {
                const se = sphericalEquivalent(side);
                const orient = axisOrientation(side);
                return (
                  <tr key={code}>
                    <td>
                      {code} <span className="muted">{name}</span>
                    </td>
                    <td className="ref">{diopter(side.sph)}</td>
                    <td className="ref">{side.cyl ? diopter(side.cyl) : "—"}</td>
                    <td className="ref">{side.cyl ? axisText(side.axis) : "—"}</td>
                    <td className="ref">{side.add ? diopter(side.add) : "—"}</td>
                    <td className="ref hide-s">{diopter(se)}</td>
                    <td className="wrap hide-s">
                      {refractionLabel(se)}
                      {side.cyl ? `; ${astigmatismLabel(side.cyl).toLowerCase()}${orient ? `, ${orient}` : ""}` : ""}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="rx-extra">
          <div className="dials" aria-label="Cylinder axes">
            {sides.map(([code, name, side]) => (
              <figure key={code}>
                <AxisDial axis={side.cyl ? side.axis : undefined} label={name} />
                <figcaption className="mono small">
                  {code} · {side.cyl ? axisText(side.axis) : "no cylinder"}
                </figcaption>
              </figure>
            ))}
          </div>
          <dl className="rx-facts">
            <div>
              <dt>Next exam</dt>
              <dd>
                {fmtLong(st.examDue)} · {st.examOverdue ? <b className="risk-text">overdue by {-st.daysToExam} days</b> : `in ${st.daysToExam} days`}
              </dd>
            </div>
            <div>
              <dt>Prescription expires</dt>
              <dd>
                {fmtLong(st.expiry)} · {st.expired ? <b className="risk-text">expired</b> : `in ${st.daysToExpiry} days`}
              </dd>
            </div>
            {(rx.pdRight || rx.pdLeft || rx.pdTotal) && (
              <div>
                <dt>Pupillary distance</dt>
                <dd>
                  {rx.pdRight && rx.pdLeft ? `${rx.pdRight} / ${rx.pdLeft} mm (${fmtNum(rx.pdRight + rx.pdLeft, 1)} mm total)` : `${rx.pdTotal ?? rx.pdRight ?? rx.pdLeft} mm`}
                </dd>
              </div>
            )}
            {rx.drivingRestriction && (
              <div>
                <dt>Driving</dt>
                <dd>Corrective lenses are required to drive. Keep a spare pair in the car.</dd>
              </div>
            )}
            {rx.notes && (
              <div>
                <dt>Exam notes</dt>
                <dd>
                  {rx.notes}
                  {hasAntiFatigueNote(rx) ? " Ask whether your lenses include this add for screen and study work." : ""}
                </dd>
              </div>
            )}
          </dl>
        </div>
        <p className="muted small" style={{ marginTop: "var(--space-3)" }}>
          Axis uses the standard optician notation: 0° and 180° are horizontal, 90° is vertical. Spherical equivalent is sphere plus half the cylinder.
        </p>
      </div>
    </section>
  );
}

function LabsSheet({ state, system }: { state: DatumState; system: SystemId }) {
  const all = latestLabs(state);
  const rows = MARKERS.filter((m) => m.system === system && all.has(m.key)).map((m) => ({ def: m, r: all.get(m.key)! }));
  const bp = system === "heart" ? measuresOf(state, "bp").at(-1) : undefined;
  if (!rows.length && !bp) {
    return (
      <section className="band paper" aria-labelledby="labs-title">
        <div className="inner">
          <Label>Labs</Label>
          <h2 id="labs-title" className="smaller">
            No lab results yet.
          </h2>
          <p className="lead">Paste or photograph a lab report to add {system === "heart" ? "lipids" : "blood sugar, HbA1c and vitamins"}.</p>
          <p style={{ marginTop: "var(--space-4)" }}>
            <a className="ghost" href={href("/body#labs")}>
              Add lab results
            </a>
          </p>
        </div>
      </section>
    );
  }
  return (
    <section className="band paper" aria-labelledby="labs-title">
      <div className="inner">
        <Label>{system === "heart" ? "Blood pressure and lipids" : "Labs"}</Label>
        <h2 id="labs-title" className="smaller">
          Latest results against the guideline <em>bands</em>.
        </h2>
        <div className="sheet-scroll">
          <table className="sheet labs-sheet">
            <caption>Latest results</caption>
            <thead>
              <tr>
                <th scope="col">Marker</th>
                <th scope="col" className="hide-s">Date</th>
                <th scope="col">Value</th>
                <th scope="col" className="hide-s">Against the band</th>
                <th scope="col">Reading</th>
              </tr>
            </thead>
            <tbody>
              {bp &&
                (() => {
                  const c = bpCategory(bp.value, bp.value2 ?? 0);
                  return (
                    <tr>
                      <td>Blood pressure</td>
                      <td className="ref hide-s">{fmtLong(bp.date)}</td>
                      <td className="ref">
                        {bp.value}/{bp.value2} mm Hg
                      </td>
                      <td className="hide-s">
                        <RangeBar value={bp.value} lo={90} hi={120} level={c.level} label={`Systolic ${bp.value}; normal below 120`} />
                      </td>
                      <td>
                        <span className="status">
                          <Mark status={c.level} />
                          {c.label}
                        </span>
                      </td>
                    </tr>
                  );
                })()}
              {rows.map(({ def, r }) => {
                const v = classifyLab(r, state.profile);
                return (
                  <tr key={def.key}>
                    <td>
                      {def.name}
                      <span className="muted small block">{def.about.split(". ")[0]}.</span>
                    </td>
                    <td className="ref hide-s">{fmtLong(r.date)}</td>
                    <td className="ref">
                      {fmtLabValue(r)} {marker(r.marker)?.unit}
                    </td>
                    <td className="hide-s">
                      <RangeBar value={r.value} lo={v.range[0]} hi={v.range[1]} level={v.level} label={`${def.name} ${fmtLabValue(r)}; ${v.label}`} />
                    </td>
                    <td>
                      <span className="status">
                        <Mark status={v.level} />
                        {v.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="muted small" style={{ marginTop: "var(--space-3)" }}>
          Bands follow published guidelines, not your lab's printed range. A result outside a band is a reason to talk to a clinician, not a diagnosis. <a className="link" href={href("/body#labs")}>All lab results</a>
        </p>
      </div>
    </section>
  );
}
