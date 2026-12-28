import { addDays, lastNDays } from "./dates";
import { dayView, type DayView } from "./scoring";
import { corrP, isNum, mean, pearson, round } from "./stats";
import type { DatumState, ISODate, SystemId } from "./types";

/**
 * How the seven systems feed each other. Each link comes from research; Datum then
 * checks whether your own logs show the same pattern.
 */

export interface PairDef {
  /** The DayView field x reads, so actions that move it can cite this link. */
  xKey: keyof DayView;
  x: (d: DayView) => number | undefined;
  y: (d: DayView) => number | undefined;
  /** 0: same day. 1: x today, y tomorrow. */
  lag: 0 | 1;
  /** Expected direction of the relationship. */
  expect: 1 | -1;
  xLabel: string;
  yLabel: string;
  /** Split x here to describe the effect in plain words. */
  split: number;
  splitLabel: [string, string];
  yUnit: string;
}

export interface LinkDef {
  from: SystemId;
  to: SystemId;
  mechanism: string;
  evidence: string[];
  strength: number;
  pair?: PairDef;
}

export const LINKS: LinkDef[] = [
  {
    from: "sleep",
    to: "mood",
    mechanism: "Short or broken sleep lowers mood and raises stress the next day.",
    evidence: ["pilcher1996"],
    strength: 1,
    pair: {
      xKey: "sleepTotal",
      x: (d) => d.sleepTotal,
      y: (d) => d.mood,
      lag: 0,
      expect: 1,
      xLabel: "hours slept",
      yLabel: "mood",
      split: 7,
      splitLabel: ["after 7 h or more", "after less than 7 h"],
      yUnit: "/ 5",
    },
  },
  {
    from: "sleep",
    to: "learning",
    mechanism: "Sleep consolidates what you learned and restores attention.",
    evidence: ["rasch2013"],
    strength: 1,
    pair: {
      xKey: "sleepTotal",
      x: (d) => d.sleepTotal,
      y: (d) => d.focus,
      lag: 0,
      expect: 1,
      xLabel: "hours slept",
      yLabel: "focus",
      split: 7,
      splitLabel: ["after 7 h or more", "after less than 7 h"],
      yUnit: "/ 5",
    },
  },
  {
    from: "sleep",
    to: "metabolism",
    mechanism: "Sleeping more cut energy intake by about 270 kcal a day in adults with overweight.",
    evidence: ["tasali2022"],
    strength: 0.8,
  },
  {
    from: "movement",
    to: "mood",
    mechanism: "Walking, jogging, yoga and strength training ease low mood.",
    evidence: ["noetel2024"],
    strength: 1,
    pair: {
      xKey: "activeMinutes",
      x: (d) => d.activeMinutes,
      y: (d) => d.mood,
      lag: 0,
      expect: 1,
      xLabel: "active minutes",
      yLabel: "mood",
      split: 30,
      splitLabel: ["on days with 30+ active minutes", "on other days"],
      yUnit: "/ 5",
    },
  },
  {
    from: "movement",
    to: "sleep",
    mechanism: "Regular exercise improves how long and how well you sleep.",
    evidence: ["kredlow2015"],
    strength: 0.8,
    pair: {
      xKey: "steps",
      x: (d) => d.steps,
      y: (d) => d.sleepQuality,
      lag: 1,
      expect: 1,
      xLabel: "steps",
      yLabel: "sleep quality that night",
      split: 8000,
      splitLabel: ["after 8,000+ step days", "after quieter days"],
      yUnit: "/ 5",
    },
  },
  {
    from: "movement",
    to: "heart",
    mechanism: "150–300 active minutes a week lowers blood pressure and resting heart rate.",
    evidence: ["who2020"],
    strength: 1,
  },
  {
    from: "movement",
    to: "metabolism",
    mechanism: "Activity improves insulin sensitivity and helps hold a lower weight.",
    evidence: ["who2020"],
    strength: 0.9,
  },
  {
    from: "movement",
    to: "learning",
    mechanism: "A bout of exercise gives a short boost to attention and thinking.",
    evidence: ["chang2012"],
    strength: 0.6,
    pair: {
      xKey: "activeMinutes",
      x: (d) => d.activeMinutes,
      y: (d) => d.focus,
      lag: 0,
      expect: 1,
      xLabel: "active minutes",
      yLabel: "focus",
      split: 30,
      splitLabel: ["on days with 30+ active minutes", "on other days"],
      yUnit: "/ 5",
    },
  },
  {
    from: "metabolism",
    to: "heart",
    mechanism: "A waist over half your height, high blood sugar and lipids raise heart risk.",
    evidence: ["ashwell2012", "nice2025"],
    strength: 1,
  },
  {
    from: "mood",
    to: "sleep",
    mechanism: "Stress and worry at bedtime delay sleep and make it lighter.",
    evidence: ["akerstedt2006"],
    strength: 0.8,
    pair: {
      xKey: "stress",
      x: (d) => d.stress,
      y: (d) => d.sleepQuality,
      lag: 1,
      expect: -1,
      xLabel: "stress",
      yLabel: "sleep quality that night",
      split: 3.5,
      splitLabel: ["after high-stress days", "after calmer days"],
      yUnit: "/ 5",
    },
  },
  {
    from: "mood",
    to: "learning",
    mechanism: "Acute stress impairs working memory and flexible thinking.",
    evidence: ["shields2016"],
    strength: 0.8,
    pair: {
      xKey: "stress",
      x: (d) => d.stress,
      y: (d) => d.focus,
      lag: 0,
      expect: -1,
      xLabel: "stress",
      yLabel: "focus",
      split: 3.5,
      splitLabel: ["on high-stress days", "on calmer days"],
      yUnit: "/ 5",
    },
  },
  {
    from: "eyes",
    to: "learning",
    mechanism: "Tired, dry eyes cut study sessions short; regular breaks reduce strain.",
    evidence: ["talens2023"],
    strength: 0.6,
    pair: {
      xKey: "eyeStrain",
      x: (d) => d.eyeStrain,
      y: (d) => d.focus,
      lag: 0,
      expect: -1,
      xLabel: "eye strain",
      yLabel: "focus",
      split: 3,
      splitLabel: ["on high-strain days", "on low-strain days"],
      yUnit: "/ 5",
    },
  },
];

