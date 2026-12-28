import { beforeAll, describe, expect, it } from "vitest";
import { isoWeek, setNow, today, weekStart } from "../src/lib/dates";
import { emptyState, newProfile } from "../src/lib/defaults";
import { demoState } from "../src/lib/demo";
import { adherence, buildPlan } from "../src/lib/focus";
import { checkAllLinks } from "../src/lib/links";
import { decodePayload, describeData, encodePayload, mergeState } from "../src/lib/portable";
import { revisionLetter, revisions } from "../src/lib/revisions";
import { weeklyReview } from "../src/lib/review";
import { computeReports, dayView } from "../src/lib/scoring";
import { welch } from "../src/lib/stats";
import { analyzeTrial } from "../src/lib/trials";
import type { DatumState } from "../src/lib/types";

const TODAY = "2026-12-28";

/** A fictional new owner: day one, a weigh-in and a glasses prescription. */
function owner(): DatumState {
  const s = emptyState();
  s.profile = newProfile({ heightCm: 172 });
  s.measures.push({ id: "w1", date: TODAY, kind: "weight", value: 84 });
  s.rx.push({
    id: "rx1",
    examDate: "2025-10-30",
    expiryDate: "2027-10-30",
    od: { sph: -1.5, cyl: -1.75, axis: 95 },
    os: { sph: -0.75, cyl: -1.25, axis: 85 },
    notes: "Suggested a +0.75 ADD anti-fatigue lens for screen work",
    drivingRestriction: true,
  });
  return s;
}

beforeAll(() => setNow(() => new Date(2026, 11, 28, 9, 0)));

describe("dates", () => {
  it("uses ISO weeks and Monday week starts", () => {
    expect(today()).toBe(TODAY);
    expect(isoWeek(TODAY)).toEqual({ year: 2026, week: 53 });
    expect(isoWeek("2027-01-04")).toEqual({ year: 2027, week: 1 });
    expect(weekStart("2027-01-03")).toBe(TODAY);
  });
});

describe("stats", () => {
  it("runs Welch's t-test", () => {
    const t = welch([5, 6, 7, 6, 5, 7, 6], [3, 4, 3, 5, 4, 3, 4])!;
    expect(t.p).toBeLessThan(0.001);
    expect(t.d).toBeGreaterThan(1.5);
    expect(welch([1, 2, 3], [1, 2, 3])!.p).toBeCloseTo(1, 5);
  });
});

describe("scoring a new owner", () => {
  it("leaves unlogged systems uncalibrated and flags the overdue exam", () => {
    const r = computeReports(owner(), TODAY);
    expect(r.systems.sleep.status).toBe("unknown");
    expect(r.systems.mood.status).toBe("unknown");
    expect(r.systems.eyes.status).not.toBe("unknown");
    expect(r.systems.eyes.headline).toMatch(/overdue by 59 days/);
    expect(r.systems.eyes.alerts.some((a) => /driving/i.test(a.text))).toBe(true);
    expect(r.systems.metabolism.headline).toMatch(/28\.4/);
  });

  it("compares the overall score like for like", () => {
    const r = computeReports(owner(), TODAY);
    // The weigh-in is from today, so last week had no metabolism score to compare.
    expect(r.systems.metabolism.prevScore).toBeNull();
    expect(r.systems.eyes.prevScore).not.toBeNull();
    expect(r.overall.delta).toBe(r.systems.eyes.delta);
  });

  it("plans calibration first, then the biggest levers", () => {
    const plan = buildPlan(owner(), TODAY);
    expect(plan.weekStart).toBe(weekStart(TODAY));
    expect(plan.items[0].checkKey).toBe("checkin");
    expect(plan.tasks.map((t) => t.id)).toContain("eyes-exam");
    const exam = plan.tasks.find((t) => t.id === "eyes-exam")!;
    expect(exam.how.join(" ")).toMatch(/\+0\.75 ADD anti-fatigue/);
    expect(plan.tasks.map((t) => t.id)).toContain("metab-waist");
  });
});

