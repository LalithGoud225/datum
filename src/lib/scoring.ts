import { bmi, bmiCategory, bpCategory, latest, measuresOf, weightSeries, whtrCategory } from "./body";
import { addDays, bedtimeOffset, diffDays, hoursBetween, lastNDays } from "./dates";
import { latestRx, rxStatus } from "./eyes";
import { classifyLab, latestLabs, marker } from "./labs";
import { clamp, isNum, mean, nums, pw, round, sd, sum } from "./stats";
import { SYSTEM_IDS, type DatumState, type DayLog, type ISODate, type Status, type SystemId } from "./types";
import { fmtHours, fmtMinutes, fmtNum, fmtSteps } from "./units";

/* ───────────────────────── day views ───────────────────────── */

export interface DayView extends DayLog {
  /** Manual study plus timer sessions. Undefined when the day has no data at all. */
  studyTotal?: number;
  eyeBreaksTotal?: number;
  sleepTotal?: number;
  sessionMinutes: number;
  logged: boolean;
}

const viewCache = new WeakMap<DatumState, Map<ISODate, DayView>>();

export function dayView(state: DatumState, date: ISODate): DayView {
  let cache = viewCache.get(state);
  if (!cache) {
    cache = new Map();
    viewCache.set(state, cache);
  }
  const hit = cache.get(date);
  if (hit) return hit;
  const log = state.days[date];
  const sessions = state.sessions.filter((s) => s.date === date);
  const sessionMinutes = sum(sessions.map((s) => s.minutes));
  const sessionBreaks = sum(sessions.map((s) => s.eyeBreaks));
  const logged = !!log || sessions.length > 0;
  const view: DayView = {
    ...(log ?? {}),
    date,
    logged,
    sessionMinutes,
    studyTotal: logged ? (log?.studyMinutes ?? 0) + sessionMinutes : undefined,
    eyeBreaksTotal: log?.eyeBreaks !== undefined || sessions.length ? (log?.eyeBreaks ?? 0) + sessionBreaks : undefined,
    sleepTotal: log?.sleepHours ?? hoursBetween(log?.bedtime, log?.wakeTime) ?? undefined,
  };
  cache.set(date, view);
  return view;
}

/* ───────────────────────── reports ───────────────────────── */

export interface Driver {
  id: string;
  label: string;
  /** Display value, e.g. "6.2 h a night". Empty when unknown. */
  value: string;
  target: string;
  score: number | null;
  status: Status;
  weight: number;
  /** One sentence for headlines and focus reasons. */
  detail: string;
  /** What to do when there is no reading. */
  hint: string;
  raw?: number;
}

export interface Alert {
  level: "info" | "clinician" | "urgent" | "support";
  text: string;
}

export interface SystemReport {
  id: SystemId;
  score: number | null;
  status: Status;
  confidence: number;
  drivers: Driver[];
  prevScore: number | null;
  delta: number | null;
  headline: string;
  alerts: Alert[];
}

export interface Reports {
  asOf: ISODate;
  systems: Record<SystemId, SystemReport>;
  overall: { score: number | null; status: Status; calibrated: number; delta: number | null };
}

export function statusOf(score: number | null): Status {
  if (score === null) return "unknown";
  if (score >= 75) return "ok";
  if (score >= 55) return "drift";
  return "off";
}

const WORSE: Record<Status, number> = { unknown: -1, ok: 0, drift: 1, off: 2 };

function mk(
  id: string,
  label: string,
  weight: number,
  target: string,
  hint: string,
  score: number | null,
  value = "",
  detail = "",
  raw?: number,
): Driver {
  const s = score === null ? null : Math.round(clamp(score, 0, 100));
  return { id, label, weight, target, hint, score: s, status: statusOf(s), value, detail, raw };
}

interface Ctx {
  state: DatumState;
  asOf: ISODate;
}

const view = (c: Ctx, d: ISODate) => dayView(c.state, d);

