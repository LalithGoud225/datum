import type { Profile } from "./types";

export const KG_PER_LB = 0.45359237;
export const CM_PER_IN = 2.54;

export const kgToLb = (kg: number) => kg / KG_PER_LB;
export const lbToKg = (lb: number) => lb * KG_PER_LB;
export const cmToIn = (cm: number) => cm / CM_PER_IN;
export const inToCm = (inch: number) => inch * CM_PER_IN;

/** 175.26 → { ft: 5, in: 9 } */
export function cmToFtIn(cm: number): { ft: number; in: number } {
  const total = Math.round(cmToIn(cm));
  return { ft: Math.floor(total / 12), in: total % 12 };
}

export function ftInToCm(ft: number, inch: number): number {
  return inToCm(ft * 12 + inch);
}

const imperial = (p: Profile | null | undefined) => p?.units === "imperial";

/** Proper minus sign for display. */
export function signed(n: number, dp = 1): string {
  const s = Math.abs(n).toFixed(dp);
  if (Number(s) === 0) return `±${s}`;
  return n > 0 ? `+${s}` : `−${s}`;
}

export function fmtNum(n: number, dp = 0): string {
  const s = n.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp });
  return s.replace("-", "−");
}

export function fmtWeight(kg: number, p?: Profile | null, dp = 1): string {
  return imperial(p) ? `${fmtNum(kgToLb(kg), dp)} lb` : `${fmtNum(kg, dp)} kg`;
}

export function weightValue(kg: number, p?: Profile | null): number {
  return imperial(p) ? kgToLb(kg) : kg;
}

export function weightUnit(p?: Profile | null): string {
  return imperial(p) ? "lb" : "kg";
}

export function fromWeightInput(v: number, p?: Profile | null): number {
  return imperial(p) ? lbToKg(v) : v;
}

export function fmtLength(cm: number, p?: Profile | null, dp = 1): string {
  return imperial(p) ? `${fmtNum(cmToIn(cm), dp)} in` : `${fmtNum(cm, dp)} cm`;
}

export function lengthValue(cm: number, p?: Profile | null): number {
  return imperial(p) ? cmToIn(cm) : cm;
}

export function lengthUnit(p?: Profile | null): string {
  return imperial(p) ? "in" : "cm";
}

export function fromLengthInput(v: number, p?: Profile | null): number {
  return imperial(p) ? inToCm(v) : v;
}

export function fmtHeight(cm: number, p?: Profile | null): string {
  if (imperial(p)) {
    const { ft, in: inch } = cmToFtIn(cm);
    return `${ft}′${inch}″`;
  }
  return `${fmtNum(cm, 1)} cm`;
}

export function fmtHours(h: number): string {
  const whole = Math.floor(h);
  const mins = Math.round((h - whole) * 60);
  if (mins === 60) return `${whole + 1} h`;
  return mins ? `${whole} h ${String(mins).padStart(2, "0")}` : `${whole} h`;
}

export function fmtMinutes(m: number): string {
  if (m < 60) return `${Math.round(m)} min`;
  const h = Math.floor(m / 60);
  const r = Math.round(m % 60);
  return r ? `${h} h ${String(r).padStart(2, "0")}` : `${h} h`;
}

export function fmtSteps(n: number): string {
  return fmtNum(Math.round(n));
}
