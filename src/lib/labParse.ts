import { isISODate } from "./dates";
import { MARKERS, convertToCanonical, normUnit, type MarkerDef } from "./labs";
import type { ISODate } from "./types";

/**
 * Offline lab-report reader. It handles the usual "Name  value  unit  range" lines from
 * US, UK and Indian lab printouts. Anything it can't read is left for you to add by hand.
 */

export interface ParsedLab {
  marker: string;
  value: number;
  unit: string;
  refLow?: number;
  refHigh?: number;
  line: string;
  /** The unit was missing and was inferred from the value. */
  guessedUnit?: boolean;
}

export interface ParseResult {
  date?: ISODate;
  results: ParsedLab[];
  skipped: string[];
}

const ALIASES: Array<{ alias: string; def: MarkerDef }> = MARKERS.flatMap((def) =>
  def.aliases.map((alias) => ({ alias, def })),
).sort((a, b) => b.alias.length - a.alias.length);

const IGNORE = /\b(ratio|non[-\s]?hdl|vldl|percent(ile)?|risk factor|calculated by|interpretation)\b/i;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const NUMBER = String.raw`(\d+(?:[.,]\d+)?)`;

export function parseLabText(text: string): ParseResult {
  const lines = text
    .replace(/[\u2012-\u2015\u2212]/g, "-")
    .replace(/\t/g, "  ")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const results: ParsedLab[] = [];
  const skipped: string[] = [];
  const seen = new Set<string>();

  for (const line of lines) {
    if (IGNORE.test(line)) continue;
    const lower = line.toLowerCase();
    // The name that starts earliest wins, then the longest: "eGFR (CKD-EPI creatinine)" is eGFR.
    let found: { def: MarkerDef; start: number; len: number; end: number } | null = null;
    for (const { alias, def } of ALIASES) {
      if (def.exclude?.test(line)) continue;
      const re = new RegExp(`(^|[^a-z0-9])${escapeRe(alias)}(?=[^a-z0-9]|$)`, "i");
      const m = re.exec(lower);
      if (!m) continue;
      const start = m.index + m[1].length;
      if (!found || start < found.start || (start === found.start && alias.length > found.len)) {
        found = { def, start, len: alias.length, end: m.index + m[0].length };
      }
    }
    if (!found || seen.has(found.def.key)) continue;

    const rest = line.slice(found.end);
    const parsed = readValue(found.def, rest);
    if (!parsed) {
      skipped.push(line);
      continue;
    }
    seen.add(found.def.key);
    results.push({ ...parsed, marker: found.def.key, line });
  }

  return { date: findDate(text), results, skipped };
}

function readValue(def: MarkerDef, rest: string): Omit<ParsedLab, "marker" | "line"> | null {
  // First number that is not part of a date or a code like "A1c" or "25(OH)".
  const re = new RegExp(String.raw`(?:^|[\s:=(])([<>≤≥]=?\s*)?${NUMBER}(?![\d/]|\s*\/\s*\d)`, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(rest))) {
    const raw = Number(m[2].replace(",", "."));
    if (!Number.isFinite(raw)) continue;
    const after = rest.slice(m.index + m[0].length);
    const unitInfo = readUnit(def, after);
    let unit = unitInfo?.unit;
    let value: number | null = raw;
    let guessedUnit = false;
    if (unit) {
      value = convertToCanonical(def, raw, unit);
      if (value === null) continue;
    } else {
      const guess = guessUnit(def, raw);
      if (!guess) continue;
      unit = guess.unit;
      value = guess.value;
      guessedUnit = true;
    }
    if (value < def.plausible[0] || value > def.plausible[1]) continue;
    const ref = readRange(after.slice(unitInfo?.length ?? 0), def, unit);
    return { value, unit: def.unit, refLow: ref?.low, refHigh: ref?.high, guessedUnit: guessedUnit || undefined };
  }
  return null;
}