/** Seven days ending on asOf, for things you rate once a day (sleep, mood, strain). */
function stateWindow(c: Ctx): DayView[] {
  return lastNDays(c.asOf, 7).map((d) => view(c, d));
}

/**
 * Seven days for things that add up during the day (steps, study). Today only counts
 * once it helps, so a fresh morning doesn't drag the week down.
 */
function accumValues(c: Ctx, pick: (v: DayView) => number | undefined): number[] {
  const past = lastNDays(addDays(c.asOf, -1), 7).map((d) => pick(view(c, d)));
  const todayVal = pick(view(c, c.asOf));
  const pastNums = nums(past);
  const avgPast = mean(pastNums.slice(1)) ?? 0;
  if (isNum(todayVal) && todayVal > 0 && todayVal >= avgPast) return nums([...past.slice(1), todayVal]);
  return pastNums;
}

/** Weekly total, scaled to 7 days when a few days are missing. Needs 4 days. */
function weeklyTotal(c: Ctx, pick: (v: DayView) => number | undefined): { total: number; days: number } | null {
  const vals = accumValues(c, pick);
  if (vals.length < 4) return null;
  return { total: (sum(vals) * 7) / vals.length, days: vals.length };
}

function combine(id: SystemId, drivers: Driver[], alerts: Alert[], forceWorst = true): Omit<SystemReport, "prevScore" | "delta"> {
  const known = drivers.filter((d) => d.score !== null);
  const totalW = sum(drivers.map((d) => d.weight));
  const knownW = sum(known.map((d) => d.weight));
  const score = known.length ? Math.round(sum(known.map((d) => d.score! * d.weight)) / knownW) : null;
  let status = statusOf(score);
  if (forceWorst && status !== "unknown") {
    for (const d of known) {
      if (d.status === "off" && d.weight >= 0.3 && WORSE[status] < WORSE.drift) status = "drift";
    }
  }
  for (const a of alerts) {
    if ((a.level === "urgent" || a.level === "clinician") && status !== "unknown" && WORSE[status] < WORSE.drift) {
      status = "drift";
    }
  }
  const worst = [...known].sort((a, b) => (100 - b.score!) * b.weight - (100 - a.score!) * a.weight)[0];
  const firstUnknown = drivers.find((d) => d.score === null);
  let headline: string;
  if (!known.length) headline = firstUnknown ? `Uncalibrated. ${firstUnknown.hint}.` : "No readings yet.";
  else if (status === "ok") headline = worst && worst.score! < 85 ? worst.detail : bestLine(known);
  else headline = worst.detail;
  return { id, score, status, confidence: totalW ? round(knownW / totalW, 2) : 0, drivers, headline, alerts };
}

function bestLine(known: Driver[]): string {
  const best = [...known].sort((a, b) => b.score! * b.weight - a.score! * a.weight)[0];
  return best.detail;
}

/* ───────────────────────── the seven systems ───────────────────────── */

