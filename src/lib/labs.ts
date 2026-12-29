import type { DatumState, ISODate, LabResult, Profile, SystemId } from "./types";

export interface Band {
  /** The band holds values below this (canonical units). The last band uses Infinity. */
  below: number;
  label: string;
  level: "ok" | "drift" | "off";
}

export interface AltUnit {
  unit: string;
  toCanonical: (v: number) => number;
  fromCanonical: (v: number) => number;
}

export interface MarkerDef {
  key: string;
  name: string;
  short: string;
  system: SystemId;
  unit: string;
  alt: AltUnit[];
  aliases: string[];
  /** Lines that mention an alias but report something else, like direct bilirubin. */
  exclude?: RegExp;
  /** Plausible values in canonical units, used to guess units when a report leaves them out. */
  plausible: [number, number];
  dp: number;
  bands: (p: Profile | null) => Band[];
  about: string;
  evidence: string[];
}

const factor = (unit: string, f: number): AltUnit => ({
  unit,
  toCanonical: (v) => v * f,
  fromCanonical: (v) => v / f,
});

const female = (p: Profile | null) => p?.sex === "female";
const male = (p: Profile | null) => p?.sex === "male";

const LIPID_MMOL = factor("mmol/L", 38.67);

export const MARKERS: MarkerDef[] = [
  {
    key: "glucose",
    name: "Fasting glucose",
    short: "Glucose",
    system: "metabolism",
    unit: "mg/dL",
    alt: [factor("mmol/L", 18.016)],
    aliases: ["fasting plasma glucose", "glucose, fasting", "fasting glucose", "glucose fasting", "fasting blood sugar", "glucose", "fpg", "fbs"],
    plausible: [30, 600],
    dp: 0,
    bands: () => [
      { below: 70, label: "Low", level: "drift" },
      { below: 100, label: "Normal", level: "ok" },
      { below: 126, label: "Prediabetes range", level: "drift" },
      { below: Infinity, label: "Diabetes range", level: "off" },
    ],
    about: "Blood sugar after an 8-hour fast. 100–125 mg/dL is the prediabetes range.",
    evidence: ["ada"],
  },
  {
    key: "hba1c",
    name: "HbA1c",
    short: "HbA1c",
    system: "metabolism",
    unit: "%",
    alt: [
      {
        unit: "mmol/mol",
        toCanonical: (v) => v / 10.929 + 2.15,
        fromCanonical: (v) => (v - 2.15) * 10.929,
      },
    ],
    aliases: ["hemoglobin a1c", "haemoglobin a1c", "glycated hemoglobin", "glycated haemoglobin", "glycohemoglobin", "hba1c", "hb a1c", "a1c"],
    plausible: [3, 20],
    dp: 1,
    bands: () => [
      { below: 5.7, label: "Normal", level: "ok" },
      { below: 6.5, label: "Prediabetes range", level: "drift" },
      { below: Infinity, label: "Diabetes range", level: "off" },
    ],
    about: "Your average blood sugar over the last 2–3 months. 5.7–6.4% is the prediabetes range.",
    evidence: ["ada"],
  },
  {
    key: "ldl",
    name: "LDL cholesterol",
    short: "LDL",
    system: "heart",
    unit: "mg/dL",
    alt: [LIPID_MMOL],
    aliases: ["ldl cholesterol calc", "ldl chol calc", "ldl cholesterol", "ldl-cholesterol", "ldl-c", "ldl calc", "ldl"],
    plausible: [10, 400],
    dp: 0,
    bands: () => [
      { below: 100, label: "Optimal", level: "ok" },
      { below: 130, label: "Near optimal", level: "ok" },
      { below: 160, label: "Borderline high", level: "drift" },
      { below: 190, label: "High", level: "off" },
      { below: Infinity, label: "Very high", level: "off" },
    ],
    about: "The cholesterol that builds up in artery walls. Lower is better.",
    evidence: ["ncep2002"],
  },
  {
    key: "hdl",
    name: "HDL cholesterol",
    short: "HDL",
    system: "heart",
    unit: "mg/dL",
    alt: [LIPID_MMOL],
    aliases: ["hdl cholesterol", "hdl-cholesterol", "hdl-c", "hdl"],
    plausible: [5, 150],
    dp: 0,
    bands: (p) => [
      { below: female(p) ? 50 : 40, label: "Low", level: "drift" },
      { below: 60, label: "Normal", level: "ok" },
      { below: Infinity, label: "Protective", level: "ok" },
    ],
    about: "The cholesterol that carries fat away from arteries. Higher is better.",
    evidence: ["ncep2002"],
  },
  {
    key: "totalChol",
    name: "Total cholesterol",
    short: "Total chol.",
    system: "heart",
    unit: "mg/dL",
    alt: [LIPID_MMOL],
    aliases: ["cholesterol, total", "total cholesterol", "cholesterol total", "cholesterol"],
    plausible: [60, 500],
    dp: 0,
    bands: () => [
      { below: 200, label: "Desirable", level: "ok" },
      { below: 240, label: "Borderline high", level: "drift" },
      { below: Infinity, label: "High", level: "off" },
    ],
    about: "All cholesterol in the blood. Read it together with LDL and HDL.",
    evidence: ["ncep2002"],
  },
  {
    key: "trig",
    name: "Triglycerides",
    short: "Triglycerides",
    system: "heart",
    unit: "mg/dL",
    alt: [factor("mmol/L", 88.57)],
    aliases: ["triglycerides", "triglyceride", "trigs", "trig"],
    plausible: [20, 2000],
    dp: 0,
    bands: () => [
      { below: 150, label: "Normal", level: "ok" },
      { below: 200, label: "Borderline high", level: "drift" },
      { below: 500, label: "High", level: "off" },
      { below: Infinity, label: "Very high", level: "off" },
    ],
    about: "Blood fats that rise with sugar, refined carbs and alcohol.",
    evidence: ["ncep2002"],
  },
  {
    key: "vitD",
    name: "Vitamin D (25-OH)",
    short: "Vitamin D",
    system: "metabolism",
    unit: "ng/mL",
    alt: [factor("nmol/L", 1 / 2.496)],
    aliases: ["vitamin d, 25-hydroxy", "25-hydroxyvitamin d", "25-oh vitamin d", "vitamin d 25-oh", "vitamin d 25 oh", "25(oh)d", "25-oh-d", "vitamin d3", "vitamin d", "vit d"],
    plausible: [2, 200],
    dp: 0,
    bands: () => [
      { below: 12, label: "Deficient", level: "off" },
      { below: 20, label: "Low", level: "drift" },
      { below: 100, label: "Adequate", level: "ok" },
      { below: Infinity, label: "High", level: "drift" },
    ],
    about: "Bone and muscle health. 20 ng/mL covers most people; many labs flag below 30.",
    evidence: ["iom2011", "endo2024"],
  },
  {
    key: "b12",
    name: "Vitamin B12",
    short: "B12",
    system: "metabolism",
    unit: "pg/mL",
    alt: [factor("pmol/L", 1 / 0.7378)],
    aliases: ["vitamin b12", "vitamin b-12", "cobalamin", "b12"],
    plausible: [50, 3000],
    dp: 0,
    bands: () => [
      { below: 200, label: "Low", level: "drift" },
      { below: 915, label: "Normal", level: "ok" },
      { below: Infinity, label: "High", level: "drift" },
    ],
    about: "Needed for nerves and red blood cells. Low levels cause tiredness and poor focus.",
    evidence: [],
  },
  {
    key: "ferritin",
    name: "Ferritin",
    short: "Ferritin",
    system: "metabolism",
    unit: "ng/mL",
    alt: [factor("µg/L", 1), factor("ug/L", 1)],
    aliases: ["ferritin"],
    plausible: [1, 3000],
    dp: 0,
    bands: (p) => [
      { below: female(p) ? 15 : male(p) ? 30 : 20, label: "Low", level: "drift" },
      { below: female(p) ? 151 : male(p) ? 401 : 301, label: "Normal", level: "ok" },
      { below: Infinity, label: "High", level: "drift" },
    ],
    about: "Your iron stores. Low ferritin is a common, fixable cause of fatigue.",
    evidence: [],
  },
  {
    key: "hemoglobin",
    name: "Hemoglobin",
    short: "Hemoglobin",
    system: "heart",
    unit: "g/dL",
    alt: [factor("g/L", 0.1), factor("mmol/L", 1.611)],
    aliases: ["haemoglobin", "hemoglobin", "hgb", "hb"],
    plausible: [4, 25],
    dp: 1,
    bands: (p) => [
      { below: female(p) ? 12 : male(p) ? 13.5 : 12, label: "Low", level: "drift" },
      { below: female(p) ? 15.6 : 17.6, label: "Normal", level: "ok" },
      { below: Infinity, label: "High", level: "drift" },
    ],
    about: "The oxygen-carrying protein in red blood cells.",
    evidence: [],
  },
  {
    key: "tsh",
    name: "TSH",
    short: "TSH",
    system: "metabolism",
    unit: "mIU/L",
    alt: [factor("µIU/mL", 1), factor("uIU/mL", 1), factor("mU/L", 1)],
    aliases: ["thyroid stimulating hormone", "thyroid-stimulating hormone", "thyrotropin", "tsh"],
    plausible: [0.01, 100],
    dp: 2,
    bands: () => [
      { below: 0.4, label: "Low", level: "drift" },
      { below: 4.01, label: "Normal", level: "ok" },
      { below: Infinity, label: "High", level: "drift" },
    ],
    about: "Thyroid signal. Out of range can mean the thyroid is running fast or slow.",
    evidence: [],
  },
  {
    key: "crp",
    name: "hs-CRP",
    short: "hs-CRP",
    system: "heart",
    unit: "mg/L",
    alt: [factor("mg/dL", 10)],
    aliases: ["high sensitivity crp", "c-reactive protein", "c reactive protein", "hs-crp", "hscrp", "crp"],
    plausible: [0.05, 300],
    dp: 1,
    bands: () => [
      { below: 1, label: "Low risk", level: "ok" },
      { below: 3.01, label: "Average risk", level: "ok" },
      { below: Infinity, label: "High", level: "drift" },
    ],
    about: "A marker of inflammation. Above 3 mg/L is linked to higher heart risk; a cold can raise it.",
    evidence: [],
  },
  {
    key: "alt",
    name: "ALT",
    short: "ALT",
    system: "metabolism",
    unit: "U/L",
    alt: [factor("IU/L", 1)],
    aliases: ["alanine aminotransferase", "alanine transaminase", "alt (sgpt)", "sgpt", "alt"],
    plausible: [2, 5000],
    dp: 0,
    // ACG 2017 healthy upper limits: 19–25 in women, 29–33 in men. Without a recorded sex, the higher one.
    bands: (p) => {
      const uln = female(p) ? 25 : 33;
      return [
        { below: uln + 1, label: "Normal", level: "ok" },
        { below: 2 * uln + 1, label: "Borderline high", level: "drift" },
        { below: 5 * uln + 1, label: "Mildly high", level: "drift" },
        { below: 15 * uln + 1, label: "Moderately high", level: "off" },
        { below: Infinity, label: "Very high", level: "off" },
      ];
    },
    about: "A liver enzyme that leaks into the blood when liver cells are stressed. Fatty liver, alcohol, some medicines and hard exercise raise it.",
    evidence: ["kwo2017"],
  },
  {
    key: "ast",
    name: "AST",
    short: "AST",
    system: "metabolism",
    unit: "U/L",
    alt: [factor("IU/L", 1)],
    aliases: ["aspartate aminotransferase", "aspartate transaminase", "ast (sgot)", "sgot", "ast"],
    plausible: [2, 5000],
    dp: 0,
    bands: () => [
      { below: 41, label: "Normal", level: "ok" },
      { below: 81, label: "Borderline high", level: "drift" },
      { below: 201, label: "Mildly high", level: "drift" },
      { below: Infinity, label: "High", level: "off" },
    ],
    about: "An enzyme in liver and muscle. With ALT, age and platelets it gives the FIB-4 score for liver scarring.",
    evidence: ["sterling2006"],
  },
  {
    key: "alp",
    name: "Alkaline phosphatase",
    short: "ALP",
    system: "metabolism",
    unit: "U/L",
    alt: [factor("IU/L", 1)],
    aliases: ["alkaline phosphatase", "alk. phosphatase", "alk phos", "alkp", "alp"],
    plausible: [5, 3000],
    dp: 0,
    bands: () => [
      { below: 44, label: "Low", level: "drift" },
      { below: 148, label: "Normal", level: "ok" },
      { below: 300, label: "High", level: "drift" },
      { below: Infinity, label: "Very high", level: "off" },
    ],
    about: "An enzyme from the bile ducts and from bone. Typical adult range 44–147; higher in growing teens and in pregnancy.",
    evidence: ["kwo2017"],
  },
  {
    key: "ggt",
    name: "Gamma-GT",
    short: "GGT",
    system: "metabolism",
    unit: "U/L",
    alt: [factor("IU/L", 1)],
    aliases: ["gamma-glutamyl transferase", "gamma glutamyl transferase", "gamma-glutamyltransferase", "gamma glutamyltransferase", "gamma gt", "ggtp", "ggt"],
    plausible: [2, 3000],
    dp: 0,
    bands: () => [
      { below: 41, label: "Normal", level: "ok" },
      { below: 121, label: "High", level: "drift" },
      { below: Infinity, label: "Very high", level: "off" },
    ],
    about: "A bile-duct enzyme that rises with alcohol, fatty liver and some medicines. Typical adult range up to about 40.",
    evidence: ["kwo2017"],
  },
  {
    key: "bili",
    name: "Total bilirubin",
    short: "Bilirubin",
    system: "metabolism",
    unit: "mg/dL",
    alt: [factor("µmol/L", 1 / 17.1), factor("umol/L", 1 / 17.1)],
    aliases: ["total bilirubin", "bilirubin, total", "bilirubin total", "bilirubin (total)", "t. bilirubin", "bilirubin", "tbil"],
    exclude: /\b(direct|indirect|conjugated|unconjugated|urine)\b/i,
    plausible: [0.05, 40],
    dp: 1,
    bands: () => [
      { below: 1.3, label: "Normal", level: "ok" },
      { below: 3, label: "High", level: "drift" },
      { below: Infinity, label: "Very high", level: "off" },
    ],
    about: "The yellow pigment from worn-out red cells, cleared by the liver into bile. Typical range 0.1–1.2 mg/dL; a mild rise on its own is often harmless (Gilbert's).",
    evidence: ["kwo2017"],
  },
  {
    key: "albumin",
    name: "Albumin",
    short: "Albumin",
    system: "metabolism",
    unit: "g/dL",
    alt: [factor("g/L", 0.1)],
    aliases: ["serum albumin", "albumin, serum", "albumin"],
    exclude: /\b(urine|urinary|micro)/i,
    plausible: [1, 7],
    dp: 1,
    bands: () => [
      { below: 3.4, label: "Low", level: "drift" },
      { below: 5.5, label: "Normal", level: "ok" },
      { below: Infinity, label: "High", level: "drift" },
    ],
    about: "The main blood protein, made by the liver. Typical range 3.4–5.4 g/dL; low values can mean liver or kidney disease or poor nutrition.",
    evidence: ["kwo2017"],
  },
  {
    key: "egfr",
    name: "eGFR",
    short: "eGFR",
    system: "metabolism",
    unit: "mL/min/1.73m²",
    alt: [factor("mL/min/1.73m2", 1), factor("ml/min", 1)],
    aliases: ["estimated glomerular filtration rate", "gfr, estimated", "egfr"],
    plausible: [3, 200],
    dp: 0,
    // KDIGO 2024 G stages. G2 alone, without other signs of kidney damage, is not kidney disease.
    bands: () => [
      { below: 15, label: "G5 · kidney failure range", level: "off" },
      { below: 30, label: "G4 · severely decreased", level: "off" },
      { below: 45, label: "G3b · moderately to severely decreased", level: "off" },
      { below: 60, label: "G3a · mildly to moderately decreased", level: "off" },
      { below: 90, label: "G2 · mildly decreased", level: "ok" },
      { below: Infinity, label: "G1 · normal or high", level: "ok" },
    ],
    about: "How much blood the kidneys filter, estimated from creatinine, age and sex. 60 or more without other signs of damage is not kidney disease.",
    evidence: ["kdigo2024"],
  },
  {
    key: "creatinine",
    name: "Creatinine",
    short: "Creatinine",
    system: "metabolism",
    unit: "mg/dL",
    alt: [factor("µmol/L", 1 / 88.4), factor("umol/L", 1 / 88.4)],
    aliases: ["serum creatinine", "creatinine, serum", "creatinine", "creat"],
    exclude: /\b(clearance|urine|urinary|ratio)\b/i,
    plausible: [0.1, 20],
    dp: 2,
    bands: (p) => [
      { below: female(p) ? 0.59 : 0.74, label: "Low", level: "drift" },
      { below: female(p) ? 1.05 : male(p) ? 1.36 : 1.2, label: "Normal", level: "ok" },
      { below: 2, label: "High", level: "drift" },
      { below: Infinity, label: "Very high", level: "off" },
    ],
    about: "A waste product of muscle that the kidneys clear; the lab turns it into eGFR. More muscle means a little more creatinine.",
    evidence: ["kdigo2024"],
  },
  {
    key: "platelets",
    name: "Platelets",
    short: "Platelets",
    system: "heart",
    unit: "×10⁹/L",
    alt: [factor("10^9/L", 1), factor("x10^9/L", 1), factor("10^3/uL", 1), factor("x10^3/uL", 1), factor("10^3/µL", 1), factor("K/uL", 1), factor("/uL", 0.001), factor("/µL", 0.001), factor("/cumm", 0.001)],
    aliases: ["platelet count", "platelets", "platelet", "plt"],
    exclude: /\b(volume|mpv|distribution|pdw|pct|plateletcrit|large)\b/i,
    plausible: [5, 2000],
    dp: 0,
    bands: () => [
      { below: 150, label: "Low", level: "drift" },
      { below: 451, label: "Normal", level: "ok" },
      { below: Infinity, label: "High", level: "drift" },
    ],
    about: "Cell fragments that start blood clots. Typical range 150–450 ×10⁹/L. Used with AST, ALT and age in the FIB-4 liver score.",
    evidence: ["sterling2006"],
  },
];

