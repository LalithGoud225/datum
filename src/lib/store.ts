import { useSyncExternalStore } from "react";
import { today, weekStart } from "./dates";
import { emptyState, uid } from "./defaults";
import { demoState } from "./demo";
import { buildPlan } from "./focus";
import { idbDelete, idbGet, idbSet, requestPersistence } from "./idb";
import { cleanState, mergeState } from "./portable";
import type { DatumState, DayLog, EyeRx, ISODate, LabResult, Measure, Profile, Settings, StudySession, Targets, Trial } from "./types";

/**
 * One store for the whole app. Every change makes a new state object, so the scoring
 * caches (keyed by state) stay correct. Real data is saved to IndexedDB; demo data
 * lives in memory only.
 */

type Mode = "user" | "demo";

interface Meta {
  ready: boolean;
  mode: Mode;
  savedAt: number | null;
  saveError: string | null;
  hasKey: boolean;
}

let state: DatumState = emptyState();
let meta: Meta = { ready: false, mode: "user", savedAt: null, saveError: null, hasKey: false };
const listeners = new Set<() => void>();
const metaListeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());
const emitMeta = () => metaListeners.forEach((l) => l());

export const getState = () => state;
export const getMeta = () => meta;

function setMeta(patch: Partial<Meta>) {
  meta = { ...meta, ...patch };
  emitMeta();
}

export function useDatum(): DatumState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getState,
    getState,
  );
}

export function useMeta(): Meta {
  return useSyncExternalStore(
    (l) => {
      metaListeners.add(l);
      return () => metaListeners.delete(l);
    },
    getMeta,
    getMeta,
  );
}

/* ───────────────────────── persistence ───────────────────────── */

const KEY = "state";
const SECRETS = "secrets";
const MODE_KEY = "datum:mode";
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleSave() {
  if (meta.mode !== "user") return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 250);
}

export async function flush(): Promise<void> {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (meta.mode !== "user") return;
  try {
    await idbSet(KEY, state);
    setMeta({ savedAt: Date.now(), saveError: null });
  } catch (e) {
    setMeta({ saveError: e instanceof Error ? e.message : "Could not save." });
  }
}

function commit(next: DatumState) {
  state = withPlan(next);
  emit();
  scheduleSave();
}

export function update(fn: (s: DatumState) => DatumState) {
  commit(fn(state));
}

/** Makes sure this week has a focus plan. */
function withPlan(s: DatumState): DatumState {
  if (!s.profile) return s;
  const week = weekStart(today());
  if (s.plans.some((p) => p.weekStart === week)) return s;
  return { ...s, plans: [...s.plans, buildPlan(s, today())].slice(-26) };
}

export async function boot(): Promise<void> {
  let mode: Mode = "user";
  try {
    mode = localStorage.getItem(MODE_KEY) === "demo" ? "demo" : "user";
  } catch {
    /* private mode */
  }
  try {
    const secrets = await idbGet<{ anthropicKey?: string }>(SECRETS);
    meta = { ...meta, hasKey: !!secrets?.anthropicKey };
    if (mode === "demo") {
      state = withPlan(demoState(today()));
    } else {
      const saved = await idbGet<unknown>(KEY);
      state = withPlan(saved ? cleanState(saved) : emptyState());
    }
  } catch (e) {
    meta = { ...meta, saveError: e instanceof Error ? e.message : "Storage unavailable." };
  }
  meta = { ...meta, ready: true, mode };
  emit();
  emitMeta();
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") void flush();
      else refreshWeek();
    });
    window.addEventListener("pagehide", () => void flush());
  }
}

/** A new week can start while the app is open. */
export function refreshWeek() {
  const next = withPlan(state);
  if (next !== state) {
    state = next;
    emit();
    scheduleSave();
  }
}

/* ───────────────────────── modes ───────────────────────── */

export function enterDemo() {
  try {
    localStorage.setItem(MODE_KEY, "demo");
  } catch {
    /* ignore */
  }
  void flush();
  state = withPlan(demoState(today()));
  setMeta({ mode: "demo" });
  emit();
}

export async function exitDemo() {
  try {
    localStorage.removeItem(MODE_KEY);
  } catch {
    /* ignore */
  }
  const saved = await idbGet<unknown>(KEY).catch(() => undefined);
  state = withPlan(saved ? cleanState(saved) : emptyState());
  setMeta({ mode: "user" });
  emit();
}

/* ───────────────────────── secrets ───────────────────────── */

export async function getApiKey(): Promise<string | undefined> {
  const s = await idbGet<{ anthropicKey?: string }>(SECRETS).catch(() => undefined);
  return s?.anthropicKey;
}