function sleep(c: Ctx): Omit<SystemReport, "prevScore" | "delta"> {
  const w = stateWindow(c);
  const t = clamp(c.state.targets.sleepHours, 7, 9);
  const hours = nums(w.map((v) => v.sleepTotal));
  const beds = nums(w.map((v) => bedtimeOffset(v.bedtime) ?? undefined));
  const quality = nums(w.map((v) => v.sleepQuality));
  const drivers: Driver[] = [];

  if (hours.length >= 3) {
    const avg = mean(hours)!;
    const score = pw(avg, [[4, 0], [5, 20], [6, 55], [6.5, 72], [7, 90], [t, 100], [9, 100], [9.5, 90], [10.5, 70], [12, 50]]);
    const gap = 7 - avg;
    const detail =
      gap > 0.05
        ? `${fmtHours(avg)} a night, ${gap < 1 ? `${Math.round(gap * 60)} min` : fmtHours(gap)} under the 7-hour floor.`
        : avg > 9.5
          ? `${fmtHours(avg)} a night, more than you likely need.`
          : `${fmtHours(avg)} a night, inside the 7–9 h band.`;
    drivers.push(mk("sleep.duration", "Hours slept", 0.5, "7–9 h", "Log last night's sleep each morning", score, `${fmtHours(avg)} a night`, detail, avg));
  } else {
    drivers.push(mk("sleep.duration", "Hours slept", 0.5, "7–9 h", "Log last night's sleep each morning", null));
  }

  if (beds.length >= 4) {
    const spread = sd(beds)!;
    const score = pw(spread, [[0, 100], [30, 95], [45, 82], [60, 68], [90, 45], [120, 25], [180, 10]]);
    const detail =
      spread <= 30
        ? `Bedtime varies by ±${Math.round(spread)} min, nicely regular.`
        : `Bedtime swings by ±${Math.round(spread)} min; aim for ±30.`;
    drivers.push(mk("sleep.regularity", "Bedtime regularity", 0.3, "±30 min", "Add your bedtime to check-ins", score, `±${Math.round(spread)} min`, detail, spread));
  } else {
    drivers.push(mk("sleep.regularity", "Bedtime regularity", 0.3, "±30 min", "Add your bedtime to check-ins", null));
  }

  if (quality.length >= 3) {
    const avg = mean(quality)!;
    drivers.push(
      mk("sleep.quality", "Sleep quality", 0.2, "4 / 5", "Rate how you slept", ((avg - 1) / 4) * 100, `${avg.toFixed(1)} / 5`, `You rate your sleep ${avg.toFixed(1)} out of 5.`, avg),
    );
  } else {
    drivers.push(mk("sleep.quality", "Sleep quality", 0.2, "4 / 5", "Rate how you slept", null));
  }
  return combine("sleep", drivers, []);
}

function mood(c: Ctx): Omit<SystemReport, "prevScore" | "delta"> {
  const w = stateWindow(c);
  const moods = nums(w.map((v) => v.mood));
  const stress = nums(w.map((v) => v.stress));
  const energy = nums(w.map((v) => v.energy));
  const drivers: Driver[] = [];
  const alerts: Alert[] = [];
  if (moods.length >= 3) {
    const avg = mean(moods)!;
    drivers.push(mk("mood.mood", "Mood", 0.45, "3.5 / 5", "Rate your mood each day", ((avg - 1) / 4) * 100, `${avg.toFixed(1)} / 5`, `Mood averages ${avg.toFixed(1)} out of 5.`, avg));
    if (avg <= 1.8 && moods.length >= 4) {
      alerts.push({
        level: "support",
        text: "Your mood has been very low all week. Please talk to someone you trust or a professional. In the US you can call or text 988; elsewhere, findahelpline.com lists free lines.",
      });
    }
  } else drivers.push(mk("mood.mood", "Mood", 0.45, "3.5 / 5", "Rate your mood each day", null));
  if (stress.length >= 3) {
    const avg = mean(stress)!;
    drivers.push(mk("mood.stress", "Stress", 0.35, "≤ 2.5 / 5", "Rate your stress each day", ((5 - avg) / 4) * 100, `${avg.toFixed(1)} / 5`, avg > 3 ? `Stress runs high at ${avg.toFixed(1)} out of 5.` : `Stress sits at ${avg.toFixed(1)} out of 5.`, avg));
  } else drivers.push(mk("mood.stress", "Stress", 0.35, "≤ 2.5 / 5", "Rate your stress each day", null));
  if (energy.length >= 3) {
    const avg = mean(energy)!;
    drivers.push(mk("mood.energy", "Energy", 0.2, "3.5 / 5", "Rate your energy each day", ((avg - 1) / 4) * 100, `${avg.toFixed(1)} / 5`, `Energy averages ${avg.toFixed(1)} out of 5.`, avg));
  } else drivers.push(mk("mood.energy", "Energy", 0.2, "3.5 / 5", "Rate your energy each day", null));
  return combine("mood", drivers, alerts);
}

