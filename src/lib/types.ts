/** Datum's data model. Everything is stored on the device; nothing here is sent anywhere. */

export type SystemId = "learning" | "mood" | "sleep" | "eyes" | "heart" | "metabolism" | "movement";

export const SYSTEM_IDS: readonly SystemId[] = [
  "learning",
  "mood",
  "sleep",
  "eyes",
  "heart",
  "metabolism",
  "movement",
] as const;

/** A local calendar date, YYYY-MM-DD. */
export type ISODate = string;

/** One morning check-in. Sleep fields describe the night that ended on this date. */
export interface DayLog {
  date: ISODate;
  sleepHours?: number;
  bedtime?: string; // "HH:MM", 24 h
  wakeTime?: string;
  sleepQuality?: number; // 1–5
  mood?: number; // 1–5
  energy?: number; // 1–5
  stress?: number; // 1–5, 1 = calm
  meditationMinutes?: number;
  /** Study done without the timer. Timer sessions are added on top. */
  studyMinutes?: number;
  focus?: number; // 1–5
  screenHours?: number;
  /** Eye breaks taken without the timer. Timer prompts are added on top. */
  eyeBreaks?: number;
  eyeStrain?: number; // 1–5, 1 = none
  steps?: number;
  activeMinutes?: number;
  strength?: boolean;
  mobility?: boolean;
  outdoorMinutes?: number;
  waterL?: number;
  veg?: number; // portions of fruit and vegetables
  alcohol?: number; // standard drinks
  note?: string;
  updatedAt?: number;
}

export type DayField = Exclude<keyof DayLog, "date" | "updatedAt" | "note">;

export type MeasureKind = "weight" | "waist" | "bp" | "rhr" | "bodyFat";

/**
 * A body measurement in canonical units:
 * weight kg · waist cm · bp mm Hg (value = systolic, value2 = diastolic) · rhr bpm · bodyFat %.
 */
export interface Measure {
  id: string;
  date: ISODate;
  kind: MeasureKind;
  value: number;
  value2?: number;
  note?: string;
}

/** A lab result, stored in the marker's canonical unit. */
export interface LabResult {
  id: string;
  date: ISODate;
  marker: string;
  value: number;
  unit: string;
  refLow?: number;
  refHigh?: number;
  source?: string;
}

export interface EyeSide {
  sph: number;
  cyl?: number;
  axis?: number;
  add?: number;
}

export interface EyeRx {
  id: string;
  examDate: ISODate;
  expiryDate?: ISODate;
  od: EyeSide; // right eye
  os: EyeSide; // left eye
  pdRight?: number;
  pdLeft?: number;
  pdTotal?: number;
  provider?: string;
  notes?: string;
  /** Glasses must be worn to drive (a licence restriction). */
  drivingRestriction?: boolean;
}

export interface StudySession {
  id: string;
  date: ISODate;
  startedAt: number;
  minutes: number;
  topic: string;
  focus?: number;
  eyeBreaks: number;
}

export type GoalId = "sleep" | "focus" | "weight" | "strength" | "stress" | "eyes" | "heart" | "energy";

export interface Profile {
  name?: string;
  heightCm?: number;
  birthYear?: number;
  /** Only used to pick sex-specific reference ranges. Optional. */
  sex?: "female" | "male";
  /** WHO standard cut-offs, or the WHO 2004 action points for Asian populations. */
  bmiScale: "who" | "asian";
  units: "metric" | "imperial";
  goals: GoalId[];
  createdAt: number;
}

export interface Targets {
  sleepHours: number;
  studyMinutes: number;
  studyDays: number;
  steps: number;
  activeMinutesWeek: number;
  strengthDays: number;
  waterL: number;
  veg: number;
  eyeBreaks: number;
  screenHoursMax: number;
  meditationMinutes: number;
}

export interface PlanItem {
  id: string;
  /** null for items that touch every system, like the daily check-in. */
  system: SystemId | null;
  kind: "habit" | "task";
  title: string;
  why: string;
  how: string[];
  measure: string;
  evidence: string[];
  checkKey?: string;
  /** Dates ticked by hand. */
  ticks: ISODate[];
  done?: boolean;
}

export interface WeekPlan {
  weekStart: ISODate;
  createdAt: number;
  lever: SystemId | null;
  items: PlanItem[];
  tasks: PlanItem[];
}

export type TrialMetric =
  | "sleepHours"
  | "sleepQuality"
  | "mood"
  | "energy"
  | "stress"
  | "focus"
  | "studyTotal"
  | "steps"
  | "eyeStrain";

export interface Trial {
  id: string;
  title: string;
  system: SystemId;
  metric: TrialMetric;
  start: ISODate;
  days: number;
  hypothesis: string;
  createdAt: number;
  status: "active" | "done" | "stopped";
}

export interface Settings {
  cortexUrl?: string;
  aiModel: string;
  twinMode: "orbit" | "elevation";
  eyeBreakSound: boolean;
}

export interface DatumState {
  version: 1;
  profile: Profile | null;
  targets: Targets;
  days: Record<ISODate, DayLog>;
  measures: Measure[];
  labs: LabResult[];
  rx: EyeRx[];
  sessions: StudySession[];
  plans: WeekPlan[];
  trials: Trial[];
  settings: Settings;
}

export type Status = "ok" | "drift" | "off" | "unknown";
