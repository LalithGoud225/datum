import { describe, expect, it } from "vitest";
import { beatsPerDay, bsaMosteller, ckdStage, dayAvg, farPointCm, fib4, meridians } from "../src/lib/anatomy";
import { classifyLab } from "../src/lib/labs";
import { parseLabText } from "../src/lib/labParse";
import type { DatumState } from "../src/lib/types";
import { PARTS, SYSTEMS_A } from "../src/anatomy/parts";
import { FIGURE_BY_ID } from "../src/anatomy/figure";
import { EVIDENCE } from "../src/lib/evidence";

describe("anatomy maths", () => {
  it("computes body surface area (Mosteller)", () => {
    // √(180 × 80 / 3600) = √4 = 2
    expect(bsaMosteller(180, 80)).toBeCloseTo(2, 6);
    expect(bsaMosteller(160, 55)).toBeCloseTo(1.563, 3);
  });

  it("computes FIB-4 with age-dependent cut-offs", () => {
    // 35 × 22 / (245 × √24) = 770 / 1200.3 ≈ 0.64
    const low = fib4(35, 22, 24, 245)!;
    expect(low.value).toBeCloseTo(0.642, 3);
    expect(low.band).toBe("low");
    // 60 × 60 / (150 × √36) = 3600 / 900 = 4
    expect(fib4(60, 60, 36, 150)!.band).toBe("high");
    // 1.6 is in between under 65, low at 65 and over
    const mid = 1.6;
    const ast = (mid * 200 * Math.sqrt(25)) / 50;
    expect(fib4(50, ast, 25, 200)!.band).toBe("indeterminate");
    expect(fib4(66, (mid * 200 * 5) / 66, 25, 200)!.band).toBe("low");
    expect(fib4(0, 20, 20, 200)).toBeNull();
  });

  it("stages kidney function like KDIGO", () => {
    expect(ckdStage(104).stage).toBe("G1");
    expect(ckdStage(90).stage).toBe("G1");
    expect(ckdStage(89).stage).toBe("G2");
    expect(ckdStage(60).stage).toBe("G2");
    expect(ckdStage(59).stage).toBe("G3a");
    expect(ckdStage(44).stage).toBe("G3b");
    expect(ckdStage(29).stage).toBe("G4");
    expect(ckdStage(14).stage).toBe("G5");
    expect(ckdStage(70).level).toBe("ok");
  });

  it("finds far points and meridians from a prescription", () => {
    expect(farPointCm(-2)).toBe(50);
    expect(farPointCm(-0.5)).toBe(200);
    expect(farPointCm(0)).toBeNull();
    expect(farPointCm(1.5)).toBeNull();
    expect(meridians(-1, -2)).toEqual([-1, -3]);
    expect(meridians(-3, 2)).toEqual([-1, -3]);
  });

  it("counts heartbeats and averages day logs", () => {
    expect(beatsPerDay(60)).toBe(86400);
    const state = {
      days: {
        "2026-12-20": { date: "2026-12-20", waterL: 2 },
        "2026-12-19": { date: "2026-12-19", waterL: 1 },
        "2026-12-10": { date: "2026-12-10", waterL: 9 },
      },
    } as unknown as DatumState;
    expect(dayAvg(state, "waterL", "2026-12-20")).toEqual({ avg: 1.5, days: 2 });
    expect(dayAvg(state, "veg", "2026-12-20")).toBeNull();
  });
});

describe("liver and kidney labs", () => {
  it("uses sex-specific healthy ALT limits", () => {
    const r = (value: number) => ({ id: "a", date: "2026-12-01", marker: "alt", value, unit: "U/L" });
    expect(classifyLab(r(30), { sex: "female" } as never).level).toBe("drift");
    expect(classifyLab(r(30), { sex: "male" } as never).level).toBe("ok");
    expect(classifyLab(r(30), null).level).toBe("ok");
    expect(classifyLab(r(300), null).level).toBe("off");
  });

  it("labels eGFR with KDIGO stages and counts G2 as fine", () => {
    const r = (value: number) => ({ id: "e", date: "2026-12-01", marker: "egfr", value, unit: "mL/min/1.73m²" });
    expect(classifyLab(r(75), null).label).toMatch(/^G2/);
    expect(classifyLab(r(75), null).level).toBe("ok");
    expect(classifyLab(r(50), null).level).toBe("off");
  });

  it("reads a liver and kidney panel and skips direct bilirubin", () => {
    const text = `
Collected: 2026-11-30
ALT (SGPT)                 24      U/L        0-44
AST (SGOT)                 22      U/L        0-40
Alkaline Phosphatase       72      IU/L       44-147
GGT                        21      U/L        0-65
Bilirubin, Direct          0.1     mg/dL      0.0-0.3
Bilirubin, Total           12      umol/L     3-21
Albumin                    44      g/L        35-50
Platelet Count             245     x10^3/uL   150-450
Creatinine                 83      umol/L     64-104
eGFR (CKD-EPI creatinine)  104     mL/min/1.73m2   >59
`;
    const r = parseLabText(text);
    const by = Object.fromEntries(r.results.map((x) => [x.marker, x]));
    expect(by.alt.value).toBe(24);
    expect(by.ast.value).toBe(22);
    expect(by.alp.value).toBe(72);
    expect(by.ggt.value).toBe(21);
    expect(by.bili.value).toBeCloseTo(0.70, 2);
    expect(by.albumin.value).toBeCloseTo(4.4, 5);
    expect(by.platelets.value).toBe(245);
    expect(by.creatinine.value).toBeCloseTo(0.939, 3);
    expect(by.egfr.value).toBe(104);
  });
});

describe("atlas content", () => {
  it("describes every drawn part and every listed part exists", () => {
    const drawn = new Set(FIGURE_BY_ID.keys());
    for (const id of drawn) {
      const p = FIGURE_BY_ID.get(id)!;
      if (p.as) continue;
      expect(PARTS[id], `text for ${id}`).toBeTruthy();
    }
    for (const s of SYSTEMS_A) for (const id of s.parts) expect(drawn.has(id), `${s.key} lists ${id}`).toBe(true);
  });

  it("cites only sources that exist", () => {
    const ids = new Set(Object.keys(EVIDENCE));
    for (const [id, p] of Object.entries(PARTS)) {
      for (const f of p.facts ?? []) if (f[2]) expect(ids.has(f[2]), `${id}: ${f[2]}`).toBe(true);
      for (const c of p.careSrc ?? []) expect(ids.has(c), `${id}: ${c}`).toBe(true);
    }
    for (const s of SYSTEMS_A) for (const f of s.facts) if (f[2]) expect(ids.has(f[2]), `${s.key}: ${f[2]}`).toBe(true);
  });
});
