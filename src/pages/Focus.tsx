import { useState } from "react";
import { addDays, fmtLong, fmtShort, today, weekStart } from "../lib/dates";
import { adherence, buildPlan, candidates, confirmedLinks, leverage, leverText } from "../lib/focus";
import { computeReports } from "../lib/scoring";
import { deleteTrial, replan, setTrialStatus, startTrial, toggleTask, toggleTick, useDatum } from "../lib/store";
import { SYSTEMS, balloon } from "../lib/systems";
import { analyzeTrial, trialEnd, TRIAL_IDEAS, TRIAL_METRICS } from "../lib/trials";
import { SYSTEM_IDS, type PlanItem, type TrialMetric } from "../lib/types";
import { Label, Sources, Squares, toast } from "../ui/kit";
import { href } from "../ui/router";

export default function Focus() {
  const state = useDatum();
  const asOf = today();
  const week = weekStart(asOf);
  const plan = state.plans.find((p) => p.weekStart === week) ?? buildPlan(state, asOf);
  const reports = computeReports(state, asOf);
  const checks = confirmedLinks(state, asOf);
  const lever = leverText(plan);
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const ranked = SYSTEM_IDS.map((id) => ({ id, lev: leverage(reports, id, checks), r: reports.systems[id] })).sort((a, b) => b.lev - a.lev);
  const maxLev = Math.max(...ranked.map((x) => x.lev));
  const pool = candidates(state, asOf);
  const trials = [...state.trials].sort((a, b) => (a.start < b.start ? 1 : -1));
  const active = trials.filter((t) => t.status === "active" && trialEnd(t) >= asOf);

  return (
    <>
      <section className="band compact" aria-labelledby="focus-title">
        <div className="inner">
          <Label>
            Focus · week of {fmtShort(week)}
          </Label>
          <h1 id="focus-title">
            {lever.system ? (
              <>
                This week: <em>{SYSTEMS[lever.system].name.toLowerCase()}</em>.
              </>
            ) : (
              <>
                This week: <em>calibrate</em>.
              </>
            )}
          </h1>
          <p className="lead">{lever.reason}</p>
          <ol className="steps plan-steps" aria-label="This week's habits">
            {plan.items.map((item, i) => (
              <PlanRow key={item.id} item={item} index={i} days={days} />
            ))}
          </ol>
          <div className="actions">
            <a className="btn" href={href("/log")}>
              Log today
            </a>
            <button
              type="button"
              className="ghost"
              onClick={() => {
                replan();
                toast("Plan rebuilt from your latest data. Ticks are kept.");
              }}
            >
              Rebuild the plan
            </button>
          </div>
        </div>
      </section>

      {plan.tasks.length > 0 && (
        <section className="band tight alt" aria-labelledby="tasks-title">
          <div className="inner">
            <Label as="h2" id="tasks-title">
              One-off tasks
            </Label>
            <ul className="task-list">
              {plan.tasks.map((t) => (
                <li key={t.id} className={t.done ? "is-done" : ""}>
                  <label className="check">
                    <input type="checkbox" checked={!!t.done} onChange={() => toggleTask(t.id)} />
                    <span>
                      <b>{t.title}</b>
                      {t.system && <span className="tag quiet">{SYSTEMS[t.system].name}</span>}
                    </span>
                  </label>
                  <p className="muted">{t.why}</p>
                  <details>
                    <summary className="textbtn">How</summary>
                    <ul className="how">
                      {t.how.map((h) => (
                        <li key={h}>{h}</li>
                      ))}
                    </ul>
                    <Sources ids={t.evidence} compact />
                  </details>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="band" aria-labelledby="lev-title">
        <div className="inner">
          <Label>Leverage</Label>
          <h2 id="lev-title" className="smaller">
            Where one change spreads <em>furthest</em>.
          </h2>
          <p className="lead">Leverage counts how many struggling systems a system feeds, and how strongly, with extra weight for links your own data confirms.</p>
          <div className="sheet-scroll">
            <table className="sheet dark-sheet lev-table">
              <caption className="sr-only">Leverage by system</caption>
              <thead>
                <tr>
                  <th scope="col">System</th>
                  <th scope="col">Score</th>
                  <th scope="col">Leverage</th>
                  <th scope="col" className="hide-s">Feeds</th>
                </tr>
              </thead>
              <tbody>
                {ranked.map(({ id, lev, r }) => (
                  <tr key={id} className={plan.lever === id ? "is-lever" : ""}>
                    <td>
                      <a className="link" href={href(`/system/${id}`)}>
                        {balloon(id)} {SYSTEMS[id].name}
                      </a>
                      {plan.lever === id && <span className="tag attn">Lever</span>}
                    </td>
                    <td>{r.score ?? "—"}</td>
                    <td>
                      <span className="lev-bar" aria-hidden="true">
                        <i style={{ width: `${((lev - 1) / Math.max(0.001, maxLev - 1)) * 100}%` }} />
                      </span>
                      <span className="mono">×{lev.toFixed(2)}</span>
                    </td>
                    <td className="wrap muted hide-s">
                      {checks
                        .filter((c) => c.link.from === id)
                        .map((c) => `${SYSTEMS[c.link.to].name}${c.confirmed ? " ✓" : ""}`)
                        .join(", ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small" style={{ marginTop: "var(--space-3)" }}>
            ✓ marks a link confirmed in your own logs. The plan multiplies leverage by how far each system is from tolerance, so a system that already scores well can rank high here without being the lever. {pool.length} possible actions were ranked to build this week's plan.
          </p>
        </div>
      </section>

      <section className="band alt" aria-labelledby="trials-title">
        <div className="inner">
          <Label>Experiments</Label>
          <h2 id="trials-title" className="smaller">
            Test one change on <em>yourself</em>.
          </h2>
          <p className="lead">Change one thing for 14 days. Datum compares it with the 14 days before and tells you whether the difference is bigger than your normal day-to-day noise.</p>
          {trials.length > 0 && (
            <div className="trial-list">
              {trials.map((t) => {
                const res = analyzeTrial(state, t, asOf);
                const m = TRIAL_METRICS[t.metric];
                const tone = res.verdict === "improved" ? "" : res.verdict === "worse" ? "risk" : "quiet";
                return (
                  <article key={t.id} className={`panel trial ${res.verdict === "running" ? "attn" : ""}`}>
                    <p className="label plain">
                      {SYSTEMS[t.system].name} · {m.label} · {fmtShort(t.start)}–{fmtShort(trialEnd(t))}
                    </p>
                    <h3>{t.title}</h3>
                    <p className="muted">{t.hypothesis}</p>
                    <p className="trial-verdict">
                      <span className={`tag ${tone}`}>
                        {res.verdict === "running" ? `Day ${res.dayOf} of ${t.days}` : res.verdict === "improved" ? "Worked" : res.verdict === "worse" ? "Backfired" : res.verdict === "no-change" ? "No clear change" : "Not enough data"}
                      </span>
                      <span>{res.summary}</span>
                    </p>
                    {res.baseline.mean !== null && res.during.mean !== null && (
                      <TrialBars before={res.baseline.mean} during={res.during.mean} max={t.metric === "steps" ? Math.max(res.baseline.mean, res.during.mean) * 1.15 : t.metric === "studyTotal" ? Math.max(res.baseline.mean, res.during.mean) * 1.15 : t.metric === "sleepHours" ? 10 : 5} unit={m.unit} />
                    )}
                    <div className="actions">
                      {t.status === "active" && res.verdict === "running" && (
                        <button type="button" className="ghost" onClick={() => setTrialStatus(t.id, "stopped")}>
                          Stop early
                        </button>
                      )}
                      <button
                        type="button"
                        className="textbtn"
                        onClick={() => {
                          if (confirm(`Delete the experiment "${t.title}"? Your logs stay.`)) deleteTrial(t.id);
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          <NewTrial disabled={active.length >= 2} />
        </div>
      </section>
    </>
  );
}

function PlanRow({ item, index, days }: { item: PlanItem; index: number; days: string[] }) {
  const state = useDatum();
  const asOf = today();
  const a = adherence(item, state, days[0], asOf);
  const ticked = item.ticks.includes(asOf);
  return (
    <li aria-current={index === 0 ? "step" : undefined}>
      <span className="step-body">
        <strong>{item.title}</strong>
        <span className="muted">{item.why}</span>
        <span className="step-meta">
          <Squares marks={a.marks} labels={days.map((d) => fmtLong(d))} />
          <span className="mono small">
            {a.done} of {a.elapsed} day{a.elapsed === 1 ? "" : "s"}
          </span>
          <span className="muted small">{item.measure}</span>
        </span>
        <details>
          <summary className="textbtn">How, and the evidence</summary>
          <ul className="how">
            {item.how.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
          <Sources ids={item.evidence} />
        </details>
      </span>
      <button
        type="button"
        className={`tick ${ticked ? "is-done" : ""}`}
        aria-pressed={ticked}
        onClick={() => toggleTick(item.id, asOf)}
        aria-label={`Mark "${item.title}" done today`}
        title="Mark done today"
      >
        <span aria-hidden="true">{ticked ? "✓" : ""}</span>
      </button>
    </li>
  );
}

function TrialBars({ before, during, max, unit }: { before: number; during: number; max: number; unit: string }) {
  const fmt = (v: number) => (v >= 100 ? Math.round(v).toLocaleString("en-US") : v.toFixed(1));
  return (
    <dl className="trial-bars">
      <div>
        <dt>14 days before</dt>
        <dd>
          <span className="tb" aria-hidden="true">
            <i className="tb-before" style={{ width: `${Math.min(100, (before / max) * 100)}%` }} />
          </span>
          <span className="mono">
            {fmt(before)} {unit}
          </span>
        </dd>
      </div>
      <div>
        <dt>During</dt>
        <dd>
          <span className="tb" aria-hidden="true">
            <i style={{ width: `${Math.min(100, (during / max) * 100)}%` }} />
          </span>
          <span className="mono">
            {fmt(during)} {unit}
          </span>
        </dd>
      </div>
    </dl>
  );
}

function NewTrial({ disabled }: { disabled: boolean }) {
  const state = useDatum();
  const used = new Set(state.trials.map((t) => t.title));
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [metric, setMetric] = useState<TrialMetric>("sleepQuality");
  const [hyp, setHyp] = useState("");
  const [start, setStart] = useState(today());
  if (disabled) return <p className="muted small">Two experiments are running. Finish one before starting another, so you can tell them apart.</p>;
  if (!open) {
    return (
      <div className="trial-ideas">
        <p className="cell-k">Ideas</p>
        <div className="chips">
          {TRIAL_IDEAS.filter((i) => !used.has(i.title)).map((i) => (
            <button
              key={i.title}
              type="button"
              className="chip"
              onClick={() => {
                setTitle(i.title);
                setMetric(i.metric);
                setHyp(i.hypothesis);
                setOpen(true);
              }}
            >
              {i.title}
            </button>
          ))}
          <button type="button" className="chip" onClick={() => setOpen(true)}>
            My own…
          </button>
        </div>
      </div>
    );
  }
  return (
    <form
      className="panel new-trial"
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) return;
        startTrial({ title: title.trim(), metric, system: TRIAL_METRICS[metric].system, start, days: 14, hypothesis: hyp.trim() || `${title.trim()} improves my ${TRIAL_METRICS[metric].label.toLowerCase()}.` });
        toast("Experiment started. Keep checking in daily.");
        setOpen(false);
        setTitle("");
        setHyp("");
      }}
    >
      <p className="label plain">New experiment · 14 days</p>
      <div className="fields">
        <label className="field">
          <span>What will you change?</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={80} />
        </label>
        <label className="field">
          <span>What should it improve?</span>
          <select value={metric} onChange={(e) => setMetric(e.target.value as TrialMetric)}>
            {(Object.keys(TRIAL_METRICS) as TrialMetric[]).map((k) => (
              <option key={k} value={k}>
                {TRIAL_METRICS[k].label} ({SYSTEMS[TRIAL_METRICS[k].system].name})
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Start</span>
          <input type="date" value={start} min={addDays(today(), -7)} max={addDays(today(), 14)} onChange={(e) => setStart(e.target.value || today())} />
        </label>
        <label className="field wide">
          <span>Your hypothesis</span>
          <input value={hyp} onChange={(e) => setHyp(e.target.value)} maxLength={200} placeholder="e.g. A fixed wake time raises my energy." />
        </label>
      </div>
      <div className="actions">
        <button type="submit" className="ghost">
          Start the experiment
        </button>
        <button type="button" className="textbtn" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
