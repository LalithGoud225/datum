import { addDays, diffDays, range } from "./dates";
import { dayView, type DayView } from "./scoring";
import { isNum, mean, round, welch } from "./stats";
import type { DatumState, ISODate, SystemId, Trial, TrialMetric } from "./types";

/**
 * N-of-1 trials: change one thing for 14 days and compare against the 14 days before.
 * Welch's t-test gives a rough read on whether the change is more than noise.
 */

export const TRIAL_METRICS: Record<TrialMetric, { label: string; unit: string; better: 1 | -1; pick: (v: DayView) => number | undefined; system: SystemId }> = {
  sleepHours: { label: "Hours slept", unit: "h", better: 1, pick: (v) => v.sleepTotal, system: "sleep" },
  sleepQuality: { label: "Sleep quality", unit: "/ 5", better: 1, pick: (v) => v.sleepQuality, system: "sleep" },
  mood: { label: "Mood", unit: "/ 5", better: 1, pick: (v) => v.mood, system: "mood" },
  energy: { label: "Energy", unit: "/ 5", better: 1, pick: (v) => v.energy, system: "mood" },
  stress: { label: "Stress", unit: "/ 5", better: -1, pick: (v) => v.stress, system: "mood" },
  focus: { label: "Focus", unit: "/ 5", better: 1, pick: (v) => v.focus, system: "learning" },
  studyTotal: { label: "Study minutes", unit: "min", better: 1, pick: (v) => v.studyTotal, system: "learning" },
  steps: { label: "Steps", unit: "", better: 1, pick: (v) => v.steps, system: "movement" },
  eyeStrain: { label: "Eye strain", unit: "/ 5", better: -1, pick: (v) => v.eyeStrain, system: "eyes" },
};

export interface TrialResult {
  trial: Trial;
  dayOf: number;
  daysLeft: number;
  baseline: { mean: number | null; n: number };
  during: { mean: number | null; n: number };
  diff: number | null;
  p: number | null;
  d: number | null;
  verdict: "running" | "improved" | "worse" | "no-change" | "not-enough-data";
  summary: string;
}

export function trialEnd(t: Trial): ISODate {
  return addDays(t.start, t.days - 1);
}

export function analyzeTrial(state: DatumState, t: Trial, asOf: ISODate): TrialResult {
  const m = TRIAL_METRICS[t.metric];
  const end = trialEnd(t);
  const upTo = asOf < end ? asOf : end;
  const baseDays = range(addDays(t.start, -14), addDays(t.start, -1));
  const trialDays = upTo >= t.start ? range(t.start, upTo) : [];
  const base = baseDays.map((d) => m.pick(dayView(state, d))).filter(isNum);
  const during = trialDays.map((d) => m.pick(dayView(state, d))).filter(isNum);
  const bm = mean(base);
  const dm = mean(during);
  const diff = bm !== null && dm !== null ? round(dm - bm, 2) : null;
  const test = welch(during, base);
  const dayOf = Math.max(0, Math.min(t.days, diffDays(t.start, asOf) + 1));
  const daysLeft = Math.max(0, diffDays(asOf, end));
  const finished = asOf >= end || t.status === "done";

  let verdict: TrialResult["verdict"] = "running";
  let summary = `Day ${dayOf} of ${t.days}.`;
  if (finished) {
    if (base.length < 5 || during.length < 5 || diff === null || !test) {
      verdict = "not-enough-data";
      summary = "Not enough readings before and during the trial to compare.";
    } else {
      const good = Math.sign(diff) === m.better;
      const clear = test.p < 0.1 && Math.abs(test.d) >= 0.4;
      verdict = clear ? (good ? "improved" : "worse") : "no-change";
      const change = `${m.label} ${diff > 0 ? "rose" : "fell"} from ${bm!.toFixed(1)} to ${dm!.toFixed(1)}${m.unit ? ` ${m.unit}` : ""}`;
      summary =
        verdict === "improved"
          ? `${change}. A clear change: keep it.`
          : verdict === "worse"
            ? `${change}. It went the wrong way: drop it or adjust.`
            : `${change}, within normal day-to-day noise.`;
    }
  } else if (diff !== null && during.length >= 3) {
    summary = `Day ${dayOf} of ${t.days}. So far ${m.label.toLowerCase()} is ${diff >= 0 ? "up" : "down"} ${Math.abs(diff).toFixed(1)} on the 14 days before.`;
  }

  return {
    trial: t,
    dayOf,
    daysLeft,
    baseline: { mean: bm, n: base.length },
    during: { mean: dm, n: during.length },
    diff,
    p: test ? round(test.p, 3) : null,
    d: test ? round(test.d, 2) : null,
    verdict,
    summary,
  };
}

/** Ready-made experiments, one per system. */
export const TRIAL_IDEAS: Array<{ title: string; metric: TrialMetric; hypothesis: string }> = [
  { title: "Phone out of the bedroom", metric: "sleepQuality", hypothesis: "Charging my phone outside the bedroom improves sleep quality." },
  { title: "Fixed wake time, weekends too", metric: "energy", hypothesis: "A fixed wake time raises my daytime energy." },
  { title: "Morning walk before study", metric: "focus", hypothesis: "A 15-minute walk before studying improves my focus." },
  { title: "No caffeine after 2 pm", metric: "sleepHours", hypothesis: "Stopping caffeine at 2 pm adds sleep." },
  { title: "10 minutes of breathing at lunch", metric: "stress", hypothesis: "A short breathing break lowers my stress." },
  { title: "20-20-20 with the timer", metric: "eyeStrain", hypothesis: "Timer-prompted eye breaks reduce my eye strain." },
  { title: "Walk during every call", metric: "steps", hypothesis: "Walking during calls adds 2,000 steps a day." },
];