function learning(c: Ctx): Omit<SystemReport, "prevScore" | "delta"> {
  const t = c.state.targets;
  const minutes = accumValues(c, (v) => v.studyTotal);
  const focus = nums(lastNDays(c.asOf, 7).map((d) => view(c, d).focus));
  const drivers: Driver[] = [];
  if (minutes.length >= 3) {
    const avg = mean(minutes)!;
    const ratio = avg / Math.max(1, t.studyMinutes);
    drivers.push(
      mk("learning.minutes", "Study minutes", 0.45, `${t.studyMinutes} min a day`, "Log study time or use the timer", pw(ratio, [[0, 0], [0.25, 30], [0.5, 55], [0.75, 78], [1, 100]]), `${fmtMinutes(avg)} a day`, ratio >= 1 ? `${fmtMinutes(avg)} of study a day, on target.` : `${fmtMinutes(avg)} of study a day, ${Math.round(ratio * 100)}% of your ${t.studyMinutes}-minute target.`, avg),
    );
    const studyDays = minutes.filter((m) => m >= 20).length;
    const scaled = (studyDays * 7) / minutes.length;
    const r2 = scaled / Math.max(1, t.studyDays);
    drivers.push(
      mk("learning.consistency", "Study days", 0.3, `${t.studyDays} of 7 days`, "Log study time or use the timer", pw(r2, [[0, 0], [0.4, 40], [0.8, 80], [1, 100]]), `${Math.round(scaled)} of 7 days`, `You studied on ${studyDays} of the last ${minutes.length} days.`, scaled),
    );
  } else {
    drivers.push(mk("learning.minutes", "Study minutes", 0.45, `${t.studyMinutes} min a day`, "Log study time or use the timer", null));
    drivers.push(mk("learning.consistency", "Study days", 0.3, `${t.studyDays} of 7 days`, "Log study time or use the timer", null));
  }
  if (focus.length >= 3) {
    const avg = mean(focus)!;
    drivers.push(mk("learning.focus", "Focus quality", 0.25, "4 / 5", "Rate your focus after studying", ((avg - 1) / 4) * 100, `${avg.toFixed(1)} / 5`, `Focus averages ${avg.toFixed(1)} out of 5.`, avg));
  } else drivers.push(mk("learning.focus", "Focus quality", 0.25, "4 / 5", "Rate your focus after studying", null));
  return combine("learning", drivers, []);
}

