import { describe, expect, it } from "vitest";
import { parseLabText } from "../src/lib/labParse";
import { classifyLab } from "../src/lib/labs";

const US = `
Patient report                     Collected: 09/12/2026 07:42
Glucose, Fasting          96          mg/dL      70-99
Hemoglobin A1c            5.6   H     %          4.8-5.6
LDL Cholesterol Calc      132   H     mg/dL      0-99
HDL Cholesterol           44          mg/dL      >39
Triglycerides             160   H     mg/dL      0-149
Chol/HDL Ratio            4.8         ratio      0.0-5.0
Vitamin D, 25-Hydroxy     22.0  L     ng/mL      30.0-100.0
TSH                       2.10        uIU/mL     0.450-4.500
`;

const SI = `
Date of collection: 3 Mar 2026
Glucose (Fasting) : 5.3 mmol/L (3.9 - 5.5)
HbA1c 38 mmol/mol
25-OH Vitamin D  55 nmol/L
`;

describe("lab parser", () => {
  it("reads a US-style report", () => {
    const r = parseLabText(US);
    expect(r.date).toBe("2026-09-12");
    const by = Object.fromEntries(r.results.map((x) => [x.marker, x]));
    expect(by.glucose.value).toBe(96);
    expect(by.hba1c.value).toBe(5.6);
    expect(by.ldl.value).toBe(132);
    expect(by.ldl.refHigh).toBe(99);
    expect(by.hdl.value).toBe(44);
    expect(by.trig.value).toBe(160);
    expect(by.vitD.value).toBe(22);
    expect(by.tsh.value).toBeCloseTo(2.1, 5);
    expect(by.totalChol).toBeUndefined();
    expect(r.results.some((x) => x.line.includes("Ratio"))).toBe(false);
  });

  it("converts SI units to the canonical unit", () => {
    const r = parseLabText(SI);
    expect(r.date).toBe("2026-03-03");
    const by = Object.fromEntries(r.results.map((x) => [x.marker, x]));
    expect(by.glucose.value).toBeCloseTo(95.5, 1);
    expect(by.hba1c.value).toBeCloseTo(5.63, 2);
    expect(by.vitD.value).toBeCloseTo(22.0, 1);
  });

  it("classifies against guideline bands first", () => {
    const v = classifyLab({ id: "x", date: "2026-09-12", marker: "ldl", value: 132, unit: "mg/dL" }, null);
    expect(v.level).not.toBe("ok");
    const g = classifyLab({ id: "y", date: "2026-09-12", marker: "glucose", value: 96, unit: "mg/dL" }, null);
    expect(g.level).toBe("ok");
  });

  it("draws the guideline band, not the lab's printed range", () => {
    const d = classifyLab({ id: "z", date: "2026-09-12", marker: "vitD", value: 21, unit: "ng/mL", refLow: 30, refHigh: 100 }, null);
    expect(d.label).toBe("Adequate");
    expect(d.range).toEqual([20, 100]);
  });
});