describe("the demo subject", () => {
  const s = demoState(TODAY);

  it("is deterministic", () => {
    expect(JSON.stringify(demoState(TODAY).days)).toBe(JSON.stringify(s.days));
  });

  it("calibrates all seven systems", () => {
    const r = computeReports(s, TODAY);
    expect(r.overall.calibrated).toBe(7);
    for (const rep of Object.values(r.systems)) {
      expect(rep.score).not.toBeNull();
      expect(rep.score!).toBeGreaterThanOrEqual(0);
      expect(rep.score!).toBeLessThanOrEqual(100);
    }
  });

  it("confirms the sleep-to-mood link in its own data", () => {
    const sleepMood = checkAllLinks(s, TODAY).find((c) => c.link.from === "sleep" && c.link.to === "mood")!;
    expect(sleepMood.confirmed).toBe(true);
    expect(sleepMood.r!).toBeGreaterThan(0.3);
  });

  it("picks sleep as the lever and backs it with the subject's own data", () => {
    const plan = buildPlan(s, TODAY);
    expect(plan.lever).toBe("sleep");
    expect(plan.items[0].why).toMatch(/In your data/);
    const systems = plan.items.map((i) => i.system);
    expect(new Set(systems).size).toBe(systems.length);
  });

  it("finds that the phone experiment worked", () => {
    const t = s.trials.find((x) => x.id === "demo_trial_phone")!;
    const res = analyzeTrial(s, t, TODAY);
    expect(res.verdict).toBe("improved");
  });

  it("scores adherence from logs and manual ticks", () => {
    const plan = buildPlan(s, TODAY);
    const item = { ...plan.items[0], ticks: [TODAY] };
    const a = adherence(item, s, plan.weekStart, TODAY);
    expect(a.marks[0]).toBe(true);
    expect(a.elapsed).toBe(1);
  });

  it("writes a weekly review", () => {
    const rv = weeklyReview(s, "2026-12-21", TODAY);
    expect(rv.totals.checkins).toBeGreaterThan(4);
    expect(rv.rows).toHaveLength(7);
  });

  it("issues lettered revisions", () => {
    expect(revisionLetter(0)).toBe("A");
    expect(revisionLetter(25)).toBe("Z");
    expect(revisionLetter(26)).toBe("AA");
    const revs = revisions(s);
    expect(revs.length).toBeGreaterThan(8);
    expect(revs[0].changes).toEqual(["First issue"]);
    expect(revs[revs.length - 1].weightKg!).toBeLessThan(revs[0].weightKg!);
  });

  it("counts timer sessions toward study", () => {
    const d = Object.keys(s.days).find((k) => s.sessions.some((x) => x.date === k))!;
    const v = dayView(s, d);
    const sessions = s.sessions.filter((x) => x.date === d).reduce((a, b) => a + b.minutes, 0);
    expect(v.studyTotal).toBe((s.days[d].studyMinutes ?? 0) + sessions);
  });
});

describe("private links", () => {
  it("round-trips a payload and merges it", async () => {
    const data = owner();
    const code = await encodePayload({ app: "datum", v: 1, data });
    expect(code.startsWith("z.")).toBe(true);
    const back = await decodePayload(code);
    expect(back.data.rx?.[0].od.axis).toBe(95);
    const merged = mergeState(emptyState(), back.data);
    expect(merged.profile?.heightCm).toBe(172);
    expect(merged.rx).toHaveLength(1);
    expect(merged.measures[0].value).toBe(84);
    expect(describeData(back.data)).toContain("1 eye prescription");
  });

  it("rejects links from elsewhere and drops bad values", async () => {
    await expect(decodePayload("z.AAAA")).rejects.toThrow();
    const merged = mergeState(emptyState(), {
      measures: [{ id: "x", date: TODAY, kind: "weight", value: 9999 }],
      days: { [TODAY]: { date: TODAY, mood: 9, sleepHours: 7 } },
    } as never);
    expect(merged.measures).toHaveLength(0);
    expect(merged.days[TODAY].mood).toBeUndefined();
    expect(merged.days[TODAY].sleepHours).toBe(7);
  });
});