function eyes(c: Ctx): Omit<SystemReport, "prevScore" | "delta"> {
  const t = c.state.targets;
  const drivers: Driver[] = [];
  const alerts: Alert[] = [];
  const rx = latestRx(c.state);
  if (rx) {
    const st = rxStatus(rx, c.asOf);
    let score = 100;
    let detail = `Prescription valid until ${st.expiry}; next exam due ${st.examDue}.`;
    if (st.examSoon) {
      score = 85;
      detail = `Annual eye exam due in ${st.daysToExam} days.`;
    }
    if (st.examOverdue) {
      score = -st.daysToExam > 60 ? 50 : 60;
      detail = `Annual eye exam overdue by ${-st.daysToExam} days.`;
    }
    if (st.expiringSoon) {
      score = Math.min(score, 60);
      detail = `Prescription expires in ${st.daysToExpiry} days.`;
    }
    if (st.expired) {
      score = 10;
      detail = `Prescription expired ${-st.daysToExpiry} days ago.`;
    }
    drivers.push(mk("eyes.rx", "Prescription and exam", 0.3, "Exam every 12 months", "Add your prescription", score, st.examOverdue ? "Exam overdue" : st.expired ? "Expired" : "Valid", detail));
    if (rx.drivingRestriction) alerts.push({ level: "info", text: "Your licence requires corrective lenses for driving." });
  } else {
    drivers.push(mk("eyes.rx", "Prescription and exam", 0.3, "Exam every 12 months", "Add your prescription", null));
  }

  const strain = nums(stateWindow(c).map((v) => v.eyeStrain));
  if (strain.length >= 3) {
    const avg = mean(strain)!;
    drivers.push(mk("eyes.strain", "Eye strain", 0.3, "≤ 2 / 5", "Rate eye strain in check-ins", ((5 - avg) / 4) * 100, `${avg.toFixed(1)} / 5`, avg > 2.5 ? `Eye strain runs at ${avg.toFixed(1)} out of 5.` : `Eye strain is low at ${avg.toFixed(1)} out of 5.`, avg));
  } else drivers.push(mk("eyes.strain", "Eye strain", 0.3, "≤ 2 / 5", "Rate eye strain in check-ins", null));

  const breaks = accumValues(c, (v) => v.eyeBreaksTotal);
  if (breaks.length >= 3) {
    const avg = mean(breaks)!;
    const ratio = avg / Math.max(1, t.eyeBreaks);
    drivers.push(mk("eyes.breaks", "20-20-20 breaks", 0.25, `${t.eyeBreaks} a day`, "Use the study timer or log breaks", pw(ratio, [[0, 10], [0.5, 55], [0.8, 80], [1, 100]]), `${avg.toFixed(1)} a day`, `${avg.toFixed(1)} eye breaks a day against a target of ${t.eyeBreaks}.`, avg));
  } else drivers.push(mk("eyes.breaks", "20-20-20 breaks", 0.25, `${t.eyeBreaks} a day`, "Use the study timer or log breaks", null));

  const screen = accumValues(c, (v) => v.screenHours);
  if (screen.length >= 3) {
    const avg = mean(screen)!;
    const max = t.screenHoursMax;
    drivers.push(mk("eyes.screen", "Screen hours", 0.15, `≤ ${max} h`, "Log screen hours", pw(avg, [[max, 100], [max + 2, 75], [max + 4, 45], [max + 7, 20]]), `${fmtHours(avg)} a day`, avg > max ? `${fmtHours(avg)} of screens a day, over your ${max}-hour cap.` : `${fmtHours(avg)} of screens a day.`, avg));
  } else drivers.push(mk("eyes.screen", "Screen hours", 0.15, `≤ ${t.screenHoursMax} h`, "Log screen hours", null));
  return combine("eyes", drivers, alerts);
}

function heart(c: Ctx): Omit<SystemReport, "prevScore" | "delta"> {
  const drivers: Driver[] = [];
  const alerts: Alert[] = [];
  const bp = measuresOf(c.state, "bp").filter((m) => m.date <= c.asOf && diffDays(m.date, c.asOf) <= 60 && isNum(m.value2));
  if (bp.length) {
    const last = bp.slice(-3);
    const sys = mean(last.map((m) => m.value))!;
    const dia = mean(last.map((m) => m.value2!))!;
    const cat = bpCategory(sys, dia);
    const score = ({ normal: 100, elevated: 75, stage1: 50, stage2: 25, severe: 5 } as Record<string, number>)[cat.key] ?? 50;
    const v = `${Math.round(sys)}/${Math.round(dia)}`;
    drivers.push(mk("heart.bp", "Blood pressure", 0.35, "< 120/80", "Measure your blood pressure", score, `${v} mm Hg`, `Blood pressure ${v}: ${cat.label.toLowerCase()}.`, sys));
    if (cat.key === "severe") alerts.push({ level: "urgent", text: "A reading above 180/120 needs medical attention today, especially with chest pain, breathlessness or vision changes." });
    else if (cat.key === "stage2") alerts.push({ level: "clinician", text: "Readings at 140/90 or above should be reviewed with a clinician." });
    else if (cat.key === "stage1") alerts.push({ level: "info", text: "Stage 1 readings: lifestyle changes first, and a check with a clinician to judge your overall risk." });
  } else drivers.push(mk("heart.bp", "Blood pressure", 0.35, "< 120/80", "Measure your blood pressure", null));

  const rhr = [
    ...measuresOf(c.state, "rhr").filter((m) => m.date <= c.asOf && diffDays(m.date, c.asOf) <= 30).map((m) => m.value),
  ].slice(-5);
  if (rhr.length) {
    const avg = mean(rhr)!;
    drivers.push(mk("heart.rhr", "Resting heart rate", 0.2, "50–70 bpm", "Take your pulse on waking", pw(avg, [[40, 85], [45, 95], [50, 100], [60, 100], [65, 92], [70, 82], [80, 60], [90, 35], [100, 15], [110, 5]]), `${Math.round(avg)} bpm`, `Resting heart rate ${Math.round(avg)} bpm.`, avg));
  } else drivers.push(mk("heart.rhr", "Resting heart rate", 0.2, "50–70 bpm", "Take your pulse on waking", null));

  const target = c.state.targets.activeMinutesWeek;
  const wk = weeklyTotal(c, (v) => v.activeMinutes);
  if (wk) {
    const ratio = wk.total / Math.max(1, target);
    drivers.push(mk("heart.cardio", "Active minutes", 0.3, `${target} min a week`, "Log active minutes", pw(ratio, [[0, 5], [0.33, 35], [0.66, 70], [1, 100]]), `${Math.round(wk.total)} min a week`, `${Math.round(wk.total)} active minutes this week against ${target}.`, wk.total));
  } else drivers.push(mk("heart.cardio", "Active minutes", 0.3, `${target} min a week`, "Log active minutes", null));

  drivers.push(labDriver(c, "heart", "heart.labs", 0.15));
  return combine("heart", drivers, alerts);
}

