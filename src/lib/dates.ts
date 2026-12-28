import type { ISODate } from "./types";

/** Local-calendar date helpers. Dates are YYYY-MM-DD strings in the device's time zone. */

let nowFn: () => Date = () => new Date();

/** Tests and the demo can pin "now". */
export function setNow(fn: () => Date): void {
  nowFn = fn;
}

export function now(): Date {
  return nowFn();
}

const pad = (n: number) => String(n).padStart(2, "0");

export function toISODate(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseISODate(s: ISODate): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function isISODate(s: unknown): s is ISODate {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = parseISODate(s);
  return toISODate(d) === s;
}

export function today(): ISODate {
  return toISODate(now());
}

export function addDays(s: ISODate, n: number): ISODate {
  const d = parseISODate(s);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

export function addMonths(s: ISODate, n: number): ISODate {
  const d = parseISODate(s);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return toISODate(d);
}

/** Whole days from a to b (b − a). DST-safe. */
export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((parseISODate(b).getTime() - parseISODate(a).getTime()) / 86_400_000);
}

/** Monday of the ISO week containing s. */
export function weekStart(s: ISODate): ISODate {
  const d = parseISODate(s);
  const dow = (d.getDay() + 6) % 7; // Monday = 0
  return addDays(s, -dow);
}

/** ISO-8601 week number. */
export function isoWeek(s: ISODate): { year: number; week: number } {
  const d = parseISODate(s);
  const thursday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7) + 3);
  const year = thursday.getFullYear();
  const jan4 = new Date(year, 0, 4);
  const firstThursday = new Date(year, 0, 4 - ((jan4.getDay() + 6) % 7) + 3);
  const week = 1 + Math.round((thursday.getTime() - firstThursday.getTime()) / (7 * 86_400_000));
  return { year, week };
}

/** Inclusive list of dates from start to end. */
export function range(start: ISODate, end: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}

/** The n dates ending on (and including) end, oldest first. */
export function lastNDays(end: ISODate, n: number): ISODate[] {
  return range(addDays(end, -(n - 1)), end);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "28 Dec" */
export function fmtShort(s: ISODate): string {
  const d = parseISODate(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** "28 Dec 2026" */
export function fmtLong(s: ISODate): string {
  const d = parseISODate(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "Mon 28 Dec" */
export function fmtDay(s: ISODate): string {
  const d = parseISODate(s);
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** "Nov 2027" */
export function fmtMonth(s: ISODate): string {
  const d = parseISODate(s);
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function weekdayIndex(s: ISODate): number {
  return (parseISODate(s).getDay() + 6) % 7; // Monday = 0
}

export function weekdayLetter(s: ISODate): string {
  return "MTWTFSS"[weekdayIndex(s)];
}

/** "23:30" → minutes after midnight, or null. */
export function timeToMinutes(t: string | undefined): number | null {
  if (!t) return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

export function minutesToTime(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

/**
 * Bedtime on a noon-to-noon clock, so 23:30 and 00:30 sit one hour apart
 * instead of 23 hours apart. Returns minutes after noon.
 */
export function bedtimeOffset(t: string | undefined): number | null {
  const m = timeToMinutes(t);
  return m === null ? null : (m + 720) % 1440;
}

/** Hours between bedtime and wake time, crossing midnight if needed. */
export function hoursBetween(bed: string | undefined, wake: string | undefined): number | null {
  const b = timeToMinutes(bed);
  const w = timeToMinutes(wake);
  if (b === null || w === null) return null;
  const mins = (w - b + 1440) % 1440;
  if (mins === 0) return null;
  return Math.round((mins / 60) * 4) / 4;
}

export function relativeDays(from: ISODate, to: ISODate): string {
  const n = diffDays(from, to);
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n === -1) return "yesterday";
  if (n > 0) return n < 60 ? `in ${n} days` : `in ${Math.round(n / 30.4)} months`;
  return -n < 60 ? `${-n} days ago` : `${Math.round(-n / 30.4)} months ago`;
}