function unitPatterns(def: MarkerDef): string[] {
  return [def.unit, ...def.alt.map((a) => a.unit)];
}

function readUnit(def: MarkerDef, after: string): { unit: string; length: number } | null {
  // Optional H/L flag, then one or two tokens that may form the unit.
  const m = /^\s*(?:(?:H|L|High|Low|\*)\s+)?(\S+)(\s+\S+)?/.exec(after);
  if (!m) return null;
  const one = normUnit(m[1]);
  const two = m[2] ? normUnit(m[1] + m[2]) : null;
  for (const u of unitPatterns(def).sort((a, b) => b.length - a.length)) {
    const want = normUnit(u);
    if (two === want) return { unit: u, length: m[0].length };
    if (one === want) return { unit: u, length: m[0].length - (m[2]?.length ?? 0) };
  }
  return null;
}

function guessUnit(def: MarkerDef, raw: number): { unit: string; value: number } | null {
  if (raw >= def.plausible[0] && raw <= def.plausible[1]) return { unit: def.unit, value: raw };
  for (const alt of def.alt) {
    const v = alt.toCanonical(raw);
    if (v >= def.plausible[0] && v <= def.plausible[1]) return { unit: alt.unit, value: v };
  }
  return null;
}

function readRange(s: string, def: MarkerDef, unit: string): { low?: number; high?: number } | null {
  const conv = (v: number) => convertToCanonical(def, v, unit) ?? v;
  const span = new RegExp(String.raw`${NUMBER}\s*(?:-|to)\s*${NUMBER}`).exec(s);
  if (span) {
    const lo = Number(span[1].replace(",", "."));
    const hi = Number(span[2].replace(",", "."));
    if (lo < hi) return { low: conv(lo), high: conv(hi) };
  }
  const below = new RegExp(String.raw`(?:<|≤|<=|less than|up to)\s*${NUMBER}`, "i").exec(s);
  if (below) return { high: conv(Number(below[1].replace(",", "."))) };
  const above = new RegExp(String.raw`(?:>|≥|>=|greater than|over)\s*${NUMBER}`, "i").exec(s);
  if (above) return { low: conv(Number(above[1].replace(",", "."))) };
  return null;
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

const iso = (y: number, m: number, d: number) =>
  `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/** Finds the collection date, preferring one labelled as such. */
export function findDate(text: string): ISODate | undefined {
  const lines = text.split(/\r?\n/);
  const preferred = lines.filter((l) => /collect|drawn|sample|specimen|report(ed)? date|date of test|test date/i.test(l));
  for (const group of [preferred, lines]) {
    for (const line of group) {
      const d = dateIn(line);
      if (d) return d;
    }
  }
  return undefined;
}

function dateIn(line: string): ISODate | undefined {
  let m = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(line);
  if (m) {
    const d = iso(+m[1], +m[2], +m[3]);
    if (isISODate(d)) return d;
  }
  m = /\b(\d{1,2})[/.](\d{1,2})[/.](\d{4})\b/.exec(line);
  if (m) {
    const a = +m[1];
    const b = +m[2];
    // US order unless the first number can't be a month.
    const d = a > 12 ? iso(+m[3], b, a) : iso(+m[3], a, b);
    if (isISODate(d)) return d;
  }
  m = /\b(\d{1,2})[\s-]([A-Za-z]{3,9})[\s-,]+(\d{4})\b/.exec(line);
  if (m && MONTHS[m[2].slice(0, 3).toLowerCase()]) {
    const d = iso(+m[3], MONTHS[m[2].slice(0, 3).toLowerCase()], +m[1]);
    if (isISODate(d)) return d;
  }
  m = /\b([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})\b/.exec(line);
  if (m && MONTHS[m[1].slice(0, 3).toLowerCase()]) {
    const d = iso(+m[3], MONTHS[m[1].slice(0, 3).toLowerCase()], +m[2]);
    if (isISODate(d)) return d;
  }
  return undefined;
}