function labDriver(c: Ctx, system: SystemId, id: string, weight: number): Driver {
  const latestMap = latestLabs(c.state, c.asOf);
  const relevant = [...latestMap.values()].filter(
    (r) => marker(r.marker)?.system === system && diffDays(r.date, c.asOf) <= 400,
  );
  const label = system === "heart" ? "Lipids and blood" : "Blood sugar and labs";
  if (!relevant.length) return mk(id, label, weight, "All in range", "Add lab results when you have them", null);
  const verdicts = relevant.map((r) => ({ r, v: classifyLab(r, c.state.profile) }));
  const flagged = verdicts.filter((x) => x.v.level !== "ok");
  const worst = flagged.some((x) => x.v.level === "off") ? 35 : flagged.length ? 65 : 100;
  const names = flagged.map((x) => `${marker(x.r.marker)?.short ?? x.r.marker} (${x.v.label.toLowerCase()})`);
  const detail = flagged.length
    ? `${names.slice(0, 2).join(" and ")}${names.length > 2 ? ` and ${names.length - 2} more` : ""} outside the healthy band.`
    : `All ${relevant.length} recent lab markers in range.`;
  return mk(id, label, weight, "All in range", "Add lab results when you have them", worst, flagged.length ? `${flagged.length} of ${relevant.length} flagged` : `${relevant.length} in range`, detail);
}

