import { weightSeries } from "./body";
import { addDays, range, weekStart } from "./dates";
import { adherence } from "./focus";
import { computeReports, dayView } from "./scoring";
import { isNum, mean, round, sum } from "./stats";
import { SYSTEMS } from "./systems";
import { SYSTEM_IDS, type DatumState, type ISODate, type SystemId } from "./types";

export interface ReviewRow {
  id: SystemId;
  score: number | null;
  prev: number | null;
  delta: number | null;
}

export interface WeeklyReview {
  start: ISODate;
  end: ISODate;
  rows: ReviewRow[];
  /** delta compares only systems scored in both weeks. */
  overall: { score: number | null; prev: number | null; delta: number | null };
  totals: {
    checkins: number;
    studyMinutes: number;
    avgSleep: number | null;
    avgSteps: number | null;
    activeMinutes: number;
    strength: number;
    eyeBreaks: number;
    weightChange: number | null;
  };
  adherence: Array<{ title: string; done: number; elapsed: number }>;
  wins: string[];
  watch: string[];
}

function likeForLike(rows: Array<{ score: number | null; prev: number | null }>): number | null {
  const both = rows.filter((r) => r.score !== null && r.prev !== null);
  if (!both.length) return null;
  return Math.round(mean(both.map((r) => r.score!))! - mean(both.map((r) => r.prev!))!);
}

/** Review of the week (Monday to Sunday) that contains `day`, up to `asOf`. */
export function weeklyReview(state: DatumState, day: ISODate, asOf: ISODate): WeeklyReview {
  const start = weekStart(day);
  const end = addDays(start, 6);
  const cutoff = end < asOf ? end : asOf;
  const now = computeReports(state, cutoff);
  const before = computeReports(state, addDays(start, -1));
  const rows = SYSTEM_IDS.map((id) => {
    const score = now.systems[id].score;
    const prev = before.systems[id].score;
    return { id, score, prev, delta: score !== null && prev !== null ? score - prev : null };
  });
  const days = range(start, cutoff).map((d) => dayView(state, d));
  const sleep = days.map((d) => d.sleepTotal).filter(isNum);
  const steps = days.map((d) => d.steps).filter(isNum);
  const series = weightSeries(state);
  const inWeek = series.filter((p) => p.date >= start && p.date <= cutoff);
  const beforeWeek = series.filter((p) => p.date < start);
  const weightChange =
    inWeek.length && beforeWeek.length ? round(inWeek[inWeek.length - 1].trend - beforeWeek[beforeWeek.length - 1].trend, 1) : null;

  const plan = state.plans.find((p) => p.weekStart === start);
  const adh = plan
    ? plan.items.map((i) => {
        const a = adherence(i, state, start, cutoff);
        return { title: i.title, done: a.done, elapsed: a.elapsed };
      })
    : [];

  const wins: string[] = [];
  const watch: string[] = [];
  for (const r of rows) {
    const name = SYSTEMS[r.id].name;
    if (r.delta !== null && r.delta >= 5) wins.push(`${name} up ${r.delta} points to ${r.score}.`);
    else if (r.delta !== null && r.delta <= -5) watch.push(`${name} down ${-r.delta} points to ${r.score}.`);
    else if (r.score !== null && r.score < 55) watch.push(`${name} still out of tolerance at ${r.score}.`);
  }
  for (const a of adh) {
    if (a.elapsed >= 5 && a.done >= Math.ceil(a.elapsed * 0.7)) wins.push(`Kept "${a.title}" on ${a.done} of ${a.elapsed} days.`);
  }
  const study = sum(days.map((d) => d.studyTotal ?? 0));
  if (study >= 300) wins.push(`${Math.round(study / 60)} hours of study this week.`);
  if (weightChange !== null && weightChange <= -0.3) wins.push(`Weight trend down ${Math.abs(weightChange).toFixed(1)} kg.`);

  return {
    start,
    end,
    rows,
    overall: { score: now.overall.score, prev: before.overall.score, delta: likeForLike(rows) },
    totals: {
      checkins: days.filter((d) => d.logged).length,
      studyMinutes: study,
      avgSleep: mean(sleep),
      avgSteps: mean(steps),
      activeMinutes: sum(days.map((d) => d.activeMinutes ?? 0)),
      strength: days.filter((d) => d.strength).length,
      eyeBreaks: sum(days.map((d) => d.eyeBreaksTotal ?? 0)),
      weightChange,
    },
    adherence: adh,
    wins,
    watch,
  };
}