export interface LinkCheck {
  link: LinkDef;
  n: number;
  r: number | null;
  p: number | null;
  confirmed: boolean;
  /** Plain-words effect, e.g. "Mood averages 3.9 after 7 h or more vs 3.1 after less than 7 h." */
  effect: string | null;
}

const MIN_PAIRS = 14;

export function checkLink(state: DatumState, link: LinkDef, asOf: ISODate, days = 90): LinkCheck {
  const base: LinkCheck = { link, n: 0, r: null, p: null, confirmed: false, effect: null };
  if (!link.pair) return base;
  const pair = link.pair;
  const xs: number[] = [];
  const ys: number[] = [];
  for (const d of lastNDays(addDays(asOf, -pair.lag), days)) {
    const x = pair.x(dayView(state, d));
    const y = pair.y(dayView(state, addDays(d, pair.lag)));
    if (isNum(x) && isNum(y)) {
      xs.push(x);
      ys.push(y);
    }
  }
  const n = xs.length;
  if (n < 5) return { ...base, n };
  const r = pearson(xs, ys);
  if (r === null) return { ...base, n };
  const p = corrP(r, n);
  const confirmed = n >= MIN_PAIRS && Math.sign(r) === pair.expect && Math.abs(r) >= 0.3 && p < 0.05;
  const hi = ys.filter((_, i) => xs[i] >= pair.split);
  const lo = ys.filter((_, i) => xs[i] < pair.split);
  let effect: string | null = null;
  if (hi.length >= 3 && lo.length >= 3) {
    const name = pair.yLabel.charAt(0).toUpperCase() + pair.yLabel.slice(1);
    effect = `${name} averages ${mean(hi)!.toFixed(1)} ${pair.splitLabel[0]} vs ${mean(lo)!.toFixed(1)} ${pair.splitLabel[1]}.`;
  }
  return { link, n, r: round(r, 2), p, confirmed, effect };
}

export function checkAllLinks(state: DatumState, asOf: ISODate): LinkCheck[] {
  return LINKS.map((l) => checkLink(state, l, asOf));
}

export function linksFrom(id: SystemId): LinkDef[] {
  return LINKS.filter((l) => l.from === id);
}

export function linksTo(id: SystemId): LinkDef[] {
  return LINKS.filter((l) => l.to === id);
}
