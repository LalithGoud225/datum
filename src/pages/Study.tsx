import { useState } from "react";
import { addDays, fmtLong, fmtShort, lastNDays, today } from "../lib/dates";
import { dayView } from "../lib/scoring";
import { deleteSession, setSettings, useDatum } from "../lib/store";
import {
  askNotifications,
  BREAK_EVERY_MS,
  discard,
  elapsedOf,
  finish,
  fmtClock,
  notificationsOn,
  notificationsSupported,
  pause,
  resume,
  save,
  start,
  takeBreakNow,
  useNow,
  useTimer,
} from "../lib/timer";
import { fmtMinutes } from "../lib/units";
import { TimeChart } from "../ui/charts";
import { Label, Scale, Sources, toast } from "../ui/kit";

const BLOCKS = [25, 45, 50, 90];

export default function Study() {
  const state = useDatum();
  const asOf = today();
  const v = dayView(state, asOf);
  const target = state.targets.studyMinutes;
  const recent = [...state.sessions].sort((a, b) => b.startedAt - a.startedAt).slice(0, 12);
  const start28 = addDays(asOf, -27);
  const perDay = lastNDays(asOf, 28)
    .map((d) => ({ date: d, value: dayView(state, d).studyTotal ?? 0 }))
    .filter((p) => p.value > 0);
  const days7 = lastNDays(asOf, 7).filter((d) => (dayView(state, d).studyTotal ?? 0) >= 25).length;

  return (
    <>
      <section className="band compact" aria-labelledby="study-title">
        <div className="inner study-grid">
          <div>
            <Label>Study</Label>
            <h1 id="study-title">
              Study in <em>blocks</em>, rest your eyes.
            </h1>
            <p className="lead">Pick a block and start. Every 20 minutes Datum prompts a 20-second eye break: look at something about 20 feet (6 metres) away. Minutes and breaks go straight into today's log.</p>
            <div className="cells three" style={{ marginTop: "var(--space-4)" }}>
              <div>
                <span className="cell-k">Today</span>
                <span className={`num ${(v.studyTotal ?? 0) >= target ? "" : "plain"}`}>{fmtMinutes(v.studyTotal ?? 0)}</span>
                <small>of {fmtMinutes(target)} target</small>
              </div>
              <div>
                <span className="cell-k">Eye breaks today</span>
                <span className="num plain">{v.eyeBreaksTotal ?? 0}</span>
                <small>of {state.targets.eyeBreaks} target</small>
              </div>
              <div>
                <span className="cell-k">Study days, last 7</span>
                <span className="num plain">{days7}</span>
                <small>of {state.targets.studyDays} target (25 min or more)</small>
              </div>
            </div>
          </div>
          <TimerPanel />
        </div>
      </section>

      <section className="band alt" aria-labelledby="hist-title">
        <div className="inner">
          <Label>History</Label>
          <h2 id="hist-title" className="smaller">
            Little and often beats <em>cramming</em>.
          </h2>
          <TimeChart title="Study minutes per day" points={perDay} start={start28} end={asOf} kind="bar" format={(x) => String(Math.round(x))} refs={[{ value: target, label: "Target" }]} yMin={0} />
          {recent.length > 0 && (
            <div className="sheet-scroll" style={{ marginTop: "var(--space-4)" }}>
              <table className="sheet dark-sheet">
                <caption className="sr-only">Recent study sessions</caption>
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Topic</th>
                    <th scope="col">Minutes</th>
                    <th scope="col" className="hide-s">Eye breaks</th>
                    <th scope="col" className="hide-s">Focus</th>
                    <th scope="col">
                      <span className="sr-only">Delete</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((s) => (
                    <tr key={s.id}>
                      <td className="ref">
                        {fmtShort(s.date)}, {new Date(s.startedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                      </td>
                      <td className="wrap">{s.topic}</td>
                      <td className="ref">{s.minutes}</td>
                      <td className="ref hide-s">{s.eyeBreaks}</td>
                      <td className="ref hide-s">{s.focus ? `${s.focus}/5` : "—"}</td>
                      <td className="num-col">
                        <button type="button" className="textbtn" onClick={() => deleteSession(s.id)} aria-label={`Delete the ${s.topic} session from ${fmtLong(s.date)}`}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <section className="band paper" aria-labelledby="method-title">
        <div className="inner">
          <Label>Method</Label>
          <h2 id="method-title" className="smaller">
            Four habits with the strongest <em>evidence</em>.
          </h2>
          <ol className="steps method">
            <li>
              <span>
                <strong>Test yourself.</strong> Close the book and write down what you remember, then check. Retrieval practice beats rereading.
                <Sources ids={["dunlosky2013"]} compact />
              </span>
            </li>
            <li>
              <span>
                <strong>Space it out.</strong> Return to a topic after a day, then three days, then a week. The same hours, spread out, last longer.
                <Sources ids={["dunlosky2013"]} compact />
              </span>
            </li>
            <li>
              <span>
                <strong>Plan the breaks.</strong> Short scheduled breaks keep focus and mood up better than pushing through.
                <Sources ids={["biwer2023"]} compact />
              </span>
            </li>
            <li>
              <span>
                <strong>Sleep on it.</strong> Memory consolidates during sleep. A late cram that costs sleep costs recall.
                <Sources ids={["rasch2013"]} compact />
              </span>
            </li>
          </ol>
        </div>
      </section>
    </>
  );
}

function TimerPanel() {
  const state = useDatum();
  const t = useTimer();
  const [topic, setTopic] = useState("");
  const [block, setBlock] = useState(25);
  const [focus, setFocus] = useState<number | undefined>();
  const live = t.status === "running" || t.breakUntil !== null;
  const now = useNow(live);
  const e = elapsedOf(t, now);
  const total = t.plannedMin * 60_000;
  const left = total - e;
  const pct = t.status === "idle" ? 0 : Math.min(1, e / total);
  const toBreak = t.nextBreakMs - e;
  const [notif, setNotif] = useState(notificationsOn());

  return (
    <div className={`panel timer ${t.status === "running" ? "attn" : ""}`} aria-labelledby="timer-label">
      <p className="label plain" id="timer-label">
        Study timer {t.status !== "idle" && `· ${t.status === "done" ? "done" : t.status}`}
      </p>
      {t.status === "idle" && (
        <>
          <label className="field">
            <span>What are you studying?</span>
            <input value={topic} onChange={(ev) => setTopic(ev.target.value)} placeholder="e.g. Organic chemistry, chapter 4" maxLength={80} />
          </label>
          <div className="chips" role="group" aria-label="Block length">
            {BLOCKS.map((m) => (
              <button key={m} type="button" className="chip" aria-pressed={block === m} onClick={() => setBlock(m)}>
                {m} min
              </button>
            ))}
          </div>
          <p className="clock" aria-hidden="true">
            {fmtClock(block * 60_000)}
          </p>
          <p className="muted small">
            {Math.floor((block * 60_000 - 1) / BREAK_EVERY_MS)} eye break{Math.floor((block * 60_000 - 1) / BREAK_EVERY_MS) === 1 ? "" : "s"} in this block.
          </p>
          <div className="actions">
            <button type="button" className="btn" onClick={() => start(topic, block)}>
              Start {block} minutes
            </button>
          </div>
        </>
      )}
      {(t.status === "running" || t.status === "paused") && (
        <>
          <p className="timer-topic">{t.topic || "Study"}</p>
          <p className="clock" role="timer" aria-label={`${fmtClock(left)} left`}>
            {fmtClock(left)}
          </p>
          <div className="progress" aria-hidden="true">
            <i style={{ width: `${pct * 100}%` }} />
            {Array.from({ length: Math.floor((total - 1) / BREAK_EVERY_MS) }, (_, i) => (
              <b key={i} style={{ left: `${(((i + 1) * BREAK_EVERY_MS) / total) * 100}%` }} />
            ))}
          </div>
          <p className="muted small">
            {t.breakUntil !== null ? "Eye break in progress." : toBreak > 0 && toBreak < left ? `Next eye break in ${fmtClock(toBreak)}.` : "No more eye breaks this block."} {t.breaks} taken.
          </p>
          <div className="actions">
            {t.status === "running" ? (
              <button type="button" className="ghost" onClick={pause}>
                Pause
              </button>
            ) : (
              <button type="button" className="btn" onClick={resume}>
                Resume
              </button>
            )}
            <button type="button" className="ghost" onClick={finish}>
              Finish now
            </button>
            {t.breakUntil === null && (
              <button type="button" className="textbtn" onClick={takeBreakNow}>
                Eye break now
              </button>
            )}
          </div>
        </>
      )}
      {t.status === "done" && (
        <>
          <p className="timer-topic">{t.topic || "Study"}</p>
          <p className="clock done">{fmtMinutes(Math.round(t.elapsedMs / 60_000))}</p>
          <p className="muted small">
            {t.breaks} eye break{t.breaks === 1 ? "" : "s"} taken{t.skipped ? `, ${t.skipped} skipped` : ""}.
          </p>
          <Scale label="How was your focus?" value={focus} onChange={setFocus} low="Scattered" high="Locked in" />
          <div className="actions">
            <button
              type="button"
              className="btn"
              onClick={() => {
                const m = save(focus);
                setFocus(undefined);
                toast(m >= 1 ? `${fmtMinutes(m)} saved to today's log.` : "Under a minute, so nothing was saved.");
              }}
            >
              Save the session
            </button>
            <button type="button" className="textbtn" onClick={() => confirm("Discard this session?") && discard()}>
              Discard
            </button>
          </div>
        </>
      )}
      <div className="timer-opts">
        <label className="check">
          <input type="checkbox" checked={state.settings.eyeBreakSound} onChange={(ev) => setSettings({ eyeBreakSound: ev.target.checked })} />
          <span>Chime for breaks</span>
        </label>
        {notificationsSupported() && (
          <label className="check">
            <input
              type="checkbox"
              checked={notif}
              onChange={async (ev) => {
                if (!ev.target.checked) {
                  toast("To turn notifications off, use your browser's site settings.");
                  return;
                }
                const ok = await askNotifications();
                setNotif(ok);
                if (!ok) toast("Notifications are blocked for this site in your browser settings.", "error");
              }}
            />
            <span>Notify when the tab is hidden</span>
          </label>
        )}
      </div>
    </div>
  );
}
