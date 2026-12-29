/**
 * "In your body": what Datum knows about you, attached to the part it concerns.
 * Everything is read from the app's state at runtime; nothing personal lives in code.
 */
import { ageFrom, beatsPerDay, bsaMosteller, ckdStage, dayAvg, dayCount, farPointCm, fib4, meridians, recentLab } from "../lib/anatomy";
import { bpCategory, latest, whtrCategory } from "../lib/body";
import { addDays, diffDays, fmtShort } from "../lib/dates";
import { latestRx, rxStatus } from "../lib/eyes";
import { classifyLab, fmtLabValue, marker } from "../lib/labs";
import type { DatumState, DayLog, EyeSide, ISODate } from "../lib/types";
import { fmtLength, fmtMinutes, fmtNum } from "../lib/units";

export interface Mine {
  key: string;
  label: string;
  value: string;
  note?: string;
  level?: "ok" | "drift" | "off";
  src?: string[];
  /** Where to add or see the data. */
  to?: string;
}

export interface MineCtx {
  state: DatumState;
  asOf: ISODate;
}

const sum = (c: MineCtx, field: keyof DayLog, n = 7) => {
  let t = 0;
  let d = 0;
  for (let i = 0; i < n; i++) {
    const v = c.state.days[addDays(c.asOf, -i)]?.[field];
    if (typeof v === "number") {
      t += v;
      d++;
    }
  }
  return d ? { total: t, days: d } : null;
};

const fresh = (date: ISODate, asOf: ISODate, days: number) => date <= asOf && diffDays(date, asOf) <= days;

export function bsa(c: MineCtx): Mine | null {
  const h = c.state.profile?.heightCm;
  const w = latest(c.state, "weight", c.asOf);
  if (!h || !w) return null;
  return {
    key: "bsa",
    label: "Your skin's area",
    value: `${bsaMosteller(h, w.value).toFixed(2)} m²`,
    note: "From your height and latest weight.",
    src: ["mosteller1987"],
    to: "/body",
  };
}

export function rhr(c: MineCtx): Mine | null {
  const m = latest(c.state, "rhr", c.asOf);
  if (!m || !fresh(m.date, c.asOf, 120)) return null;
  return {
    key: "rhr",
    label: "Resting pulse",
    value: `${fmtNum(m.value)} a minute`,
    note: `About ${fmtNum(Math.round(beatsPerDay(m.value) / 1000))},000 beats a day. Measured ${fmtShort(m.date)}.`,
    level: m.value > 100 ? "drift" : "ok",
    src: ["ahaHeartRate"],
    to: "/body",
  };
}

export function bp(c: MineCtx): Mine | null {
  const m = latest(c.state, "bp", c.asOf);
  if (!m || m.value2 === undefined || !fresh(m.date, c.asOf, 180)) return null;
  const cat = bpCategory(m.value, m.value2);
  return {
    key: "bp",
    label: "Blood pressure",
    value: `${fmtNum(m.value)}/${fmtNum(m.value2)} mm Hg`,
    note: `${cat.label}. Measured ${fmtShort(m.date)}.`,
    level: cat.level,
    src: ["aha2025"],
    to: "/body",
  };
}

export function activity(c: MineCtx): Mine | null {
  const s = sum(c, "activeMinutes");
  if (!s) return null;
  const target = c.state.targets.activeMinutesWeek;
  return {
    key: "activity",
    label: "Active minutes, last 7 days",
    value: fmtMinutes(s.total),
    note: `Target ${fmtMinutes(target)} a week.`,
    level: s.total >= target ? "ok" : "drift",
    src: ["who2020"],
    to: "/log",
  };
}

export function strength(c: MineCtx): Mine | null {
  const logged = sum(c, "steps") || sum(c, "activeMinutes");
  if (!logged) return null;
  const n = dayCount(c.state, "strength", c.asOf);
  const target = c.state.targets.strengthDays;
  return {
    key: "strength",
    label: "Strength days, last 7 days",
    value: `${n} of ${target}`,
    note: "Muscles and bones both respond to load.",
    level: n >= target ? "ok" : "drift",
    src: ["who2020"],
    to: "/log",
  };
}

export function steps(c: MineCtx): Mine | null {
  const a = dayAvg(c.state, "steps", c.asOf);
  if (!a) return null;
  return { key: "steps", label: "Steps a day, last 7 days", value: fmtNum(Math.round(a.avg)), level: a.avg >= c.state.targets.steps ? "ok" : "drift", to: "/log" };
}

export function sleep(c: MineCtx): Mine | null {
  const a = dayAvg(c.state, "sleepHours", c.asOf);
  if (!a) return null;
  return {
    key: "sleep",
    label: "Sleep a night, last 7 days",
    value: `${a.avg.toFixed(1)} h`,
    note: "Adults need 7 or more.",
    level: a.avg >= 7 ? "ok" : a.avg >= 6 ? "drift" : "off",
    src: ["aasm2015"],
    to: "/log",
  };
}

