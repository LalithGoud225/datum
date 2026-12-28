import { addDays, diffDays } from "./dates";
import { emaSeries, linreg, round } from "./stats";
import type { DatumState, ISODate, Measure, MeasureKind, Profile } from "./types";

export function bmi(kg: number, cm: number): number {
  const m = cm / 100;
  return kg / (m * m);
}

export interface Category {
  key: string;
  label: string;
  level: "ok" | "drift" | "off";
}

export function bmiCategory(value: number, scale: Profile["bmiScale"] = "who"): Category {
  if (value < 18.5) return { key: "under", label: "Underweight", level: "drift" };
  if (scale === "asian") {
    if (value < 23) return { key: "normal", label: "Healthy range", level: "ok" };
    if (value < 27.5) return { key: "increased", label: "Increased risk", level: "drift" };
    return { key: "high", label: "High risk", level: "off" };
  }
  if (value < 25) return { key: "normal", label: "Healthy range", level: "ok" };
  if (value < 30) return { key: "over", label: "Overweight", level: "drift" };
  if (value < 35) return { key: "obese1", label: "Obesity class I", level: "off" };
  if (value < 40) return { key: "obese2", label: "Obesity class II", level: "off" };
  return { key: "obese3", label: "Obesity class III", level: "off" };
}

/** Weight range for a healthy BMI at this height. */
export function healthyWeightRange(cm: number, scale: Profile["bmiScale"] = "who"): [number, number] {
  const m2 = (cm / 100) ** 2;
  return [18.5 * m2, (scale === "asian" ? 22.9 : 24.9) * m2];
}

export function whtrCategory(r: number): Category {
  if (r < 0.4) return { key: "low", label: "Below 0.4", level: "drift" };
  if (r < 0.5) return { key: "healthy", label: "Healthy", level: "ok" };
  if (r < 0.6) return { key: "increased", label: "Increased risk", level: "drift" };
  return { key: "high", label: "High risk", level: "off" };
}

export type BpCategory = Category & { urgent?: boolean };

/** AHA/ACC 2025 categories (unchanged from 2017). */
export function bpCategory(sys: number, dia: number): BpCategory {
  if (sys > 180 || dia > 120) return { key: "severe", label: "Severe (seek care)", level: "off", urgent: true };
  if (sys >= 140 || dia >= 90) return { key: "stage2", label: "Stage 2 hypertension", level: "off" };
  if (sys >= 130 || dia >= 80) return { key: "stage1", label: "Stage 1 hypertension", level: "off" };
  if (sys >= 120) return { key: "elevated", label: "Elevated", level: "drift" };
  return { key: "normal", label: "Normal", level: "ok" };
}

export function measuresOf(state: DatumState, kind: MeasureKind): Measure[] {
  return state.measures
    .filter((m) => m.kind === kind)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1));
}

export function latest(state: DatumState, kind: MeasureKind, onOrBefore?: ISODate): Measure | undefined {
  const all = measuresOf(state, kind);
  for (let i = all.length - 1; i >= 0; i--) if (!onOrBefore || all[i].date <= onOrBefore) return all[i];
  return undefined;
}

export interface WeightPoint {
  date: ISODate;
  raw: number;
  trend: number;
}

/** One point per day (last weigh-in of the day) with a smoothed trend line. */
export function weightSeries(state: DatumState): WeightPoint[] {
  const byDay = new Map<ISODate, number>();
  for (const m of measuresOf(state, "weight")) byDay.set(m.date, m.value);
  const dates = [...byDay.keys()].sort();
  if (!dates.length) return [];
  const t0 = dates[0];
  const trend = emaSeries(
    dates.map((d) => ({ t: diffDays(t0, d), v: byDay.get(d)! })),
    0.1,
  );
  return dates.map((d, i) => ({ date: d, raw: byDay.get(d)!, trend: trend[i] }));
}

export interface WeightTrend {
  current: number;
  /** kg per week; negative is losing. */
  slopePerWeek: number | null;
  r2: number | null;
  points: number;
}

export function weightTrend(state: DatumState, asOf: ISODate, windowDays = 28): WeightTrend | null {
  const series = weightSeries(state).filter((p) => p.date <= asOf);
  if (!series.length) return null;
  const recent = series.filter((p) => diffDays(p.date, asOf) < windowDays);
  const current = series[series.length - 1].trend;
  if (recent.length < 4) return { current, slopePerWeek: null, r2: null, points: recent.length };
  const fit = linreg(
    recent.map((p) => diffDays(asOf, p.date)),
    recent.map((p) => p.raw),
  );
  return {
    current,
    slopePerWeek: fit ? round(fit.slope * 7, 2) : null,
    r2: fit ? fit.r2 : null,
    points: recent.length,
  };
}

/** When the current trend would reach a goal weight, if it is heading that way. */
export function forecastDate(trend: WeightTrend, goalKg: number, asOf: ISODate): ISODate | null {
  if (trend.slopePerWeek === null || trend.r2 === null || trend.r2 < 0.25) return null;
  const gap = goalKg - trend.current;
  if (gap === 0) return asOf;
  if (Math.sign(gap) !== Math.sign(trend.slopePerWeek) || Math.abs(trend.slopePerWeek) < 0.05) return null;
  const days = Math.round((gap / trend.slopePerWeek) * 7);
  if (days > 730) return null;
  return addDays(asOf, days);
}

/** A first, evidence-backed milestone: 5% of current weight. */
export function milestoneKg(currentKg: number): number {
  return round(currentKg * 0.95, 1);
}