export const MARKER_BY_KEY = new Map(MARKERS.map((m) => [m.key, m]));

export function marker(key: string): MarkerDef | undefined {
  return MARKER_BY_KEY.get(key);
}

export function convertToCanonical(def: MarkerDef, value: number, unit: string): number | null {
  const u = normUnit(unit);
  if (!u || u === normUnit(def.unit)) return value;
  const alt = def.alt.find((a) => normUnit(a.unit) === u);
  return alt ? alt.toCanonical(value) : null;
}

export function normUnit(u: string | undefined): string {
  return (u ?? "")
    .toLowerCase()
    .replace(/μ/g, "µ")
    .replace(/\s+/g, "")
    .replace(/²/g, "2")
    .replace(/[()[\]]/g, "");
}

export interface LabVerdict {
  label: string;
  level: "ok" | "drift" | "off";
  /** Range shown on the tolerance bar, in canonical units. */
  range: [number | null, number | null];
}

/** Guideline bands first; otherwise the range printed on the report. */
export function classifyLab(r: LabResult, p: Profile | null): LabVerdict {
  const def = marker(r.marker);
  // Known markers are drawn against the same guideline band that labels them; others against the lab's own range.
  const range: [number | null, number | null] = def ? okSpan(def, p) : [r.refLow ?? null, r.refHigh ?? null];
  if (def) {
    const band = def.bands(p).find((b) => r.value < b.below)!;
    return { label: band.label, level: band.level, range };
  }
  if (r.refLow !== undefined && r.value < r.refLow) return { label: "Below range", level: "drift", range };
  if (r.refHigh !== undefined && r.value > r.refHigh) return { label: "Above range", level: "drift", range };
  return { label: "In range", level: "ok", range };
}

function okSpan(def: MarkerDef, p: Profile | null): [number | null, number | null] {
  const bands = def.bands(p);
  let lo: number | null = null;
  let hi: number | null = null;
  let prev = -Infinity;
  for (const b of bands) {
    if (b.level === "ok") {
      if (lo === null) lo = prev === -Infinity ? null : prev;
      hi = b.below === Infinity ? null : b.below;
    }
    prev = b.below;
  }
  return [lo, hi];
}

export function fmtLabValue(r: { marker: string; value: number }): string {
  const def = marker(r.marker);
  return r.value.toFixed(def?.dp ?? 1);
}

/** Latest result for each marker on or before a date. */
export function latestLabs(state: DatumState, asOf?: ISODate): Map<string, LabResult> {
  const out = new Map<string, LabResult>();
  for (const r of state.labs) {
    if (asOf && r.date > asOf) continue;
    const prev = out.get(r.marker);
    if (!prev || r.date > prev.date) out.set(r.marker, r);
  }
  return out;
}

export function labHistory(state: DatumState, key: string): LabResult[] {
  return state.labs.filter((r) => r.marker === key).sort((a, b) => (a.date < b.date ? -1 : 1));
}