export function study(c: MineCtx): Mine | null {
  const s = sum(c, "studyMinutes");
  const fromSessions = c.state.sessions
    .filter((x) => x.date <= c.asOf && diffDays(x.date, c.asOf) < 7)
    .reduce((t, x) => t + (x.minutes ?? 0), 0);
  const total = (s?.total ?? 0) + fromSessions;
  if (!s && !fromSessions) return null;
  return { key: "study", label: "Study, last 7 days", value: fmtMinutes(total), note: "Sleep after learning helps it stick.", src: ["rasch2013"], to: "/study" };
}

export function mood(c: MineCtx): Mine | null {
  const a = dayAvg(c.state, "mood", c.asOf);
  if (!a) return null;
  return { key: "mood", label: "Mood, last 7 days", value: `${a.avg.toFixed(1)} of 5`, to: "/log" };
}

export function stress(c: MineCtx): Mine | null {
  const a = dayAvg(c.state, "stress", c.asOf);
  if (!a) return null;
  return { key: "stress", label: "Stress, last 7 days", value: `${a.avg.toFixed(1)} of 5`, note: "1 is calm, 5 is very stressed.", level: a.avg <= 3 ? "ok" : "drift", to: "/log" };
}

export function screens(c: MineCtx): Mine | null {
  const a = dayAvg(c.state, "screenHours", c.asOf);
  if (!a) return null;
  const max = c.state.targets.screenHoursMax;
  return {
    key: "screens",
    label: "Screen time a day, last 7 days",
    value: `${a.avg.toFixed(1)} h`,
    note: "Bright screens late in the evening hold back melatonin.",
    level: a.avg <= max ? "ok" : "drift",
    src: ["chang2015"],
    to: "/log",
  };
}

export function eyeBreaks(c: MineCtx): Mine | null {
  const a = dayAvg(c.state, "eyeBreaks", c.asOf);
  if (!a) return null;
  return { key: "breaks", label: "Eye breaks a day, last 7 days", value: a.avg.toFixed(1), level: a.avg >= c.state.targets.eyeBreaks ? "ok" : "drift", src: ["aao2020"], to: "/focus" };
}

export function water(c: MineCtx): Mine | null {
  const a = dayAvg(c.state, "waterL", c.asOf);
  if (!a) return null;
  const t = c.state.targets.waterL;
  return { key: "water", label: "Water a day, last 7 days", value: `${a.avg.toFixed(1)} L`, note: `Target ${t} L.`, level: a.avg >= t * 0.9 ? "ok" : "drift", src: ["efsa2010"], to: "/log" };
}

export function veg(c: MineCtx): Mine | null {
  const a = dayAvg(c.state, "veg", c.asOf);
  if (!a) return null;
  const t = c.state.targets.veg;
  return {
    key: "veg",
    label: "Fruit and veg a day, last 7 days",
    value: `${a.avg.toFixed(1)} portions`,
    note: `Target ${t}. They carry the fibre your gut bacteria live on.`,
    level: a.avg >= t ? "ok" : "drift",
    src: ["whoDiet", "who2023fibre"],
    to: "/log",
  };
}

export function alcohol(c: MineCtx): Mine | null {
  const s = sum(c, "alcohol");
  if (!s) return null;
  return {
    key: "alcohol",
    label: "Alcohol, last 7 days",
    value: `${fmtNum(s.total)} standard drink${s.total === 1 ? "" : "s"}`,
    note: "The liver clears almost all of it. Less is better for the liver.",
    level: s.total === 0 ? "ok" : s.total <= 7 ? undefined : "drift",
    to: "/log",
  };
}

export function waist(c: MineCtx): Mine | null {
  const m = latest(c.state, "waist", c.asOf);
  if (!m || !fresh(m.date, c.asOf, 365)) return null;
  const h = c.state.profile?.heightCm;
  const r = h ? m.value / h : null;
  const cat = r ? whtrCategory(r) : null;
  return {
    key: "waist",
    label: "Waist",
    value: fmtLength(m.value, c.state.profile),
    note: r && cat ? `Waist-to-height ${r.toFixed(2)}: ${cat.label.toLowerCase()}. Fat around the middle tracks fat in the liver.` : undefined,
    level: cat?.level,
    src: ["ashwell2012"],
    to: "/body",
  };
}

export function lab(c: MineCtx, key: string): Mine | null {
  const r = recentLab(c.state, key, c.asOf);
  const def = marker(key);
  if (!r || !def) return null;
  const v = classifyLab(r, c.state.profile);
  return {
    key: `lab-${key}`,
    label: def.name,
    value: `${fmtLabValue(r)} ${def.unit}`,
    note: `${v.label}. Tested ${fmtShort(r.date)}.`,
    level: v.level,
    src: def.evidence,
    to: "/body#labs",
  };
}

