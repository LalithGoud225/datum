import { isISODate } from "./dates";
import { DEFAULT_SETTINGS, DEFAULT_TARGETS, emptyState, newProfile } from "./defaults";
import { MARKER_BY_KEY } from "./labs";
import type { DatumState, DayLog, EyeRx, EyeSide, GoalId, LabResult, Measure, Profile, StudySession, Trial } from "./types";

/**
 * Moving data in and out: JSON files, and private links that carry data in the URL
 * fragment (the part after #), which browsers never send to the server.
 */

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

function toB64url(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    if (i + 1 < bytes.length) out += B64[(n >> 6) & 63];
    if (i + 2 < bytes.length) out += B64[n & 63];
  }
  return out;
}

function fromB64url(s: string): Uint8Array {
  const clean = s.replace(/[^A-Za-z0-9\-_]/g, "");
  const out: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const a = B64.indexOf(clean[i]);
    const b = B64.indexOf(clean[i + 1]);
    const c = i + 2 < clean.length ? B64.indexOf(clean[i + 2]) : -1;
    const d = i + 3 < clean.length ? B64.indexOf(clean[i + 3]) : -1;
    const n = (a << 18) | (b << 12) | ((c < 0 ? 0 : c) << 6) | (d < 0 ? 0 : d);
    out.push((n >> 16) & 255);
    if (c >= 0) out.push((n >> 8) & 255);
    if (d >= 0) out.push(n & 255);
  }
  return new Uint8Array(out);
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

export interface LinkPayload {
  app: "datum";
  v: 1;
  note?: string;
  data: Partial<DatumState>;
}

export async function encodePayload(p: LinkPayload): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(p));
  if (typeof CompressionStream === "function") {
    return `z.${toB64url(await pipe(bytes, new CompressionStream("deflate-raw")))}`;
  }
  return `j.${toB64url(bytes)}`;
}

export async function decodePayload(s: string): Promise<LinkPayload> {
  const [kind, body] = [s.slice(0, 2), s.slice(2)];
  let bytes = fromB64url(body);
  if (kind === "z.") bytes = await pipe(bytes, new DecompressionStream("deflate-raw"));
  else if (kind !== "j.") throw new Error("This link is not a Datum link.");
  const parsed = JSON.parse(new TextDecoder().decode(bytes)) as LinkPayload;
  if (parsed?.app !== "datum" || parsed.v !== 1 || typeof parsed.data !== "object") {
    throw new Error("This link is not a Datum link.");
  }
  return parsed;
}

export function linkFor(baseUrl: string, payload: string): string {
  return `${baseUrl.replace(/#.*$/, "")}#/import?d=${payload}`;
}

/* ───────────────────────── validation ───────────────────────── */

const num = (x: unknown, lo = -Infinity, hi = Infinity): number | undefined =>
  typeof x === "number" && Number.isFinite(x) && x >= lo && x <= hi ? x : undefined;
const str = (x: unknown, max = 2000): string | undefined => (typeof x === "string" ? x.slice(0, max) : undefined);
const bool = (x: unknown): boolean | undefined => (typeof x === "boolean" ? x : undefined);
const time = (x: unknown): string | undefined => (typeof x === "string" && /^\d{1,2}:\d{2}$/.test(x) ? x : undefined);
const date = (x: unknown): string | undefined => (isISODate(x) ? x : undefined);
const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const obj = (x: unknown): Record<string, unknown> => (x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {});

function compact<T extends object>(o: T): T {
  for (const k of Object.keys(o) as Array<keyof T>) if (o[k] === undefined) delete o[k];
  return o;
}

const GOALS: GoalId[] = ["sleep", "focus", "weight", "strength", "stress", "eyes", "heart", "energy"];

export function cleanProfile(x: unknown): Profile | null {
  const o = obj(x);
  if (!Object.keys(o).length) return null;
  return compact({
    ...newProfile(),
    name: str(o.name, 60),
    heightCm: num(o.heightCm, 50, 260),
    birthYear: num(o.birthYear, 1900, 2100),
    sex: o.sex === "female" || o.sex === "male" ? o.sex : undefined,
    bmiScale: o.bmiScale === "asian" ? "asian" : "who",
    units: o.units === "imperial" ? "imperial" : "metric",
    goals: arr(o.goals).filter((g): g is GoalId => GOALS.includes(g as GoalId)),
    createdAt: num(o.createdAt) ?? Date.now(),
  } as Profile);
}