function metabolism(c: Ctx): Omit<SystemReport, "prevScore" | "delta"> {
  const p = c.state.profile;
  const t = c.state.targets;
  const drivers: Driver[] = [];
  const height = p?.heightCm;
  const series = weightSeries(c.state).filter((x) => x.date <= c.asOf && diffDays(x.date, c.asOf) <= 90);
  const waist = latest(c.state, "waist", c.asOf);
  const waistFresh = waist && diffDays(waist.date, c.asOf) <= 120 ? waist : undefined;

  if (series.length && height) {
    const kg = series[series.length - 1].trend;
    const b = bmi(kg, height);
    const cat = bmiCategory(b, p?.bmiScale);
    const points: Array<[number, number]> =
      p?.bmiScale === "asian"
        ? [[16, 40], [17.5, 70], [18.5, 95], [20, 100], [22.9, 100], [25, 80], [27.5, 55], [32.5, 30], [37.5, 15]]
        : [[16, 40], [17.5, 70], [18.5, 95], [20, 100], [24.9, 100], [27, 80], [30, 55], [35, 30], [40, 15]];
    drivers.push(mk("metabolism.bmi", "BMI", waistFresh ? 0.18 : 0.45, p?.bmiScale === "asian" ? "18.5–22.9" : "18.5–24.9", "Add your weight", pw(b, points), `${b.toFixed(1)} · ${cat.label}`, `BMI ${b.toFixed(1)}, ${cat.label.toLowerCase()}.`, b));
  } else {
    drivers.push(mk("metabolism.bmi", "BMI", 0.45, p?.bmiScale === "asian" ? "18.5–22.9" : "18.5–24.9", height ? "Add your weight" : "Add your height and weight", null));
  }

  if (waistFresh && height) {
    const r = waistFresh.value / height;
    const cat = whtrCategory(r);
    drivers.push(mk("metabolism.whtr", "Waist-to-height", 0.27, "< 0.50", "Measure your waist", pw(r, [[0.35, 80], [0.4, 100], [0.49, 100], [0.5, 88], [0.55, 70], [0.6, 45], [0.7, 20]]), `${r.toFixed(2)} · ${cat.label}`, r < 0.5 ? `Waist-to-height ${r.toFixed(2)}, under half your height.` : `Waist-to-height ${r.toFixed(2)}; the target is under 0.50 (${Math.round(height / 2)} cm waist).`, r));
  } else {
    drivers.push(mk("metabolism.whtr", "Waist-to-height", 0.27, "< 0.50", "Measure your waist", null));
  }

  drivers.push(labDriver(c, "metabolism", "metabolism.labs", 0.2));

  const water = accumValues(c, (v) => v.waterL);
  if (water.length >= 3) {
    const avg = mean(water)!;
    drivers.push(mk("metabolism.water", "Water", 0.12, `${t.waterL} L a day`, "Log water in check-ins", pw(avg / t.waterL, [[0, 0], [0.5, 45], [0.8, 80], [1, 100]]), `${avg.toFixed(1)} L a day`, `${avg.toFixed(1)} L of water a day against ${t.waterL} L.`, avg));
  } else drivers.push(mk("metabolism.water", "Water", 0.12, `${t.waterL} L a day`, "Log water in check-ins", null));

  const veg = accumValues(c, (v) => v.veg);
  if (veg.length >= 3) {
    const avg = mean(veg)!;
    drivers.push(mk("metabolism.veg", "Fruit and veg", 0.15, `${t.veg} portions`, "Log portions in check-ins", pw(avg / t.veg, [[0, 0], [0.4, 40], [0.8, 82], [1, 100]]), `${avg.toFixed(1)} portions`, `${avg.toFixed(1)} portions of fruit and veg a day against ${t.veg}.`, avg));
  } else drivers.push(mk("metabolism.veg", "Fruit and veg", 0.15, `${t.veg} portions`, "Log portions in check-ins", null));

  const alc = weeklyTotal(c, (v) => v.alcohol);
  if (alc) {
    drivers.push(mk("metabolism.alcohol", "Alcohol", 0.08, "≤ 3 a week", "Log drinks in check-ins", pw(alc.total, [[0, 100], [3, 100], [7, 85], [14, 55], [21, 30], [28, 15]]), `${round(alc.total, 1)} a week`, `${round(alc.total, 1)} drinks a week.`, alc.total));
  } else drivers.push(mk("metabolism.alcohol", "Alcohol", 0.08, "≤ 3 a week", "Log drinks in check-ins", null));
  return combine("metabolism", drivers, []);
}

