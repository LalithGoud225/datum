import { addMonths, diffDays } from "./dates";
import type { DatumState, EyeRx, EyeSide, ISODate } from "./types";

/** Spherical equivalent: sphere + half the cylinder. */
export function sphericalEquivalent(side: EyeSide): number {
  return side.sph + (side.cyl ?? 0) / 2;
}

export function refractionLabel(se: number): string {
  if (se <= -6) return "High myopia (nearsighted)";
  if (se <= -3) return "Moderate myopia (nearsighted)";
  if (se <= -0.5) return "Low myopia (nearsighted)";
  if (se < 0.5) return "Near zero";
  if (se < 2) return "Low hyperopia (farsighted)";
  return "Hyperopia (farsighted)";
}

export function astigmatismLabel(cyl: number | undefined): string {
  const c = Math.abs(cyl ?? 0);
  if (c < 0.75) return c === 0 ? "None" : "Minimal";
  if (c < 2) return "Low";
  if (c < 3) return "Moderate";
  return "High";
}

/**
 * Orientation of the astigmatism. With minus-cylinder notation, an axis near 180° is
 * "with the rule" and near 90° is "against the rule"; plus-cylinder flips this.
 */
export function axisOrientation(side: EyeSide): "with the rule" | "against the rule" | "oblique" | null {
  if (!side.cyl || side.axis === undefined) return null;
  let axis = ((side.axis % 180) + 180) % 180;
  if (side.cyl > 0) axis = (axis + 90) % 180;
  if (axis <= 30 || axis >= 150) return "with the rule";
  if (axis >= 60 && axis <= 120) return "against the rule";
  return "oblique";
}

/** "−1.00", "+0.50", "Plano" */
export function diopter(n: number | undefined): string {
  if (n === undefined) return "—";
  if (n === 0) return "Plano";
  const s = Math.abs(n).toFixed(2);
  return n > 0 ? `+${s}` : `−${s}`;
}

export function axisText(axis: number | undefined): string {
  return axis === undefined ? "—" : `${String(Math.round(axis)).padStart(3, "0")}°`;
}

export function latestRx(state: DatumState): EyeRx | undefined {
  return [...state.rx].sort((a, b) => (a.examDate < b.examDate ? 1 : -1))[0];
}

/** AOA 2023: a comprehensive exam every year for adults 18–64. */
export function nextExamDue(rx: EyeRx): ISODate {
  return addMonths(rx.examDate, 12);
}

export function rxExpiry(rx: EyeRx): ISODate {
  return rx.expiryDate ?? addMonths(rx.examDate, 24);
}

export interface RxStatus {
  expiry: ISODate;
  daysToExpiry: number;
  examDue: ISODate;
  daysToExam: number;
  expired: boolean;
  expiringSoon: boolean;
  examOverdue: boolean;
  examSoon: boolean;
}

export function rxStatus(rx: EyeRx, asOf: ISODate): RxStatus {
  const expiry = rxExpiry(rx);
  const examDue = nextExamDue(rx);
  const daysToExpiry = diffDays(asOf, expiry);
  const daysToExam = diffDays(asOf, examDue);
  return {
    expiry,
    daysToExpiry,
    examDue,
    daysToExam,
    expired: daysToExpiry < 0,
    expiringSoon: daysToExpiry >= 0 && daysToExpiry <= 60,
    examOverdue: daysToExam < 0,
    examSoon: daysToExam >= 0 && daysToExam <= 30,
  };
}

/** The near add written in the exam notes, such as "+0.50", if there is one. */
export function noteAdd(rx: EyeRx | undefined): string | null {
  const m = rx?.notes?.match(/\+\s?(\d?\.\d{2})\s*add\b|\badd\s*:?\s*\+\s?(\d?\.\d{2})/i);
  if (!m) return null;
  const v = m[1] ?? m[2];
  return `+${v.startsWith(".") ? `0${v}` : v}`;
}

export function hasAntiFatigueNote(rx: EyeRx | undefined): boolean {
  return !!rx?.notes && /anti[-\s]?fatigue|\+\s?\d?\.\d{2}\s*add\b|\badd\s*:?\s*\+\s?\d?\.\d{2}/i.test(rx.notes);
}
