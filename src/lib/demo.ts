import { addDays, addMonths, lastNDays, minutesToTime, parseISODate, weekdayIndex } from "./dates";
import { DEFAULT_SETTINGS, DEFAULT_TARGETS, newProfile } from "./defaults";
import { clamp, gauss, mulberry32, round } from "./stats";
import type { DatumState, DayLog, ISODate, LabResult, Measure, StudySession, Trial } from "./types";

/**
 * A fictional demo subject with 10 weeks of history, generated deterministically.
 * Patterns are built in on purpose (sleep drives mood, an experiment that worked) so every
 * screen has something real to show.
 */
export function demoState(asOf: ISODate): DatumState {
  const rand = mulberry32(20261228);
  const stamp = (d: ISODate, hour = 21) => parseISODate(d).getTime() + hour * 3600_000;
  const g = (mu: number, sigma: number) => gauss(rand, mu, sigma);
  const DAYS = 70;
  const dates = lastNDays(asOf, DAYS);
  const days: Record<ISODate, DayLog> = {};
  const sessions: StudySession[] = [];
  const measures: Measure[] = [];
  const topics = ["System design", "Statistics", "Distributed systems", "Spanish", "Linear algebra"];
  const trialStart = addDays(asOf, -24);
  const trialEnd = addDays(trialStart, 13);
  const walkTrialStart = addDays(asOf, -5);

  let weight = 84.8;
  let prevStress = 3;
  let prevSteps = 7000;
  dates.forEach((date, i) => {
    const dow = weekdayIndex(date); // 0 = Monday
    const weekend = dow >= 5;
    const progress = i / DAYS;
    const isToday = date === asOf;
    const skip = rand() < 0.05 && !isToday;
    weight += g(-0.028, 0.05);
    if (skip) return;

    // Sleep: later and more irregular at weekends; better once the phone left the bedroom.
    const phoneOut = date >= trialStart;
    const bedBase = weekend || dow === 4 ? 24 * 60 + 50 : 23 * 60 + 25;
    const bed = bedBase + g(0, phoneOut ? 26 : 38) - (phoneOut ? 10 : 0);
    const sleepH = clamp(g(phoneOut ? 6.5 : 6.3, 0.55) + (weekend ? 0.45 : 0), 4.5, 9.5);
    const wake = bed + sleepH * 60 + 12;
    const quality = clamp(
      Math.round(g(phoneOut ? 3.6 : 3.0, 0.6) + (sleepH - 6.5) * 0.4 - (prevStress - 3) * 0.3 + (prevSteps - 7000) / 6000),
      1,
      5,
    );

    const active = clamp(Math.round(g(weekend ? 38 : 16, 10) + (date >= walkTrialStart ? 12 : 0)), 0, 120);
    const steps = Math.round(clamp(g(weekend ? 7600 : 5400, 1300) + active * 22 + (date >= walkTrialStart ? 1000 : 0), 1800, 16000));
    const stress = clamp(Math.round(g(weekend ? 2.2 : 3.1, 0.7)), 1, 5);
    prevStress = stress;
    prevSteps = steps;
    const mood = clamp(Math.round(2.5 + 0.55 * (sleepH - 6.3) + active / 70 - (stress - 3) * 0.35 + g(0, 0.45)), 1, 5);
    const energy = clamp(Math.round(2.6 + 0.6 * (sleepH - 6.3) + g(0, 0.5)), 1, 5);
    const screen = round(clamp(g(weekend ? 7.5 : 9.8, 1.1), 3, 14), 1);
    const breaksManual = Math.max(0, Math.round(g(1.5, 1)));
    const strain = clamp(Math.round(g(3.2, 0.6) - breaksManual * 0.25 + (screen - 9) * 0.15), 1, 5);

    const log: DayLog = {
      date,
      sleepHours: round(sleepH * 4, 0) / 4,
      bedtime: minutesToTime(bed),
      wakeTime: minutesToTime(wake),
      sleepQuality: quality,
      mood,
      energy,
      stress,
      updatedAt: stamp(date),
    };

    if (!isToday) {
      const studied = !weekend || rand() < 0.5;
      const manualStudy = studied ? Math.round(clamp(g(weekend ? 25 : 35, 15), 0, 90)) : 0;
      Object.assign(log, {
        studyMinutes: manualStudy,
        focus: clamp(Math.round(2.4 + 0.45 * (sleepH - 6.3) - (stress - 3) * 0.3 + g(0.3, 0.5) + (date >= walkTrialStart ? 0.4 : 0)), 1, 5),
        screenHours: screen,
        eyeBreaks: breaksManual,
        eyeStrain: strain,
        steps,
        activeMinutes: active,
        strength: dow === 2 || (dow === 5 && progress > 0.5 && rand() < 0.5),
        mobility: rand() < 0.3,
        outdoorMinutes: Math.round(clamp(g(weekend ? 60 : 20, 15), 0, 180)),
        meditationMinutes: rand() < 0.35 ? 10 : 0,
        waterL: round(clamp(g(1.6, 0.35), 0.6, 3.2), 1),
        veg: clamp(Math.round(g(3.2, 1.1)), 0, 8),
        alcohol: dow === 4 || dow === 5 ? clamp(Math.round(g(1.6, 1)), 0, 4) : 0,
      });
      if (!weekend && rand() < 0.85) {
        const blocks = rand() < 0.5 ? 2 : 1;
        for (let b = 0; b < blocks; b++) {
          const minutes = rand() < 0.6 ? 45 : 25;
          sessions.push({
            id: `demo_s_${date}_${b}`,
            date,
            startedAt: new Date(`${date}T${b ? "15" : "09"}:00:00`).getTime(),
            minutes,
            topic: topics[Math.floor(rand() * topics.length)],
            focus: clamp(Math.round(g(3.6, 0.7)), 1, 5),
            eyeBreaks: Math.floor(minutes / 20),
          });
        }
      }
    }
    days[date] = log;

    if (i % 3 === 0 || isToday) {
      measures.push({ id: `demo_w_${date}`, date, kind: "weight", value: round(weight + g(0, 0.35), 1) });
    }
  });

  const m = (date: ISODate, kind: Measure["kind"], value: number, value2?: number): Measure => ({
    id: `demo_${kind}_${date}`,
    date,
    kind,
    value,
    value2,
  });
  measures.push(
    m(addDays(asOf, -62), "waist", 96.5),
    m(addDays(asOf, -33), "waist", 95.5),
    m(addDays(asOf, -4), "waist", 94.5),
    m(addDays(asOf, -40), "bp", 131, 86),
    m(addDays(asOf, -19), "bp", 128, 84),
    m(addDays(asOf, -9), "bp", 127, 83),
    m(addDays(asOf, -2), "bp", 126, 82),
    m(addDays(asOf, -20), "rhr", 70),
    m(addDays(asOf, -12), "rhr", 68),
    m(addDays(asOf, -6), "rhr", 67),
    m(addDays(asOf, -1), "rhr", 66),
  );

  const labDate = addDays(asOf, -58);
  const lab = (marker: string, value: number, unit: string, refLow?: number, refHigh?: number): LabResult => ({
    id: `demo_lab_${marker}`,
    date: labDate,
    marker,
    value,
    unit,
    refLow,
    refHigh,
    source: "Demo report",
  });
  const labs = [
    lab("ldl", 134, "mg/dL", 0, 99),
    lab("hdl", 46, "mg/dL", 40),
    lab("trig", 168, "mg/dL", 0, 149),
    lab("totalChol", 212, "mg/dL", 100, 199),
    lab("glucose", 97, "mg/dL", 70, 99),
    lab("hba1c", 5.5, "%", 4.8, 5.6),
    lab("vitD", 21, "ng/mL", 30, 100),
    lab("b12", 410, "pg/mL", 232, 1245),
    lab("ferritin", 118, "ng/mL", 30, 400),
    lab("hemoglobin", 15.1, "g/dL", 13, 17.7),
    lab("tsh", 1.9, "mIU/L", 0.45, 4.5),
    lab("alt", 24, "U/L", 0, 44),
    lab("ast", 22, "U/L", 0, 40),
    lab("alp", 72, "U/L", 44, 147),
    lab("ggt", 21, "U/L", 0, 65),
    lab("bili", 0.7, "mg/dL", 0.1, 1.2),
    lab("albumin", 4.4, "g/dL", 3.5, 5.0),
    lab("platelets", 245, "×10⁹/L", 150, 450),
    lab("creatinine", 0.94, "mg/dL", 0.76, 1.27),
    lab("egfr", 104, "mL/min/1.73m²", 59),
  ];

  const trials: Trial[] = [
    {
      id: "demo_trial_phone",
      title: "Phone out of the bedroom",
      system: "sleep",
      metric: "sleepQuality",
      start: trialStart,
      days: 14,
      hypothesis: "Charging my phone outside the bedroom improves sleep quality.",
      createdAt: stamp(trialStart, 8),
      status: asOf > trialEnd ? "done" : "active",
    },
    {
      id: "demo_trial_walk",
      title: "Morning walk before study",
      system: "learning",
      metric: "focus",
      start: walkTrialStart,
      days: 14,
      hypothesis: "A 15-minute walk before studying improves my focus.",
      createdAt: stamp(walkTrialStart, 8),
      status: "active",
    },
  ];

  const examDate = addMonths(asOf, -13);
  return {
    version: 1,
    profile: newProfile({
      name: "Demo subject",
      heightCm: 176,
      birthYear: 1991,
      bmiScale: "who",
      units: "metric",
      goals: ["focus", "sleep", "weight"],
      createdAt: stamp(dates[0], 8),
    }),
    targets: { ...DEFAULT_TARGETS },
    days,
    measures,
    labs,
    rx: [
      {
        id: "demo_rx",
        examDate,
        expiryDate: addMonths(examDate, 24),
        od: { sph: -2.25, cyl: -0.5, axis: 175 },
        os: { sph: -2.0, cyl: -0.75, axis: 10 },
        pdTotal: 63,
        provider: "Demo optometrist",
        notes: "Consider a screen-distance pair.",
      },
    ],
    sessions,
    plans: [],
    trials,
    settings: { ...DEFAULT_SETTINGS },
  };
}
