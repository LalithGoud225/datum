import { describe, expect, it } from "vitest";
import { bmi, bmiCategory, bpCategory, healthyWeightRange, milestoneKg, whtrCategory } from "../src/lib/body";
import { ftInToCm } from "../src/lib/units";

describe("body", () => {
  it("computes BMI for 90 kg at 5′9″", () => {
    const cm = ftInToCm(5, 9);
    expect(cm).toBeCloseTo(175.26, 2);
    expect(bmi(90, cm)).toBeCloseTo(29.3, 1);
    expect(bmiCategory(bmi(90, cm)).label).toMatch(/overweight/i);
  });

  it("supports the Asian BMI cut-offs as an option", () => {
    expect(bmiCategory(24, "who").label).toMatch(/healthy/i);
    expect(bmiCategory(24, "asian").label).toMatch(/increased risk/i);
  });

  it("gives a healthy weight range", () => {
    const [lo, hi] = healthyWeightRange(180);
    expect(lo).toBeCloseTo(60, 0);
    expect(hi).toBeCloseTo(81, 0);
  });

  it("bands waist-to-height like NICE", () => {
    expect(whtrCategory(0.45).level).toBe("ok");
    expect(whtrCategory(0.52).level).toBe("drift");
    expect(whtrCategory(0.61).level).toBe("off");
  });

  it("classifies blood pressure like the 2025 AHA/ACC guideline", () => {
    expect(bpCategory(118, 76).key).toBe("normal");
    expect(bpCategory(125, 79).key).toBe("elevated");
    expect(bpCategory(127, 83).key).toBe("stage1");
    expect(bpCategory(142, 85).key).toBe("stage2");
    expect(bpCategory(185, 100).key).toBe("severe");
  });

  it("sets a 5% first milestone", () => {
    expect(milestoneKg(90)).toBeCloseTo(85.5, 5);
  });
});
