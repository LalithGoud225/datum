import { describe, expect, it } from "vitest";
import { astigmatismLabel, axisOrientation, diopter, hasAntiFatigueNote, nextExamDue, noteAdd, rxStatus, sphericalEquivalent } from "../src/lib/eyes";
import type { EyeRx } from "../src/lib/types";

// A fictional prescription.
const rx: EyeRx = {
  id: "rx",
  examDate: "2025-10-30",
  expiryDate: "2027-10-30",
  od: { sph: -1.5, cyl: -1.75, axis: 95 },
  os: { sph: -0.75, cyl: -1.25, axis: 85 },
  pdRight: 32,
  pdLeft: 31,
  notes: "Suggested a +0.75 ADD anti-fatigue lens for screen work",
};

describe("eyes", () => {
  it("computes the spherical equivalent", () => {
    expect(sphericalEquivalent(rx.od)).toBeCloseTo(-2.375, 5);
    expect(sphericalEquivalent(rx.os)).toBeCloseTo(-1.375, 5);
  });

  it("labels the astigmatism", () => {
    expect(astigmatismLabel(-1.75)).toMatch(/low/i);
    expect(astigmatismLabel(-2.5)).toMatch(/moderate/i);
    expect(axisOrientation(rx.od)).toBe("against the rule");
    expect(axisOrientation(rx.os)).toBe("against the rule");
    expect(axisOrientation({ sph: -1, cyl: -1, axis: 175 })).toBe("with the rule");
    expect(axisOrientation({ sph: -1, cyl: -1, axis: 45 })).toBe("oblique");
  });

  it("formats diopters with a real minus sign", () => {
    expect(diopter(-1.75)).toBe("−1.75");
    expect(diopter(0.5)).toBe("+0.50");
    expect(diopter(0)).toBe("Plano");
  });

  it("tracks the annual exam and the prescription expiry separately", () => {
    expect(nextExamDue(rx)).toBe("2026-10-30");
    const s = rxStatus(rx, "2026-12-28");
    expect(s.examOverdue).toBe(true);
    expect(s.daysToExam).toBe(-59);
    expect(s.expired).toBe(false);
    expect(s.expiry).toBe("2027-10-30");
  });

  it("spots the anti-fatigue lens note", () => {
    expect(hasAntiFatigueNote(rx)).toBe(true);
    expect(noteAdd(rx)).toBe("+0.75");
    expect(noteAdd({ ...rx, notes: "ADD: +.50 for near" })).toBe("+0.50");
    expect(hasAntiFatigueNote({ ...rx, notes: "Add a screen pair later" })).toBe(false);
    expect(noteAdd({ ...rx, notes: "Add a screen pair later" })).toBeNull();
  });
});
