import { elapsedOf, fmtClock, skipBreak, useNow, useTimer } from "../lib/timer";
import { href } from "./router";

/** Shown on every page while an eye break is due. */
export function BreakPrompt() {
  const t = useTimer();
  const now = useNow(t.breakUntil !== null, 200);
  if (t.breakUntil === null) return null;
  const left = Math.max(0, Math.ceil((t.breakUntil - now) / 1000));
  return (
    <aside className="break-prompt" aria-label="Eye break">
      <div>
        <p className="label plain">Eye break · 20-20-20</p>
        <p className="bp-text" role="status">
          Look at something 20 feet (6 m) away.
        </p>
      </div>
      <p className="bp-count" aria-hidden="true">
        {left}
      </p>
      <button type="button" className="textbtn" onClick={skipBreak}>
        Skip
      </button>
    </aside>
  );
}

/** A small clock in the top bar while a study block runs. */
export function TimerBadge() {
  const t = useTimer();
  const now = useNow(t.status === "running", 1000);
  if (t.status === "idle") return null;
  const left = t.plannedMin * 60_000 - elapsedOf(t, now);
  return (
    <a className={`timer-badge ${t.status}`} href={href("/study")} aria-label={t.status === "done" ? "Study block done: save it" : `Study timer, ${fmtClock(left)} left${t.status === "paused" ? ", paused" : ""}`}>
      <i aria-hidden="true" />
      {t.status === "done" ? "Save" : fmtClock(left)}
    </a>
  );
}
