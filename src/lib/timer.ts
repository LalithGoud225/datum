import { useEffect, useState, useSyncExternalStore } from "react";
import { toISODate } from "./dates";
import { addSession, getState } from "./store";

/**
 * The study timer lives outside React so a session keeps running while you move around
 * the app, and survives a reload. Every 20 minutes of study it prompts a 20-second eye
 * break (the 20-20-20 rule) and counts the breaks you take.
 */

export const BREAK_EVERY_MS = 20 * 60_000;
export const BREAK_MS = 20_000;
const KEY = "datum:timer";

export interface TimerState {
  status: "idle" | "running" | "paused" | "done";
  topic: string;
  plannedMin: number;
  startedAt: number;
  /** Running time banked before the current run. */
  elapsedMs: number;
  /** When the current run began; null when paused or stopped. */
  runStart: number | null;
  breaks: number;
  skipped: number;
  nextBreakMs: number;
  /** End of the 20-second eye break in progress. */
  breakUntil: number | null;
}

const IDLE: TimerState = {
  status: "idle",
  topic: "",
  plannedMin: 25,
  startedAt: 0,
  elapsedMs: 0,
  runStart: null,
  breaks: 0,
  skipped: 0,
  nextBreakMs: BREAK_EVERY_MS,
  breakUntil: null,
};

function restore(): TimerState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return IDLE;
    const t = JSON.parse(raw) as TimerState;
    if (typeof t.status !== "string" || typeof t.startedAt !== "number") return IDLE;
    // Abandon sessions older than a day.
    if (t.status !== "idle" && Date.now() - t.startedAt > 86_400_000) return IDLE;
    return { ...IDLE, ...t };
  } catch {
    return IDLE;
  }
}

let state: TimerState = typeof localStorage === "undefined" ? IDLE : restore();
const listeners = new Set<() => void>();
let loop: ReturnType<typeof setInterval> | null = null;

function set(next: TimerState) {
  state = next;
  try {
    if (next.status === "idle") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage full or blocked: the timer still works for this visit */
  }
  listeners.forEach((l) => l());
  ensureLoop();
}

export const elapsedOf = (t: TimerState, at = Date.now()) => t.elapsedMs + (t.runStart !== null ? at - t.runStart : 0);

function ensureLoop() {
  const needed = state.status === "running" || state.breakUntil !== null;
  if (needed && !loop) loop = setInterval(tick, 250);
  if (!needed && loop) {
    clearInterval(loop);
    loop = null;
  }
}

function tick() {
  const now = Date.now();
  let t = state;
  if (t.breakUntil !== null && now >= t.breakUntil) {
    t = { ...t, breaks: t.breaks + 1, breakUntil: null, nextBreakMs: t.nextBreakMs + BREAK_EVERY_MS };
    chime("soft");
  }
  if (t.status === "running") {
    const e = elapsedOf(t, now);
    if (e >= t.plannedMin * 60_000) {
      t = { ...t, status: "done", elapsedMs: t.plannedMin * 60_000, runStart: null, breakUntil: null };
      chime("done");
      notify("Study block done", "Rate your focus and save the session.");
    } else if (t.breakUntil === null && e >= t.nextBreakMs) {
      t = { ...t, breakUntil: now + BREAK_MS };
      chime("break");
      notify("Eye break", "Look at something 20 feet (6 metres) away for 20 seconds.");
    }
  }
  if (t !== state) set(t);
}

export function useTimer(): TimerState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

/** Re-render on an interval while active, for clocks. */
export function useNow(active: boolean, ms = 250): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [active, ms]);
  return active ? now : Date.now();
}

export function start(topic: string, plannedMin: number) {
  primeAudio();
  const now = Date.now();
  set({ ...IDLE, status: "running", topic: topic.trim(), plannedMin, startedAt: now, runStart: now });
}

export function pause() {
  if (state.status !== "running") return;
  set({ ...state, status: "paused", elapsedMs: elapsedOf(state), runStart: null });
}

export function resume() {
  if (state.status !== "paused") return;
  primeAudio();
  set({ ...state, status: "running", runStart: Date.now() });
}

/** End early: keeps the time studied so far. */
export function finish() {
  if (state.status !== "running" && state.status !== "paused") return;
  set({ ...state, status: "done", elapsedMs: elapsedOf(state), runStart: null, breakUntil: null });
}

export function takeBreakNow() {
  if (state.breakUntil !== null) return;
  primeAudio();
  set({ ...state, breakUntil: Date.now() + BREAK_MS });
}

export function skipBreak() {
  if (state.breakUntil === null) return;
  set({ ...state, breakUntil: null, skipped: state.skipped + 1, nextBreakMs: state.nextBreakMs + BREAK_EVERY_MS });
}

export function discard() {
  set(IDLE);
}

/** Saves the finished session to the log. Returns the minutes saved. */
export function save(focus?: number): number {
  const minutes = Math.round(state.elapsedMs / 60_000);
  if (minutes >= 1) {
    addSession({
      date: toISODate(new Date(state.startedAt)),
      startedAt: state.startedAt,
      minutes,
      topic: state.topic || "Study",
      focus,
      eyeBreaks: state.breaks,
    });
  }
  set(IDLE);
  return minutes;
}

if (typeof window !== "undefined") {
  ensureLoop();
  // A tab that was asleep catches up as soon as it is visible.
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && tick());
}

/* ───────────────────────── sound and notifications ───────────────────────── */

let audio: AudioContext | null = null;

/** Browsers only allow sound after a click, so the start button primes it. */
export function primeAudio() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    audio = null;
  }
}

function chime(kind: "break" | "done" | "soft") {
  if (!getState().settings.eyeBreakSound || !audio) return;
  try {
    const t0 = audio.currentTime + 0.02;
    const notes = kind === "done" ? [659, 784, 988] : kind === "break" ? [880, 659] : [988];
    notes.forEach((f, i) => {
      const o = audio!.createOscillator();
      const g = audio!.createGain();
      const t = t0 + i * 0.2;
      o.type = "sine";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(kind === "soft" ? 0.06 : 0.14, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g).connect(audio!.destination);
      o.start(t);
      o.stop(t + 0.2);
    });
  } catch {
    /* no audio */
  }
}

function notify(title: string, body: string) {
  if (typeof document === "undefined" || document.visibilityState === "visible") return;
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const opts: NotificationOptions = { body, tag: "datum-timer", icon: "icons/icon-192.png" };
  navigator.serviceWorker?.getRegistration?.().then(
    (reg) => {
      if (reg) void reg.showNotification(title, opts);
      else {
        try {
          new Notification(title, opts);
        } catch {
          /* some mobile browsers only allow service-worker notifications */
        }
      }
    },
    () => undefined,
  );
}

export const notificationsSupported = () => typeof window !== "undefined" && "Notification" in window;
export const notificationsOn = () => notificationsSupported() && Notification.permission === "granted";
export async function askNotifications(): Promise<boolean> {
  if (!notificationsSupported()) return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  return (await Notification.requestPermission()) === "granted";
}

export function fmtClock(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(h ? 2 : 1, "0");
  return `${h ? `${h}:` : ""}${mm}:${String(sec).padStart(2, "0")}`;
}