export function fib4Item(c: MineCtx): Mine | null {
  const age = ageFrom(c.state.profile, c.asOf);
  const ast = recentLab(c.state, "ast", c.asOf);
  const alt = recentLab(c.state, "alt", c.asOf);
  const plt = recentLab(c.state, "platelets", c.asOf);
  if (!age || !ast || !alt || !plt) return null;
  const f = fib4(age, ast.value, alt.value, plt.value);
  if (!f) return null;
  return {
    key: "fib4",
    label: "FIB-4 liver score",
    value: f.value.toFixed(2),
    note: `${f.label}. From your age, AST, ALT and platelets.`,
    level: f.level,
    src: ["sterling2006", "rinella2023"],
    to: "/anatomy/liver",
  };
}

export function kidneyStage(c: MineCtx): Mine | null {
  const r = recentLab(c.state, "egfr", c.asOf);
  if (!r) return null;
  const s = ckdStage(r.value);
  return {
    key: "ckd",
    label: "Kidney filtering (eGFR)",
    value: `${fmtNum(r.value)} · stage ${s.stage}`,
    note: `${s.label}. Tested ${fmtShort(r.date)}.${s.stage === "G1" || s.stage === "G2" ? " Not kidney disease without other signs of damage." : ""}`,
    level: s.level,
    src: ["kdigo2024"],
    to: "/body#labs",
  };
}

function farText(side: EyeSide): { value: string; note: string } | null {
  const [weak, strong] = meridians(side.sph, side.cyl ?? 0);
  const a = farPointCm(weak);
  const b = farPointCm(strong);
  if (a === null && b === null) return null;
  const fmt = (cm: number) => (cm >= 100 ? `${(cm / 100).toFixed(cm >= 1000 ? 0 : 1)} m` : `${Math.round(cm)} cm`);
  if (a !== null && b !== null && Math.abs(a - b) > 1) {
    return { value: `${fmt(a)} and ${fmt(b)}`, note: "Two distances because astigmatism focuses lines at different angles differently." };
  }
  return { value: fmt(b ?? a!), note: "Beyond this distance things blur without glasses." };
}

export function farPoints(c: MineCtx): Mine[] {
  const rx = latestRx(c.state);
  if (!rx) return [];
  const out: Mine[] = [];
  for (const [k, side, name] of [["od", rx.od, "Right eye"], ["os", rx.os, "Left eye"]] as const) {
    const f = farText(side);
    if (f) out.push({ key: `far-${k}`, label: `${name}: sharp without glasses to`, value: f.value, note: f.note, src: ["eyerounds"], to: "/anatomy/eye" });
  }
  const st = rxStatus(rx, c.asOf);
  out.push({
    key: "exam",
    label: "Next eye exam",
    value: fmtShort(st.examDue),
    note: st.examOverdue ? "Overdue." : st.examSoon ? "Due soon." : "Yearly is the guideline for adults.",
    level: st.examOverdue ? "drift" : "ok",
    src: ["aoa2023"],
    to: "/body#rx",
  });
  return out;
}

type Fn = (c: MineCtx) => Mine | null | Mine[];
const L = (key: string): Fn => (c) => lab(c, key);

const BY_PART: Record<string, Fn[]> = {
  skin: [bsa],
  heart: [rhr, bp, activity, L("ldl")],
  aorta: [bp],
  carotid: [bp],
  armArteries: [bp, rhr],
  legArteries: [steps, activity],
  legVeins: [steps],
  calf: [steps],
  liver: [fib4Item, L("alt"), L("ast"), L("ggt"), alcohol, waist],
  gallbladder: [L("bili"), L("alp")],
  bileDucts: [L("alp"), L("ggt"), L("bili")],
  portalVein: [L("albumin")],
  kidneys: [kidneyStage, L("creatinine"), bp, water],
  bladder: [water],
  ureters: [water],
  adrenal: [stress, sleep],
  eye: [farPoints, screens, eyeBreaks],
  brain: [sleep, study, mood],
  hypothalamus: [sleep],
  pineal: [screens, sleep],
  pancreas: [L("glucose"), L("hba1c")],
  thyroid: [L("tsh")],
  parathyroid: [L("vitD")],
  stomach: [alcohol],
  smallIntestine: [veg, water],
  colon: [veg, water],
  lungRight: [activity],
  lungLeft: [activity],
  diaphragm: [activity],
  spine: [strength],
  femur: [strength, L("vitD")],
  quadriceps: [strength, steps],
  flexors: [strength],
  trapezius: [screens],
  iliopsoas: [steps],
  spleen: [L("platelets"), L("hemoglobin")],
};

export function mineFor(id: string, c: MineCtx): Mine[] {
  const out: Mine[] = [];
  for (const f of BY_PART[id] ?? []) {
    const r = f(c);
    if (Array.isArray(r)) out.push(...r);
    else if (r) out.push(r);
  }
  return out;
}

/** Whether a part has anything personal to show once data exists. */
export function hasMine(id: string): boolean {
  return !!BY_PART[id]?.length;
}