function movement(c: Ctx): Omit<SystemReport, "prevScore" | "delta"> {
  const t = c.state.targets;
  const drivers: Driver[] = [];
  const steps = accumValues(c, (v) => v.steps);
  if (steps.length >= 3) {
    const avg = mean(steps)!;
    const ratio = avg / Math.max(1, t.steps);
    drivers.push(mk("movement.steps", "Steps", 0.4, `${fmtSteps(t.steps)} a day`, "Log steps in check-ins", pw(ratio, [[0, 0], [0.3, 25], [0.6, 60], [0.85, 85], [1, 100]]), `${fmtSteps(avg)} a day`, ratio >= 1 ? `${fmtSteps(avg)} steps a day, on target.` : `${fmtSteps(avg)} steps a day, ${fmtSteps(t.steps - avg)} short of ${fmtSteps(t.steps)}.`, avg));
  } else drivers.push(mk("movement.steps", "Steps", 0.4, `${fmtSteps(t.steps)} a day`, "Log steps in check-ins", null));

  const wk = weeklyTotal(c, (v) => v.activeMinutes);
  if (wk) {
    const ratio = wk.total / Math.max(1, t.activeMinutesWeek);
    drivers.push(mk("movement.active", "Active minutes", 0.35, `${t.activeMinutesWeek} min a week`, "Log active minutes", pw(ratio, [[0, 0], [0.33, 35], [0.66, 70], [1, 100]]), `${Math.round(wk.total)} min a week`, `${Math.round(wk.total)} active minutes a week; the floor is ${t.activeMinutesWeek}.`, wk.total));
  } else drivers.push(mk("movement.active", "Active minutes", 0.35, `${t.activeMinutesWeek} min a week`, "Log active minutes", null));

  const st = weeklyTotal(c, (v) => (v.logged ? (v.strength ? 1 : 0) : undefined));
  if (st) {
    const n = Math.round(st.total);
    drivers.push(mk("movement.strength", "Strength sessions", 0.25, `${t.strengthDays} a week`, "Tick strength in check-ins", pw(n / Math.max(1, t.strengthDays), [[0, 15], [0.5, 60], [1, 100]]), `${n} a week`, n >= t.strengthDays ? `${n} strength sessions this week.` : `${n} of ${t.strengthDays} strength sessions this week.`, n));
  } else drivers.push(mk("movement.strength", "Strength sessions", 0.25, `${t.strengthDays} a week`, "Tick strength in check-ins", null));
  return combine("movement", drivers, []);
}

const ENGINES: Record<SystemId, (c: Ctx) => Omit<SystemReport, "prevScore" | "delta">> = {
  learning,
  mood,
  sleep,
  eyes,
  heart,
  metabolism,
  movement,
};

const reportCache = new WeakMap<DatumState, Map<ISODate, Reports>>();

export function computeReports(state: DatumState, asOf: ISODate): Reports {
  let byDate = reportCache.get(state);
  if (!byDate) {
    byDate = new Map();
    reportCache.set(state, byDate);
  }
  const hit = byDate.get(asOf);
  if (hit) return hit;

  const ctx: Ctx = { state, asOf };
  const prevCtx: Ctx = { state, asOf: addDays(asOf, -7) };
  const systems = {} as Record<SystemId, SystemReport>;
  for (const id of SYSTEM_IDS) {
    const now = ENGINES[id](ctx);
    const prev = ENGINES[id](prevCtx);
    systems[id] = {
      ...now,
      prevScore: prev.score,
      delta: now.score !== null && prev.score !== null ? now.score - prev.score : null,
    };
  }
  const known = SYSTEM_IDS.map((id) => systems[id]).filter((r) => r.score !== null);
  const score = known.length ? Math.round(mean(known.map((r) => r.score!))!) : null;
  // Compare like with like: only systems that had a score in both weeks.
  const both = SYSTEM_IDS.filter((id) => systems[id].score !== null && systems[id].prevScore !== null);
  const delta = both.length ? Math.round(mean(both.map((id) => systems[id].score!))! - mean(both.map((id) => systems[id].prevScore!))!) : null;
  const reports: Reports = {
    asOf,
    systems,
    overall: {
      score,
      status: statusOf(score),
      calibrated: known.length,
      delta,
    },
  };
  byDate.set(asOf, reports);
  return reports;
}

/** Score history for sparklines: one point per week, oldest first. */
export function scoreHistory(state: DatumState, id: SystemId, asOf: ISODate, weeks = 8): Array<number | null> {
  const out: Array<number | null> = [];
  for (let i = weeks - 1; i >= 0; i--) out.push(computeReports(state, addDays(asOf, -7 * i)).systems[id].score);
  return out;
}

export function fmtScore(score: number | null): string {
  return score === null ? "—" : fmtNum(score);
}
