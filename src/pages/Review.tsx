import { useState } from "react";
import { addDays, fmtLong, fmtShort, isISODate, isoWeek, today, weekStart } from "../lib/dates";
import { confirmedLinks } from "../lib/focus";
import { weeklyReview } from "../lib/review";
import { computeReports, statusOf } from "../lib/scoring";
import { getApiKey, useDatum, useMeta } from "../lib/store";
import { SYSTEMS, STATUS_LABEL, balloon } from "../lib/systems";
import { fmtHours, fmtMinutes, fmtSteps, signed } from "../lib/units";
import type { CoachReview } from "../lib/ai/claude";
import { Label, Loading, Mark } from "../ui/kit";
import { href } from "../ui/router";
import { fmtDelta } from "../twin/Twin";

const coachCache = new Map<string, CoachReview>();

export default function Review({ date: param }: { date?: string }) {
  const state = useDatum();
  const meta = useMeta();
  const asOf = today();
  const day = param && isISODate(param) && param <= asOf ? param : asOf;
  const start = weekStart(day);
  const rev = weeklyReview(state, day, asOf);
  const wk = isoWeek(start);
  const isCurrent = start === weekStart(asOf);
  const overallDelta = rev.overall.delta;
  const [coach, setCoach] = useState<CoachReview | null>(() => coachCache.get(start) ?? null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const t = rev.totals;
  const hasData = t.checkins > 0 || rev.rows.some((r) => r.score !== null);

  const askCoach = async () => {
    setErr(null);
    const key = await getApiKey();
    if (!key) {
      setErr("Add your Anthropic API key in Settings first.");
      return;
    }
    setBusy(true);
    try {
      const { coachReview } = await import("../lib/ai/claude");
      const reports = computeReports(state, rev.end < asOf ? rev.end : asOf);
      const links = confirmedLinks(state, asOf).filter((c) => c.confirmed && c.effect);
      // Numbers only: no name, no notes, no free text from the log.
      const payload = {
        week: { start: rev.start, end: rev.end, inProgress: isCurrent },
        goals: state.profile?.goals ?? [],
        targets: state.targets,
        overall: rev.overall,
        systems: rev.rows.map((r) => ({
          system: SYSTEMS[r.id].name,
          score: r.score,
          lastWeek: r.prev,
          status: STATUS_LABEL[statusOf(r.score)],
          drivers: reports.systems[r.id].drivers.filter((d) => d.score !== null).map((d) => ({ driver: d.label, value: d.value, target: d.target, score: d.score })),
          clinicianFlags: reports.systems[r.id].alerts.filter((a) => a.level !== "info").map((a) => a.text),
        })),
        totals: t,
        plan: rev.adherence,
        confirmedPatterns: links.map((c) => c.effect),
      };
      const out = await coachReview(key, payload, state.settings.aiModel);
      coachCache.set(start, out);
      setCoach(out);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "The coach review failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section className="band compact no-print" aria-labelledby="rev-title">
        <div className="inner">
          <Label>
            Weekly review · {wk.year} week {wk.week}
          </Label>
          <h1 id="rev-title">
            {rev.overall.score !== null ? (
              <>
                Week {wk.week}: <em>{rev.overall.score}</em>
                {overallDelta !== null && overallDelta !== 0 ? `, ${overallDelta > 0 ? "up" : "down"} ${Math.abs(overallDelta)}` : ""}.
              </>
            ) : (
              <>
                Week {wk.week}: <em>no data</em> yet.
              </>
            )}
          </h1>
          <p className="lead">
            {fmtLong(rev.start)} to {fmtLong(rev.end)}
            {isCurrent ? ", so far" : ""}. {t.checkins} check-in{t.checkins === 1 ? "" : "s"}.
          </p>
          <nav className="pager" aria-label="Weeks">
            <a className="ghost" href={href(`/review/${addDays(start, -7)}`)}>
              ← Week {isoWeek(addDays(start, -7)).week}
            </a>
            {!isCurrent ? (
              <a className="ghost" href={href(`/review/${addDays(start, 7)}`)}>
                Week {isoWeek(addDays(start, 7)).week} →
              </a>
            ) : (
              <span />
            )}
          </nav>
        </div>
      </section>

      <section className="band paper review-sheet" aria-labelledby="sheet-title">
        <div className="inner">
          <div className="print-head">
            <p className="label">Datum · weekly review</p>
            <h2 id="sheet-title" className="smaller">
              {fmtShort(rev.start)}–{fmtShort(rev.end)}: overall <em>{rev.overall.score ?? "—"}</em>
            </h2>
          </div>
          {!hasData ? (
            <p className="lead">Nothing was logged this week.</p>
          ) : (
            <>
              <div className="sheet-scroll">
                <table className="sheet">
                  <caption>Scores by system</caption>
                  <thead>
                    <tr>
                      <th scope="col">System</th>
                      <th scope="col" className="hide-s">Last week</th>
                      <th scope="col">This week</th>
                      <th scope="col">Change</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rev.rows.map((r) => {
                      const st = statusOf(r.score);
                      return (
                        <tr key={r.id}>
                          <td>
                            {balloon(r.id)} {SYSTEMS[r.id].name}
                          </td>
                          <td className="ref hide-s">{r.prev ?? "—"}</td>
                          <td>{r.score ?? "—"}</td>
                          <td className="ref">{r.delta !== null && r.delta !== 0 ? fmtDelta(r.delta) : "—"}</td>
                          <td>
                            <span className="status">
                              <Mark status={st} />
                              {STATUS_LABEL[st]}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="cells four review-cells">
                <div>
                  <span className="cell-k">Sleep</span>
                  <span className="num plain">{t.avgSleep !== null ? fmtHours(t.avgSleep) : "—"}</span>
                  <small>average a night</small>
                </div>
                <div>
                  <span className="cell-k">Study</span>
                  <span className="num plain">{fmtMinutes(t.studyMinutes)}</span>
                  <small>{t.eyeBreaks} eye breaks</small>
                </div>
                <div>
                  <span className="cell-k">Movement</span>
                  <span className="num plain">{t.avgSteps !== null ? fmtSteps(t.avgSteps) : "—"}</span>
                  <small>
                    steps a day · {t.activeMinutes} active min · {t.strength} strength
                  </small>
                </div>
                <div>
                  <span className="cell-k">Weight trend</span>
                  <span className="num plain">{t.weightChange !== null ? signed(t.weightChange, 1) : "—"}</span>
                  <small>kg this week</small>
                </div>
              </div>
              <div className="cells two review-lists">
                <div>
                  <span className="cell-k">Went well</span>
                  {rev.wins.length ? (
                    <ul className="plain-list">
                      {rev.wins.map((w) => (
                        <li key={w}>{w}</li>
                      ))}
                    </ul>
                  ) : (
                    <small>No big moves this week. Consistency counts too.</small>
                  )}
                </div>
                <div>
                  <span className="cell-k">Watch</span>
                  {rev.watch.length ? (
                    <ul className="plain-list">
                      {rev.watch.map((w) => (
                        <li key={w}>{w}</li>
                      ))}
                    </ul>
                  ) : (
                    <small>Nothing slipped.</small>
                  )}
                </div>
              </div>
              {rev.adherence.length > 0 && (
                <div className="sheet-scroll">
                  <table className="sheet">
                    <caption>The week's plan</caption>
                    <thead>
                      <tr>
                        <th scope="col">Habit</th>
                        <th scope="col">Days kept</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rev.adherence.map((a) => (
                        <tr key={a.title}>
                          <td className="wrap">{a.title}</td>
                          <td className="ref">
                            {a.done} of {a.elapsed}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
          <p className="actions no-print" style={{ marginTop: "var(--space-4)" }}>
            <button type="button" className="ghost" onClick={() => window.print()}>
              Print or save as PDF
            </button>
          </p>
        </div>
      </section>

      <section className="band no-print" aria-labelledby="coach-title" id="coach">
        <div className="inner narrow">
          <Label>Coach</Label>
          <h2 id="coach-title" className="smaller">
            A second <em>opinion</em> on your week.
          </h2>
          {coach ? (
            <div className="coach">
              <p className="key">{coach.headline}</p>
              <p className="cell-k">What stands out</p>
              <ul className="plain-list">
                {coach.observations.map((o) => (
                  <li key={o}>{o}</li>
                ))}
              </ul>
              <p className="cell-k">Next week</p>
              <ol className="plain-list">
                {coach.nextWeek.map((o) => (
                  <li key={o}>{o}</li>
                ))}
              </ol>
              <p className="coach-q">{coach.question}</p>
              <p className="muted small">Written by Claude from this week's numbers. Not medical advice.</p>
            </div>
          ) : (
            <>
              <p className="lead">Claude reads this week's scores and totals (numbers only, never your notes or name) and writes a short review with two or three things to try next week.</p>
              {busy ? (
                <Loading>Claude is reading your week</Loading>
              ) : (
                <p className="actions">
                  <button type="button" className="btn" disabled={!meta.hasKey || !hasData} onClick={() => void askCoach()}>
                    Ask Claude for a review
                  </button>
                  {!meta.hasKey && (
                    <a className="textbtn" href={href("/settings#ai")}>
                      Add an API key first
                    </a>
                  )}
                </p>
              )}
            </>
          )}
          {err && (
            <p className="err-text" role="alert">
              {err}
            </p>
          )}
        </div>
      </section>
    </>
  );
}
