import type { DatumState, Profile, Settings, Targets } from "./types";

export const DEFAULT_TARGETS: Targets = {
  sleepHours: 7.5,
  studyMinutes: 90,
  studyDays: 5,
  steps: 8000,
  activeMinutesWeek: 150,
  strengthDays: 2,
  waterL: 2,
  veg: 5,
  eyeBreaks: 6,
  screenHoursMax: 9,
  meditationMinutes: 10,
};

export const DEFAULT_SETTINGS: Settings = {
  aiModel: "claude-opus-5-5",
  twinMode: "orbit",
  eyeBreakSound: true,
};

export function emptyState(): DatumState {
  return {
    version: 1,
    profile: null,
    targets: { ...DEFAULT_TARGETS },
    days: {},
    measures: [],
    labs: [],
    rx: [],
    sessions: [],
    plans: [],
    trials: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function newProfile(partial: Partial<Profile> = {}): Profile {
  return {
    bmiScale: "who",
    units: "metric",
    goals: [],
    createdAt: Date.now(),
    ...partial,
  };
}

export function uid(prefix = ""): string {
  const c = globalThis.crypto;
  const id = c && "randomUUID" in c ? c.randomUUID().replace(/-/g, "").slice(0, 16) : Math.random().toString(36).slice(2, 18);
  return prefix ? `${prefix}_${id}` : id;
}