export async function setApiKey(key: string | null): Promise<void> {
  if (key) await idbSet(SECRETS, { anthropicKey: key.trim() });
  else await idbDelete(SECRETS);
  setMeta({ hasKey: !!key });
}

/* ───────────────────────── actions ───────────────────────── */

export function setProfile(patch: Partial<Profile>) {
  update((s) => ({
    ...s,
    profile: { ...(s.profile ?? { bmiScale: "who", units: "metric", goals: [], createdAt: Date.now() }), ...patch },
  }));
  void requestPersistence();
}

export function setTargets(patch: Partial<Targets>) {
  update((s) => ({ ...s, targets: { ...s.targets, ...patch } }));
}

export function setSettings(patch: Partial<Settings>) {
  update((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
}

export function saveDay(date: ISODate, patch: Partial<DayLog>) {
  update((s) => {
    const merged: DayLog = { ...(s.days[date] ?? { date }), ...patch, date, updatedAt: Date.now() };
    for (const k of Object.keys(merged) as Array<keyof DayLog>) {
      const v = merged[k];
      if (v === undefined || v === null || (typeof v === "number" && Number.isNaN(v)) || v === "") delete merged[k];
    }
    return { ...s, days: { ...s.days, [date]: merged } };
  });
}

export function addMeasure(m: Omit<Measure, "id"> & { id?: string }) {
  update((s) => ({ ...s, measures: [...s.measures, { ...m, id: m.id ?? uid("m") }] }));
}

export function deleteMeasure(id: string) {
  update((s) => ({ ...s, measures: s.measures.filter((m) => m.id !== id) }));
}

export function addLabs(results: Array<Omit<LabResult, "id">>) {
  update((s) => ({ ...s, labs: [...s.labs, ...results.map((r) => ({ ...r, id: uid("lab") }))] }));
}

export function deleteLab(id: string) {
  update((s) => ({ ...s, labs: s.labs.filter((l) => l.id !== id) }));
}

export function saveRx(rx: Omit<EyeRx, "id"> & { id?: string }) {
  update((s) => {
    const id = rx.id ?? uid("rx");
    const others = s.rx.filter((r) => r.id !== id);
    return { ...s, rx: [...others, { ...rx, id }] };
  });
}

export function deleteRx(id: string) {
  update((s) => ({ ...s, rx: s.rx.filter((r) => r.id !== id) }));
}

export function addSession(session: Omit<StudySession, "id">) {
  update((s) => ({ ...s, sessions: [...s.sessions, { ...session, id: uid("s") }] }));
}

export function deleteSession(id: string) {
  update((s) => ({ ...s, sessions: s.sessions.filter((x) => x.id !== id) }));
}

export function toggleTick(itemId: string, date: ISODate) {
  update((s) => {
    const week = weekStart(date);
    return {
      ...s,
      plans: s.plans.map((p) =>
        p.weekStart !== week
          ? p
          : {
              ...p,
              items: p.items.map((i) =>
                i.id !== itemId ? i : { ...i, ticks: i.ticks.includes(date) ? i.ticks.filter((d) => d !== date) : [...i.ticks, date] },
              ),
            },
      ),
    };
  });
}

export function toggleTask(itemId: string) {
  update((s) => {
    const week = weekStart(today());
    return {
      ...s,
      plans: s.plans.map((p) =>
        p.weekStart !== week ? p : { ...p, tasks: p.tasks.map((t) => (t.id === itemId ? { ...t, done: !t.done } : t)) },
      ),
    };
  });
}

export function replan() {
  update((s) => {
    const week = weekStart(today());
    const current = s.plans.find((p) => p.weekStart === week);
    const next = buildPlan(s, today(), current);
    return { ...s, plans: [...s.plans.filter((p) => p.weekStart !== week), next] };
  });
}

export function startTrial(t: Omit<Trial, "id" | "createdAt" | "status">) {
  update((s) => ({ ...s, trials: [...s.trials, { ...t, id: uid("t"), createdAt: Date.now(), status: "active" }] }));
}

export function setTrialStatus(id: string, status: Trial["status"]) {
  update((s) => ({ ...s, trials: s.trials.map((t) => (t.id === id ? { ...t, status } : t)) }));
}

export function deleteTrial(id: string) {
  update((s) => ({ ...s, trials: s.trials.filter((t) => t.id !== id) }));
}

export function importMerge(data: Partial<DatumState>) {
  update((s) => mergeState(s, data));
}

export function replaceAll(next: DatumState) {
  commit(cleanState(next));
}

export async function resetAll() {
  if (meta.mode === "demo") throw new Error("Leave the demo before deleting data.");
  state = emptyState();
  emit();
  await idbDelete(KEY);
  setMeta({ savedAt: Date.now() });
}