function cleanDay(key: string, x: unknown): DayLog | null {
  const o = obj(x);
  const d = date(o.date) ?? date(key);
  if (!d) return null;
  const scale = (v: unknown) => {
    const n = num(v, 1, 5);
    return n === undefined ? undefined : Math.round(n);
  };
  return compact({
    date: d,
    sleepHours: num(o.sleepHours, 0, 24),
    bedtime: time(o.bedtime),
    wakeTime: time(o.wakeTime),
    sleepQuality: scale(o.sleepQuality),
    mood: scale(o.mood),
    energy: scale(o.energy),
    stress: scale(o.stress),
    meditationMinutes: num(o.meditationMinutes, 0, 1440),
    studyMinutes: num(o.studyMinutes, 0, 1440),
    focus: scale(o.focus),
    screenHours: num(o.screenHours, 0, 24),
    eyeBreaks: num(o.eyeBreaks, 0, 500),
    eyeStrain: scale(o.eyeStrain),
    steps: num(o.steps, 0, 200000),
    activeMinutes: num(o.activeMinutes, 0, 1440),
    strength: bool(o.strength),
    mobility: bool(o.mobility),
    outdoorMinutes: num(o.outdoorMinutes, 0, 1440),
    waterL: num(o.waterL, 0, 20),
    veg: num(o.veg, 0, 50),
    alcohol: num(o.alcohol, 0, 100),
    note: str(o.note, 4000),
    updatedAt: num(o.updatedAt),
  } as DayLog);
}

const KINDS = ["weight", "waist", "bp", "rhr", "bodyFat"] as const;
const KIND_RANGE: Record<(typeof KINDS)[number], [number, number]> = {
  weight: [20, 400],
  waist: [30, 250],
  bp: [50, 300],
  rhr: [20, 250],
  bodyFat: [2, 75],
};

function cleanMeasure(x: unknown): Measure | null {
  const o = obj(x);
  const kind = KINDS.find((k) => k === o.kind);
  const d = date(o.date);
  if (!kind || !d) return null;
  const value = num(o.value, ...KIND_RANGE[kind]);
  if (value === undefined) return null;
  const value2 = kind === "bp" ? num(o.value2, 20, 200) : undefined;
  if (kind === "bp" && value2 === undefined) return null;
  return compact({ id: str(o.id, 80) ?? `m_${kind}_${d}_${value}`, date: d, kind, value, value2, note: str(o.note, 500) });
}

function cleanLab(x: unknown): LabResult | null {
  const o = obj(x);
  const d = date(o.date);
  const marker = str(o.marker, 40);
  const value = num(o.value);
  if (!d || !marker || value === undefined) return null;
  const def = MARKER_BY_KEY.get(marker);
  return compact({
    id: str(o.id, 80) ?? `lab_${marker}_${d}`,
    date: d,
    marker,
    value,
    unit: def?.unit ?? str(o.unit, 30) ?? "",
    refLow: num(o.refLow),
    refHigh: num(o.refHigh),
    source: str(o.source, 120),
  });
}

function cleanSide(x: unknown): EyeSide | null {
  const o = obj(x);
  const sph = num(o.sph, -30, 30);
  if (sph === undefined) return null;
  return compact({ sph, cyl: num(o.cyl, -15, 15), axis: num(o.axis, 0, 180), add: num(o.add, 0, 5) });
}

function cleanRx(x: unknown): EyeRx | null {
  const o = obj(x);
  const examDate = date(o.examDate);
  const od = cleanSide(o.od);
  const os = cleanSide(o.os);
  if (!examDate || !od || !os) return null;
  return compact({
    id: str(o.id, 80) ?? `rx_${examDate}`,
    examDate,
    expiryDate: date(o.expiryDate),
    od,
    os,
    pdRight: num(o.pdRight, 20, 45),
    pdLeft: num(o.pdLeft, 20, 45),
    pdTotal: num(o.pdTotal, 40, 85),
    provider: str(o.provider, 120),
    notes: str(o.notes, 1000),
    drivingRestriction: bool(o.drivingRestriction),
  });
}

function cleanSession(x: unknown): StudySession | null {
  const o = obj(x);
  const d = date(o.date);
  const minutes = num(o.minutes, 0, 1440);
  if (!d || minutes === undefined) return null;
  return compact({
    id: str(o.id, 80) ?? `s_${d}_${minutes}`,
    date: d,
    startedAt: num(o.startedAt) ?? 0,
    minutes,
    topic: str(o.topic, 120) ?? "Study",
    focus: num(o.focus, 1, 5),
    eyeBreaks: num(o.eyeBreaks, 0, 200) ?? 0,
  });
}

const METRICS = ["sleepHours", "sleepQuality", "mood", "energy", "stress", "focus", "studyTotal", "steps", "eyeStrain"] as const;
const SYSTEMS_OK = ["learning", "mood", "sleep", "eyes", "heart", "metabolism", "movement"] as const;

