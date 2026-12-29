import { useMemo } from "react";
import { addDays, fmtLong, isoWeek, today, weekStart, weekdayLetter } from "../lib/dates";
import { adherence, buildPlan, confirmedLinks, itemDone, leverText } from "../lib/focus";
import { revisions } from "../lib/revisions";
import { computeReports, scoreHistory } from "../lib/scoring";
import { setSettings, toggleTick, useDatum } from "../lib/store";
import { SYSTEMS, STATUS_LABEL, balloon } from "../lib/systems";
import { SYSTEM_IDS } from "../lib/types";
import { fmtLength, fmtNum, fmtWeight } from "../lib/units";
import { Spark } from "../ui/charts";
import Diagram from "../ui/Diagram";
import { Label, Squares, StatusText } from "../ui/kit";
import { href, navigate } from "../ui/router";
import { twinInput } from "../ui/twinInput";
import Twin, { fmtDelta } from "../twin/Twin";

export default function Home() {
  const state = useDatum();
  const asOf = today();
  const reports = computeReports(state, asOf);
  const week = weekStart(asOf);
  const plan = state.plans.find((p) => p.weekStart === week) ?? buildPlan(state, asOf);
  const checks = confirmedLinks(state, asOf);
  const twin = useMemo(() => twinInput(state, reports, asOf), [state, reports, asOf]);
  const lever = leverText(plan);
  const calibrating = plan.items[0]?.checkKey === "checkin";
  const top = plan.items.find((i) => i.system);
  const proof = top?.why.match(/In your data: (.*)$/)?.[1];
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const alerts = SYSTEM_IDS.flatMap((id) => reports.systems[id].alerts.filter((a) => a.level !== "info").map((a) => ({ id, ...a })));
  const revs = revisions(state);
  const loggedToday = state.days[asOf] !== undefined;

  return (
    <>
      <section className="hero home-hero" aria-labelledby="home-title">
        <div className="hero-art">
          <Twin
            {...twin}
            mode={state.settings.twinMode}
            onModeChange={(m) => setSettings({ twinMode: m })}
            onOpen={(id) => navigate(`/system/${id}`)}
          />
        </div>
        <div className="hero-text">
          <p className="label">
            Week {isoWeek(asOf).week} · Rev {twin.title?.rev}
          </p>
          {calibrating ? (
            <h1 id="home-title">
              Calibrate your <em>drawing</em>.
            </h1>
          ) : (
            <h1 id="home-title">
              Start with <em>{lever.system ? SYSTEMS[lever.system].name.toLowerCase() : "the basics"}</em>.
            </h1>
          )}
          <p className="lead">
            {calibrating
              ? `A 60-second check-in each day for 5 days lets Datum see your patterns. Until then, uncalibrated systems are drawn with dashed callouts.`
              : lever.reason}
          </p>
          {proof && <p className="key">In your data: {proof}</p>}
          <div className="actions">
            <a className="btn" href={href("/log")}>
              {loggedToday ? "Update today" : "Log today"}
            </a>
            <a className="textbtn" href={href("/focus")}>
              Open the week plan
            </a>
          </div>
        </div>
      </section>

      <section className="band tight raised" aria-labelledby="week-title">
        <div className="inner week-band">
          <div className="week-head">
            <p className="label" id="week-title">
              This week · {plan.items.length} habit{plan.items.length === 1 ? "" : "s"}
            </p>
            <p className="muted small">Tick a habit when you've done it. Most also tick themselves from your check-in.</p>
          </div>
          <ol className="steps home-steps" aria-label="This week's focus">
            {plan.items.map((item, idx) => {
              const done = itemDone(item, state, asOf);
              const a = adherence(item, state, week, asOf);
              const current = idx === plan.items.findIndex((i) => itemDone(i, state, asOf) !== true);
              return (
                <li key={item.id} aria-current={current ? "step" : undefined}>
                  <span className="step-body">
                    <strong>{item.title}</strong>
                    <span className="step-meta">
                      <Squares marks={a.marks} labels={days.map((d) => fmtLong(d))} />
                      <span className="muted">{item.measure}</span>
                    </span>
                    {item.checkKey ? (
                      <span className="muted small">{done === true ? "Done today, from your log." : done === false ? "Not yet today." : "Counts from today's log."}</span>
                    ) : null}
                  </span>
                  <button
                    type="button"
                    className={`tick ${item.ticks.includes(asOf) || done === true ? "is-done" : ""}`}
                    aria-pressed={item.ticks.includes(asOf)}
                    onClick={() => toggleTick(item.id, asOf)}
                    aria-label={`Mark "${item.title}" done today`}
                    title="Mark done today"
                  >
                    <span aria-hidden="true">{item.ticks.includes(asOf) || done === true ? "✓" : ""}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {alerts.length > 0 && (
        <section className="band tight raised" aria-label="Alerts">
          <div className="inner alerts">
            {alerts.map((a, i) => (
              <p key={i} className={`alert alert-${a.level}`} role={a.level === "urgent" ? "alert" : undefined}>
                <b>{a.level === "urgent" ? "Act now" : a.level === "support" ? "Support" : "Check with a clinician"}</b>
                <span>{a.text}</span>
                <a className="textbtn" href={href(`/system/${a.id}`)}>
                  {SYSTEMS[a.id].name} →
                </a>
              </p>
            ))}
          </div>
        </section>
      )}

      <section className="band compact alt" aria-labelledby="systems-title">
        <div className="inner">
          <Label>Seven systems</Label>
          <h2 id="systems-title">
            {reports.overall.score !== null ? (
              <>
                Overall <em>{reports.overall.score}</em>, {STATUS_LABEL[reports.overall.status].toLowerCase()}.
              </>
            ) : (
              <>
                Nothing is <em>measured</em> yet.
              </>
            )}
          </h2>
          <p className="lead">
            {reports.overall.calibrated} of 7 systems calibrated.
            {reports.overall.delta !== null && reports.overall.delta !== 0 ? ` ${reports.overall.delta > 0 ? "Up" : "Down"} ${Math.abs(reports.overall.delta)} on last week.` : ""} Each score is 0–100: 75 or more is in tolerance, 55–74 is drifting.
          </p>
          <div className="cells systems-cells" style={{ marginTop: "var(--space-4)" }}>
            {SYSTEM_IDS.map((id) => {
              const r = reports.systems[id];
              return (
                <a key={id} className="cell-link sys-cell" href={href(`/system/${id}`)}>
                  <span className="cell-k">
                    {balloon(id)} · {SYSTEMS[id].domain}
                  </span>
                  <h3>{SYSTEMS[id].name}</h3>
                  <span className="sys-row">
                    <span className={`num ${r.status === "drift" || r.status === "off" ? "attn" : r.status === "unknown" ? "plain" : ""}`}>{r.score ?? "—"}</span>
                    <Spark values={scoreHistory(state, id, asOf, 8)} label={`${SYSTEMS[id].name}, last 8 weeks`} />
                  </span>
                  <StatusText status={r.status}>
                    {STATUS_LABEL[r.status]}
                    {r.delta ? ` · ${fmtDelta(r.delta)}` : ""}
                  </StatusText>
                  <small>{r.headline}</small>
                </a>
              );
            })}
            <a className="cell-link sys-cell sys-cell-more" href={href("/log")}>
              <span className="cell-k">This week</span>
              <h3>Check-ins</h3>
              <span className="num plain">
                {days.filter((d) => d <= asOf && state.days[d]).length}
                <span className="of">/{days.filter((d) => d <= asOf).length}</span>
              </span>
              <span className="week-letters" aria-hidden="true">
                {days.map((d) => (
                  <i key={d} className={state.days[d] ? "on" : d > asOf ? "future" : ""}>
                    {weekdayLetter(d)}
                  </i>
                ))}
              </span>
              <small>{loggedToday ? "Today is logged." : "Today isn't logged yet."}</small>
            </a>
          </div>
          <p className="home-atlas">
            Behind the scores:{" "}
            <a className="link" href={href("/anatomy")}>
              the anatomy atlas
            </a>{" "}
            draws each organ and walks through how it works, from digestion to the retina.
          </p>
        </div>
      </section>

      <section className="band compact" aria-labelledby="links-title">
        <div className="inner">
          <Label>How they connect</Label>
          <h2 id="links-title">
            Fix the <em>cause</em>, not the symptom.
          </h2>
          <p className="lead">
            Each line is a link from research. Datum checks your own logs for the same pattern and draws the line solid once it shows up. Your weekly plan starts where one change helps the most systems.
          </p>
          <Diagram reports={reports} checks={checks} lever={plan.lever} />
        </div>
      </section>

      <section className="band compact paper" aria-labelledby="rev-title">
        <div className="inner">
          <Label>Revisions</Label>
          <h2 id="rev-title" className="smaller">
            Each week you measure, the drawing gets a new <em>revision</em>.
          </h2>
          {revs.length ? (
            <div className="sheet-scroll">
              <table className="sheet">
                <caption>Revision history</caption>
                <thead>
                  <tr>
                    <th scope="col">Rev</th>
                    <th scope="col">Date</th>
                    <th scope="col" className="hide-s">Weight</th>
                    <th scope="col" className="hide-s">Waist</th>
                    <th scope="col" className="hide-s">BMI</th>
                    <th scope="col">Changes</th>
                    <th scope="col">Waist ÷ height</th>
                  </tr>
                </thead>
                <tbody>
                  {[...revs]
                    .reverse()
                    .slice(0, 8)
                    .map((r) => (
                      <tr key={r.letter}>
                        <td>{r.letter}</td>
                        <td className="ref">{fmtLong(r.date)}</td>
                        <td className="ref hide-s">{r.weightKg !== undefined ? fmtWeight(r.weightKg, state.profile) : "—"}</td>
                        <td className="ref hide-s">{r.waistCm !== undefined ? fmtLength(r.waistCm, state.profile) : "—"}</td>
                        <td className="ref hide-s">{r.bmi !== undefined ? fmtNum(r.bmi, 1) : "—"}</td>
                        <td className="wrap">{r.changes.join(", ")}</td>
                        <td>
                          {r.whtr !== undefined ? fmtNum(r.whtr, 2) : "—"}
                          {r.whtrEstimated && r.whtr !== undefined ? <span className="tag quiet est">est.</span> : null}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="lead">No measurements yet. Add your weight and waist to issue Rev A.</p>
          )}
          <p className="actions" style={{ marginTop: "var(--space-4)" }}>
            <a className="ghost" href={href("/body")}>
              Add a measurement
            </a>
            <span className="muted small">
              The waist is drawn dashed until you measure it; until then its shape is estimated from BMI.
            </span>
          </p>
        </div>
      </section>
    </>
  );
}
