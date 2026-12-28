import type { ReactNode } from "react";
import { addDays, fmtLong, hoursBetween, isISODate, relativeDays, today } from "../lib/dates";
import { dayView } from "../lib/scoring";
import { saveDay, useDatum, useMeta } from "../lib/store";
import type { DayLog, ISODate } from "../lib/types";
import { fmtHours, fmtMinutes } from "../lib/units";
import { Check, Label, NumberField, Scale, TimeField, toast } from "../ui/kit";
import { href, navigate } from "../ui/router";

function Section({ id, label, title, children, note }: { id: string; label: string; title: string; children: ReactNode; note?: ReactNode }) {
  return (
    <section className="log-section" aria-labelledby={`log-${id}`}>
      <p className="label">{label}</p>
      <h2 className="smaller log-h" id={`log-${id}`}>
        {title}
      </h2>
      {note && <p className="muted small log-note">{note}</p>}
      <div className="fields log-fields">{children}</div>
    </section>
  );
}

export default function Log({ date: param }: { date?: string }) {
  const state = useDatum();
  const meta = useMeta();
  const now = today();
  const date: ISODate = param && isISODate(param) && param <= now ? param : now;
  const log: Partial<DayLog> = state.days[date] ?? {};
  const view = dayView(state, date);
  const prev = state.days[addDays(date, -1)];
  const set = (patch: Partial<DayLog>) => saveDay(date, patch);
  const computed = hoursBetween(log.bedtime, log.wakeTime);
  const sessions = state.sessions.filter((s) => s.date === date);
  const timerMinutes = sessions.reduce((a, s) => a + s.minutes, 0);
  const timerBreaks = sessions.reduce((a, s) => a + s.eyeBreaks, 0);
  const isToday = date === now;
  const rel = (d: ISODate) => {
    const t = relativeDays(now, d);
    return t.charAt(0).toUpperCase() + t.slice(1);
  };

  return (
    <>
      <section className="band compact log-head" aria-labelledby="log-title">
        <div className="inner narrow">
          <Label>Check-in</Label>
          <h1 id="log-title">
            {isToday ? (
              <>
                How was <em>today</em>?
              </>
            ) : (
              <>
                {fmtLong(date)}
              </>
            )}
          </h1>
          <p className="lead">Everything saves as you type. Skip anything you don't know; a partial check-in still counts.</p>
          <nav className="day-nav" aria-label="Choose a day">
            <a className="ghost" href={href(`/log/${addDays(date, -1)}`)}>
              <span aria-hidden="true">←</span> {rel(addDays(date, -1))}
              <span className="sr-only">, {fmtLong(addDays(date, -1))}</span>
            </a>
            <span className="day-now">
              {fmtLong(date)}
              <small className="muted">{state.days[date] ? (meta.mode === "demo" ? "demo, not saved" : "saved") : "not logged yet"}</small>
            </span>
            {date < now ? (
              <a className="ghost" href={href(`/log/${addDays(date, 1)}`)}>
                {rel(addDays(date, 1))}
                <span className="sr-only">, {fmtLong(addDays(date, 1))}</span> <span aria-hidden="true">→</span>
              </a>
            ) : (
              <span />
            )}
          </nav>
        </div>
      </section>

      <div className="band tight log-body">
        <div className="inner narrow">
          <Section
            id="sleep"
            label="01 · Sleep"
            title="Last night"
            note={
              prev?.bedtime && !log.bedtime ? (
                <button type="button" className="textbtn" onClick={() => set({ bedtime: prev.bedtime, wakeTime: prev.wakeTime })}>
                  Same times as the night before ({prev.bedtime}–{prev.wakeTime})
                </button>
              ) : undefined
            }
          >
            <TimeField label="Went to bed" value={log.bedtime} onChange={(v) => set({ bedtime: v })} />
            <TimeField label="Woke up" value={log.wakeTime} onChange={(v) => set({ wakeTime: v })} />
            <NumberField
              label="Hours asleep"
              unit="h"
              value={log.sleepHours}
              onChange={(v) => set({ sleepHours: v })}
              min={0}
              max={16}
              step={0.25}
              placeholder={computed !== null ? String(computed) : undefined}
              hint={computed !== null && log.sleepHours === undefined ? `From your times: ${fmtHours(computed)}. Enter a number to override.` : "Time actually asleep, if you know it."}
            />
            <Scale label="How rested?" value={log.sleepQuality} onChange={(v) => set({ sleepQuality: v })} low="Restless" high="Deep" />
          </Section>

          <Section id="mind" label="02 · Mind" title="Mood, energy, stress">
            <Scale label="Mood" value={log.mood} onChange={(v) => set({ mood: v })} low="Low" high="Great" />
            <Scale label="Energy" value={log.energy} onChange={(v) => set({ energy: v })} low="Drained" high="Charged" />
            <Scale label="Stress" value={log.stress} onChange={(v) => set({ stress: v })} low="Calm" high="Overwhelmed" />
            <NumberField label="Meditation or breathing" unit="min" value={log.meditationMinutes} onChange={(v) => set({ meditationMinutes: v })} min={0} max={600} step={5} />
          </Section>

          <Section
            id="study"
            label="03 · Study and eyes"
            title="Learning and screens"
            note={
              timerMinutes ? (
                <>
                  The study timer logged {fmtMinutes(timerMinutes)} and {timerBreaks} eye break{timerBreaks === 1 ? "" : "s"} today. Add anything else below.
                </>
              ) : (
                <>
                  Tip: the <a className="link" href={href("/study")}>study timer</a> logs minutes and eye breaks for you.
                </>
              )
            }
          >
            <NumberField label={timerMinutes ? "Other study" : "Study"} unit="min" value={log.studyMinutes} onChange={(v) => set({ studyMinutes: v })} min={0} max={1440} step={5} />
            <Scale label="Focus" value={log.focus} onChange={(v) => set({ focus: v })} low="Scattered" high="Locked in" />
            <NumberField label="Screen time" unit="h" value={log.screenHours} onChange={(v) => set({ screenHours: v })} min={0} max={24} step={0.5} hint="All screens, from your phone's screen-time report if you have it." />
            <NumberField label={timerBreaks ? "Other eye breaks" : "Eye breaks (20-20-20)"} value={log.eyeBreaks} onChange={(v) => set({ eyeBreaks: v })} min={0} max={200} />
            <Scale label="Eye strain" value={log.eyeStrain} onChange={(v) => set({ eyeStrain: v })} low="None" high="Severe" />
          </Section>

          <Section id="move" label="04 · Movement" title="Steps and training">
            <NumberField label="Steps" value={log.steps} onChange={(v) => set({ steps: v })} min={0} max={100000} step={500} />
            <NumberField label="Active minutes" unit="min" value={log.activeMinutes} onChange={(v) => set({ activeMinutes: v })} min={0} max={1440} step={5} hint="Anything that made you breathe faster." />
            <NumberField label="Outdoors" unit="min" value={log.outdoorMinutes} onChange={(v) => set({ outdoorMinutes: v })} min={0} max={1440} step={5} />
            <div className="field checks">
              <span>Training</span>
              <Check label="Strength training" checked={!!log.strength} onChange={(v) => set({ strength: v })} />
              <Check label="Stretching or mobility" checked={!!log.mobility} onChange={(v) => set({ mobility: v })} />
            </div>
          </Section>

          <Section id="fuel" label="05 · Fuel" title="Water, food, alcohol">
            <NumberField label="Water" unit="L" value={log.waterL} onChange={(v) => set({ waterL: v })} min={0} max={10} step={0.25} />
            <NumberField label="Fruit and veg" unit="portions" value={log.veg} onChange={(v) => set({ veg: v })} min={0} max={20} hint="A portion is about a handful." />
            <NumberField label="Alcohol" unit="drinks" value={log.alcohol} onChange={(v) => set({ alcohol: v })} min={0} max={40} />
          </Section>

          <section className="log-section" aria-labelledby="log-note">
            <p className="label">06 · Note</p>
            <label className="field">
              <span id="log-note">Anything worth remembering</span>
              <textarea value={log.note ?? ""} onChange={(e) => set({ note: e.target.value || undefined })} maxLength={4000} rows={4} />
            </label>
          </section>

          <div className="log-finish">
            <p className="muted small">
              {view.logged ? `Logged: ${[view.sleepTotal !== undefined && `sleep ${fmtHours(view.sleepTotal)}`, view.mood && `mood ${view.mood}/5`, view.studyTotal && `study ${fmtMinutes(view.studyTotal)}`, view.steps && `${view.steps.toLocaleString("en-US")} steps`].filter(Boolean).join(", ") || "a few fields"}.` : "Nothing logged for this day yet."}
            </p>
            <button
              type="button"
              className="btn"
              onClick={() => {
                toast(view.logged ? "Check-in saved." : "Nothing to save yet.");
                navigate("/");
              }}
            >
              Finish check-in
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
