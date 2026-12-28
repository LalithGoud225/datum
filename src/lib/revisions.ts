import { bmi, measuresOf, weightSeries } from "./body";
import { addDays, weekStart } from "./dates";
import { clamp, round } from "./stats";
import type { DatumState, ISODate } from "./types";

/**
 * Engineering drawings carry a revision letter that changes whenever the part does.
 * Datum issues one revision per week in which you measured your body.
 */

export interface Revision {
  letter: string;
  weekStart: ISODate;
  date: ISODate;
  weightKg?: number;
  waistCm?: number;
  bmi?: number;
  whtr?: number;
  /** Waist-to-height estimated from BMI when no waist is measured. */
  whtrEstimated: boolean;
  changes: string[];
}

export function revisionLetter(i: number): string {
  let n = i;
  let s = "";
  do {
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return s;
}

/** A rough population relationship, used only to shape the drawing when no waist is measured. */
export function whtrFromBmi(b: number): number {
  return clamp(0.2 + 0.0118 * b, 0.36, 0.75);
}

export function revisions(state: DatumState): Revision[] {
  const h = state.profile?.heightCm;
  const weights = weightSeries(state);
  const waists = measuresOf(state, "waist");
  const weeks = [...new Set([...weights.map((w) => weekStart(w.date)), ...waists.map((w) => weekStart(w.date))])].sort();
  const out: Revision[] = [];
  for (const ws of weeks) {
    const end = addDays(ws, 6);
    const w = [...weights].reverse().find((p) => p.date <= end);
    const wa = [...waists].reverse().find((m) => m.date <= end);
    const lastDate = [w?.date, wa?.date].filter((d): d is ISODate => !!d && d >= ws).sort().pop() ?? ws;
    const weightKg = w ? round(w.trend, 1) : undefined;
    const b = weightKg && h ? round(bmi(weightKg, h), 1) : undefined;
    const whtr = wa && h ? round(wa.value / h, 3) : b ? round(whtrFromBmi(b), 3) : undefined;
    const prev = out[out.length - 1];
    const changes: string[] = [];
    if (!prev) changes.push("First issue");
    else {
      if (weightKg !== undefined && prev.weightKg !== undefined && Math.abs(weightKg - prev.weightKg) >= 0.1) {
        changes.push(`Weight ${weightKg > prev.weightKg ? "+" : "−"}${Math.abs(weightKg - prev.weightKg).toFixed(1)} kg`);
      }
      if (wa && prev.waistCm !== undefined && Math.abs(wa.value - prev.waistCm) >= 0.1) {
        changes.push(`Waist ${wa.value > prev.waistCm ? "+" : "−"}${Math.abs(wa.value - prev.waistCm).toFixed(1)} cm`);
      }
      if (wa && prev.waistCm === undefined) changes.push("Waist measured");
      if (!changes.length) changes.push("No change");
    }
    out.push({
      letter: revisionLetter(out.length),
      weekStart: ws,
      date: lastDate,
      weightKg,
      waistCm: wa?.value,
      bmi: b,
      whtr,
      whtrEstimated: !wa,
      changes,
    });
  }
  return out;
}

export function currentRevision(state: DatumState): Revision | undefined {
  const r = revisions(state);
  return r[r.length - 1];
}