function cleanTrial(x: unknown): Trial | null {
  const o = obj(x);
  const start = date(o.start);
  const metric = METRICS.find((m) => m === o.metric);
  const system = SYSTEMS_OK.find((s) => s === o.system);
  if (!start || !metric || !system) return null;
  return {
    id: str(o.id, 80) ?? `t_${start}`,
    title: str(o.title, 120) ?? "Experiment",
    system,
    metric,
    start,
    days: num(o.days, 3, 60) ?? 14,
    hypothesis: str(o.hypothesis, 400) ?? "",
    createdAt: num(o.createdAt) ?? Date.now(),
    status: o.status === "done" || o.status === "stopped" ? o.status : "active",
  };
}

const keep = <T>(xs: Array<T | null>): T[] => xs.filter((x): x is T => x !== null);

/** Turns anything (an old export, a link) into a valid state. Unknown fields are dropped. */
export function cleanState(x: unknown): DatumState {
  const o = obj(x);
  const base = emptyState();
  const days: Record<string, DayLog> = {};
  for (const [k, v] of Object.entries(obj(o.days))) {
    const d = cleanDay(k, v);
    if (d) days[d.date] = d;
  }
  const t = obj(o.targets);
  const targets = { ...DEFAULT_TARGETS };
  for (const key of Object.keys(DEFAULT_TARGETS) as Array<keyof typeof DEFAULT_TARGETS>) {
    const v = num(t[key], 0, 100000);
    if (v !== undefined) targets[key] = v;
  }
  const s = obj(o.settings);
  return {
    ...base,
    profile: cleanProfile(o.profile),
    targets,
    days,
    measures: keep(arr(o.measures).map(cleanMeasure)),
    labs: keep(arr(o.labs).map(cleanLab)),
    rx: keep(arr(o.rx).map(cleanRx)),
    sessions: keep(arr(o.sessions).map(cleanSession)),
    plans: arr(o.plans).filter((p) => isISODate(obj(p).weekStart)) as DatumState["plans"],
    trials: keep(arr(o.trials).map(cleanTrial)),
    settings: {
      ...DEFAULT_SETTINGS,
      cortexUrl: str(s.cortexUrl, 300),
      aiModel: str(s.aiModel, 80) ?? DEFAULT_SETTINGS.aiModel,
      twinMode: s.twinMode === "elevation" ? "elevation" : "orbit",
      eyeBreakSound: bool(s.eyeBreakSound) ?? true,
    },
  };
}

const unionById = <T extends { id: string }>(a: T[], b: T[]): T[] => {
  const m = new Map(a.map((x) => [x.id, x]));
  for (const x of b) m.set(x.id, x);
  return [...m.values()];
};

/** Adds incoming data to what is already on the device. Incoming values win on conflicts. */
export function mergeState(current: DatumState, incomingRaw: Partial<DatumState>): DatumState {
  const incoming = cleanState({ ...incomingRaw, settings: { ...current.settings, ...obj(incomingRaw.settings) } });
  const days = { ...current.days };
  for (const [d, log] of Object.entries(incoming.days)) days[d] = { ...days[d], ...log };
  const profile = incomingRaw.profile
    ? { ...(current.profile ?? newProfile()), ...compact({ ...(cleanProfile(incomingRaw.profile) ?? {}) }) }
    : current.profile;
  const targets = incomingRaw.targets ? { ...current.targets, ...incoming.targets } : current.targets;
  return {
    ...current,
    profile: profile as Profile | null,
    targets,
    days,
    measures: unionById(current.measures, incoming.measures),
    labs: unionById(current.labs, incoming.labs),
    rx: unionById(current.rx, incoming.rx),
    sessions: unionById(current.sessions, incoming.sessions),
    trials: unionById(current.trials, incoming.trials),
    settings: incomingRaw.settings ? incoming.settings : current.settings,
  };
}

/** What a link or file would add, in words, before anything is saved. */
export function describeData(d: Partial<DatumState>): string[] {
  const out: string[] = [];
  const p = cleanProfile(d.profile);
  if (p) {
    const bits = [p.name && `name ${p.name}`, p.heightCm && `height ${p.heightCm.toFixed(1)} cm`].filter(Boolean);
    out.push(`Profile${bits.length ? `: ${bits.join(", ")}` : ""}`);
  }
  const count = (xs: unknown, label: string, plural = `${label}s`) => {
    const n = arr(xs).length;
    if (n) out.push(`${n} ${n === 1 ? label : plural}`);
  };
  const days = Object.keys(obj(d.days)).length;
  if (days) out.push(`${days} check-in${days === 1 ? "" : "s"}`);
  count(d.measures, "body measurement");
  count(d.labs, "lab result");
  count(d.rx, "eye prescription");
  count(d.sessions, "study session");
  count(d.trials, "experiment");
  if (d.targets) out.push("Targets");
  return out;
}
