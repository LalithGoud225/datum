import { addDays, diffDays } from "./dates";
import { mean } from "./stats";
import type { DatumState, DayLog, ISODate, LabResult, Profile } from "./types";

/** Body surface area in m² (Mosteller 1987). */
export function bsaMosteller(heightCm: number, weightKg: number): number {
  return Math.sqrt((heightCm * weightKg) / 3600);
}

export interface Fib4 {
  value: number;
  band: "low" | "indeterminate" | "high";
  label: string;
  level: "ok" | "drift" | "off";
}

/**
 * FIB-4 = age × AST ÷ (platelets × √ALT) (Sterling 2006). Cut-offs from AASLD 2023:
 * below 1.3 (below 2.0 at 65 and over) makes advanced scarring unlikely; above 2.67 is high.
 */
export function fib4(age: number, ast: number, alt: number, plateletsE9: number): Fib4 | null {
  if (!(age > 0 && ast > 0 && alt > 0 && plateletsE9 > 0)) return null;
  const value = (age * ast) / (plateletsE9 * Math.sqrt(alt));
  const low = age >= 65 ? 2.0 : 1.3;
  if (value < low) return { value, band: "low", label: "Low: advanced scarring unlikely", level: "ok" };
  if (value <= 2.67) return { value, band: "indeterminate", label: "In between: ask about a liver scan", level: "drift" };
  return { value, band: "high", label: "High: talk to a doctor", level: "off" };
}

export interface CkdStage {
  stage: "G1" | "G2" | "G3a" | "G3b" | "G4" | "G5";
  label: string;
  level: "ok" | "drift" | "off";
}

/** KDIGO 2024 G stage from eGFR. G1 and G2 are kidney disease only with other signs of damage. */
export function ckdStage(egfr: number): CkdStage {
  if (egfr >= 90) return { stage: "G1", label: "Normal or high", level: "ok" };
  if (egfr >= 60) return { stage: "G2", label: "Mildly decreased", level: "ok" };
  if (egfr >= 45) return { stage: "G3a", label: "Mildly to moderately decreased", level: "off" };
  if (egfr >= 30) return { stage: "G3b", label: "Moderately to severely decreased", level: "off" };
  if (egfr >= 15) return { stage: "G4", label: "Severely decreased", level: "off" };
  return { stage: "G5", label: "Kidney failure range", level: "off" };
}

/** Average of a numeric day-log field over the n days up to asOf, with how many days had it. */
export function dayAvg(
  state: DatumState,
  field: keyof DayLog,
  asOf: ISODate,
  n = 7,
): { avg: number; days: number } | null {
  const vals: number[] = [];
  for (let i = 0; i < n; i++) {
    const v = state.days[addDays(asOf, -i)]?.[field];
    if (typeof v === "number" && Number.isFinite(v)) vals.push(v);
  }
  const avg = mean(vals);
  return avg === null ? null : { avg, days: vals.length };
}

/** Count of days with a true boolean field over the n days up to asOf. */
export function dayCount(state: DatumState, field: keyof DayLog, asOf: ISODate, n = 7): number {
  let c = 0;
  for (let i = 0; i < n; i++) if (state.days[addDays(asOf, -i)]?.[field] === true) c++;
  return c;
}

/** Heartbeats in a day at a given resting pulse. */
export function beatsPerDay(bpm: number): number {
  return bpm * 60 * 24;
}

/**
 * Far point in cm for a short-sighted meridian: the farthest distance that eye sees sharply
 * without glasses. Null for zero or long-sighted powers, which have no far point in front of the eye.
 */
export function farPointCm(dioptres: number): number | null {
  if (!(dioptres < 0)) return null;
  return 100 / -dioptres;
}

/** The two principal meridians of a sphero-cylinder, weakest first. */
export function meridians(sph: number, cyl = 0): [number, number] {
  const a = sph;
  const b = sph + cyl;
  return a >= b ? [a, b] : [b, a];
}

/** Age in whole years in the given calendar year, from a birth year alone (may be one year high). */
export function ageFrom(profile: Profile | null | undefined, asOf: ISODate): number | null {
  const y = profile?.birthYear;
  if (!y) return null;
  return Number(asOf.slice(0, 4)) - y;
}

/** Most recent result for a marker on or before asOf, within maxDays. */
export function recentLab(state: DatumState, marker: string, asOf: ISODate, maxDays = 400): LabResult | undefined {
  let best: LabResult | undefined;
  for (const r of state.labs) {
    if (r.marker !== marker || r.date > asOf || diffDays(r.date, asOf) > maxDays) continue;
    if (!best || r.date > best.date) best = r;
  }
  return best;
}
