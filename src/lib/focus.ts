import { milestoneKg, weightSeries } from "./body";
import { addDays, bedtimeOffset, minutesToTime, range, timeToMinutes, weekStart } from "./dates";
import { hasAntiFatigueNote, latestRx, noteAdd, rxStatus } from "./eyes";
import { checkAllLinks, linksFrom, type LinkCheck } from "./links";
import { computeReports, dayView, type DayView, type Driver, type Reports, type SystemReport } from "./scoring";
import { isNum, median, nums, round } from "./stats";
import { SYSTEMS } from "./systems";
import type { DatumState, GoalId, ISODate, PlanItem, SystemId, WeekPlan } from "./types";
import { fmtHours, fmtSteps } from "./units";

/* ───────────────────────── adherence checks ───────────────────────── */

type Check = (v: DayView, s: DatumState) => boolean | null;

const CHECKS: Record<string, Check> = {
  checkin: (v) => (v.logged ? true : null),
  sleepLogged: (v) => (isNum(v.sleepTotal) ? true : null),
  moodLogged: (v) => (isNum(v.mood) || isNum(v.stress) ? true : null),
  sleep7: (v) => (isNum(v.sleepTotal) ? v.sleepTotal >= 7 : null),
  quality4: (v) => (isNum(v.sleepQuality) ? v.sleepQuality >= 4 : null),
  study: (v, s) => (isNum(v.studyTotal) ? v.studyTotal >= s.targets.studyMinutes : null),
  study25: (v) => (isNum(v.studyTotal) ? v.studyTotal >= 25 : null),
  timer: (v) => (v.sessionMinutes > 0 ? true : v.logged ? false : null),
  breaks: (v, s) => (isNum(v.eyeBreaksTotal) ? v.eyeBreaksTotal >= s.targets.eyeBreaks : v.logged ? false : null),
  screenCap: (v, s) => (isNum(v.screenHours) ? v.screenHours <= s.targets.screenHoursMax : null),
  steps: (v, s) => (isNum(v.steps) ? v.steps >= s.targets.steps : null),
  active30: (v) => (isNum(v.activeMinutes) ? v.activeMinutes >= 30 : null),
  active22: (v) => (isNum(v.activeMinutes) ? v.activeMinutes >= 22 : null),
  strength: (v) => (v.strength ? true : v.logged ? false : null),
  water: (v, s) => (isNum(v.waterL) ? v.waterL >= s.targets.waterL : null),
  veg: (v, s) => (isNum(v.veg) ? v.veg >= s.targets.veg : null),
  alcoholFree: (v) => (isNum(v.alcohol) ? v.alcohol === 0 : null),
  decompress: (v) =>
    (v.meditationMinutes ?? 0) >= 10 || (v.outdoorMinutes ?? 0) >= 20 ? true : v.logged ? false : null,
};

/** Did this plan item happen on this date? true, false, or null for "no data". */
export function itemDone(item: PlanItem, state: DatumState, date: ISODate): boolean | null {
  if (item.ticks.includes(date)) return true;
  if (!item.checkKey) return null;
  const v = dayView(state, date);
  const at = item.checkKey.indexOf("@");
  if (at > 0 && item.checkKey.startsWith("bedtime")) {
    const want = bedtimeOffset(item.checkKey.slice(at + 1));
    const got = bedtimeOffset(v.bedtime);
    if (want === null || got === null) return null;
    return Math.abs(got - want) <= 30;
  }
  const fn = CHECKS[item.checkKey];
  return fn ? fn(v, state) : null;
}

export function adherence(item: PlanItem, state: DatumState, weekStartDate: ISODate, upTo: ISODate) {
  const days = range(weekStartDate, addDays(weekStartDate, 6));
  const marks = days.map((d) => (d > upTo ? ("future" as const) : itemDone(item, state, d)));
  const done = marks.filter((m) => m === true).length;
  const elapsed = days.filter((d) => d <= upTo).length;
  return { days, marks, done, elapsed };
}

/* ───────────────────────── the action library ───────────────────────── */

interface Ctx {
  state: DatumState;
  reports: Reports;
  asOf: ISODate;
  report: SystemReport;
  driver: Driver;
}

interface ActionDef {
  id: string;
  system: SystemId | null;
  drivers: string[];
  kind: "habit" | "task";
  /** Trigger on these driver states. "unknown" means no reading yet. */
  on: Array<"drift" | "off" | "unknown" | "ok">;
  when?: (c: Ctx) => boolean;
  title: (c: Ctx) => string;
  why: (c: Ctx) => string;
  how: (c: Ctx) => string[];
  measure: (c: Ctx) => string;
  evidence: string[];
  checkKey?: (c: Ctx) => string;
  /** Day fields this action changes; links that read them can back it with your own data. */
  moves?: Array<keyof DayView>;
}

function sleepTimes(state: DatumState, asOf: ISODate): { bed: string; wake: string } {
  const wakes = nums(range(addDays(asOf, -27), asOf).map((d) => timeToMinutes(state.days[d]?.wakeTime) ?? undefined));
  const wake = median(wakes) ?? 7 * 60;
  const hours = Math.min(9, Math.max(7, state.targets.sleepHours));
  const bed = wake - hours * 60 - 15; // 15 minutes to fall asleep
  const roundTo15 = (m: number) => Math.round(m / 15) * 15;
  return { bed: minutesToTime(roundTo15(bed)), wake: minutesToTime(roundTo15(wake)) };
}

const ACTIONS: ActionDef[] = [
  /* calibration */
  {
    id: "calibrate-checkin",
    system: null,
    drivers: [],
    kind: "habit",
    on: [],
    title: () => "Do a 60-second check-in every morning",
    why: () => "Datum needs 3 to 7 days of check-ins to calibrate your drawing. Until then, most systems stay dashed.",
    how: () => [
      "Open Log after you wake: last night's sleep, mood, energy, stress.",
      "Add study, steps and water in the evening, or let the timer count study for you.",
      "Skip anything you don't know. Partial check-ins still count.",
    ],
    measure: () => "A check-in on 6 of 7 days",
    evidence: [],
    checkKey: () => "checkin",
  },
  /* sleep */
  {
    id: "sleep-window",
    moves: ["sleepTotal"],
    system: "sleep",
    drivers: ["sleep.duration"],
    kind: "habit",
    on: ["drift", "off"],
    title: (c) => `Protect a ${fmtHours(Math.min(9, Math.max(7, c.state.targets.sleepHours)))} sleep window`,
    why: (c) => `${c.driver.detail} Sleep feeds Mood, Learning and Metabolism.`,
    how: (c) => {
      const t = sleepTimes(c.state, c.asOf);
      return [
        `Lights out by ${t.bed}, up at ${t.wake}.`,
        "Screens off 30 minutes before bed; charge your phone outside the bedroom.",
        "No caffeine after 2 pm.",
      ];
    },
    measure: () => "7 h or more on 5 of 7 nights",
    evidence: ["aasm2015", "tasali2022"],
    checkKey: () => "sleep7",
  },
  {
    id: "sleep-anchor",
    moves: ["sleepTotal"],
    system: "sleep",
    drivers: ["sleep.regularity"],
    kind: "habit",
    on: ["drift", "off"],
    title: () => "Anchor your wake-up time",
    why: (c) => `${c.driver.detail} In UK Biobank, the most regular sleepers had 20–48% lower mortality risk.`,
    how: (c) => {
      const t = sleepTimes(c.state, c.asOf);
      return [
        `Same wake time every day, weekends included: ${t.wake}.`,
        `In bed by ${t.bed}, within 30 minutes either side.`,
        "Get daylight within an hour of waking.",
      ];
    },
    measure: (c) => `Bedtime within ±30 min of ${sleepTimes(c.state, c.asOf).bed}`,
    evidence: ["windred2024"],
    checkKey: (c) => `bedtime@${sleepTimes(c.state, c.asOf).bed}`,
  },
  {
    id: "sleep-winddown",
    system: "sleep",
    drivers: ["sleep.quality"],
    kind: "habit",
    on: ["drift", "off"],
    title: () => "Build a 30-minute wind-down",
    why: (c) => `${c.driver.detail} Worry and work at bedtime are among the main causes of light sleep.`,
    how: () => [
      "Stop work and dim the lights 30 minutes before bed.",
      "Keep the bedroom cool, dark and quiet.",
      "If you're awake after 20 minutes, get up and read until sleepy.",
    ],
    measure: () => "Sleep quality 4 or more on 4 nights",
    evidence: ["akerstedt2006"],
    checkKey: () => "quality4",
  },
  {
    id: "sleep-log",
    system: "sleep",
    drivers: ["sleep.duration"],
    kind: "habit",
    on: ["unknown"],
    title: () => "Log last night's sleep every morning",
    why: () => "Sleep has no readings yet. Hours and bedtime are the two numbers Datum needs most.",
    how: () => ["Enter bedtime and wake time; Datum works out the hours.", "Rate how rested you feel, 1 to 5.", "Takes 15 seconds."],
    measure: () => "Sleep logged on 6 of 7 mornings",
    evidence: ["aasm2015"],
    checkKey: () => "sleepLogged",
  },
  /* mood */
  {
    id: "mood-move",
    moves: ["activeMinutes"],
    system: "mood",
    drivers: ["mood.mood", "mood.energy"],
    kind: "habit",
    on: ["drift", "off"],
    title: () => "Move for 30 minutes to lift your mood",
    why: (c) => `${c.driver.detail} In a 2024 BMJ review, walking, jogging, yoga and strength training all eased low mood.`,
    how: () => [
      "A brisk 30-minute walk counts; outdoors is better.",
      "Two or three days a week, make it strength or yoga.",
      "Work hard enough to breathe faster: intensity mattered in the trials.",
    ],
    measure: () => "30 active minutes on 5 days",
    evidence: ["noetel2024"],
    checkKey: () => "active30",
  },
  {
    id: "mood-decompress",
    moves: ["stress"],
    system: "mood",
    drivers: ["mood.stress"],
    kind: "habit",
    on: ["drift", "off"],
    title: () => "Take a daily 10-minute decompression",
    why: (c) => `${c.driver.detail} Stress spills into sleep and blunts focus.`,
    how: () => [
      "10 minutes of slow breathing or a guided meditation.",
      "Or 20 minutes outside without your phone.",
      "Write tomorrow's top three tasks before bed so they don't follow you to sleep.",
    ],
    measure: () => "10 min meditation or 20 min outdoors, daily",
    evidence: ["goyal2014", "akerstedt2006"],
    checkKey: () => "decompress",
  },
  {
    id: "mood-log",
    system: "mood",
    drivers: ["mood.mood"],
    kind: "habit",
    on: ["unknown"],
    title: () => "Rate mood, energy and stress each morning",
    why: () => "Mood has no readings yet. Three taps a day is enough to see what moves it.",
    how: () => ["Rate each 1 to 5 in the check-in.", "Be honest; nobody else sees this.", "Patterns show up after two weeks."],
    measure: () => "Mood rated on 6 of 7 days",
    evidence: [],
    checkKey: () => "moodLogged",
  },
  /* learning */
  {
    id: "learn-blocks",
    system: "learning",
    drivers: ["learning.minutes"],
    kind: "habit",
    on: ["drift", "off"],
    title: (c) => `Book two ${Math.max(25, Math.round(c.state.targets.studyMinutes / 2 / 5) * 5)}-minute deep-work blocks a day`,
    why: (c) => `${c.driver.detail} Planned breaks left students less tired than self-timed ones.`,
    how: () => [
      "Same time each day, phone in another room.",
      "Run them in the Datum timer: it schedules breaks and 20-20-20 eye rests.",
      "End each block by writing the next step down.",
    ],
    measure: (c) => `${c.state.targets.studyMinutes} min of study a day`,
    evidence: ["biwer2023"],
    checkKey: () => "study",
  },
  {
    id: "learn-daily",
    system: "learning",
    drivers: ["learning.consistency"],
    kind: "habit",
    on: ["drift", "off"],
    title: () => "Study a little every day, 25 minutes minimum",
    why: (c) => `${c.driver.detail} Spaced practice beats cramming.`,
    how: () => [
      "One 25-minute block on your busiest days.",
      "Review yesterday's material first, then add something new.",
      "The drawing counts days with 20 minutes or more.",
    ],
    measure: () => "25 min or more on 6 of 7 days",
    evidence: ["dunlosky2013"],
    checkKey: () => "study25",
  },
  {
    id: "learn-recall",
    system: "learning",
    drivers: ["learning.focus"],
    kind: "habit",
    on: ["drift", "off"],
    title: () => "End every session with a 5-question self-test",
    why: (c) => `${c.driver.detail} Testing yourself is one of the two most effective study techniques.`,
    how: (c) => [
      "Close your notes, write five questions, answer from memory.",
      "Check, and mark what you missed for tomorrow.",
      c.state.settings.cortexUrl
        ? "Capture the weak spots in Cortex so they come back for review."
        : "Space the reviews: tomorrow, in 3 days, next week.",
    ],
    measure: () => "A timer session with a self-test, daily",
    evidence: ["dunlosky2013"],
    checkKey: () => "timer",
  },
  {
    id: "learn-log",
    system: "learning",
    drivers: ["learning.minutes"],
    kind: "habit",
    on: ["unknown"],
    title: () => "Run your study through the timer",
    why: () => "Learning has no readings yet. The timer logs minutes, focus and eye breaks for you.",
    how: () => ["Pick a topic and a block length.", "Rate your focus when the block ends.", "Studied without it? Add the minutes in the check-in."],
    measure: () => "Study logged on 5 days",
    evidence: ["biwer2023"],
    checkKey: () => "study25",
  },
  /* eyes */
  {
    id: "eyes-exam",
    system: "eyes",
    drivers: ["eyes.rx"],
    kind: "task",
    on: ["drift", "off", "ok"],
    when: (c) => {
      const rx = latestRx(c.state);
      if (!rx) return false;
      const st = rxStatus(rx, c.asOf);
      return st.examOverdue || st.examSoon;
    },
    title: () => "Book your annual eye exam",
    why: (c) => `${c.driver.detail} The AOA recommends a comprehensive exam every year for adults 18–64.`,
    how: (c) => {
      const rx = latestRx(c.state);
      return [
        "Bring your current glasses and prescription.",
        hasAntiFatigueNote(rx)
          ? `Ask about the ${noteAdd(rx) ? `${noteAdd(rx)} ADD ` : ""}anti-fatigue lenses your last exam recommended for near work.`
          : "Mention how many hours a day you spend on screens.",
        "Ask whether you need a separate pair for screen distance.",
      ];
    },
    measure: () => "Exam booked",
    evidence: ["aoa2023"],
  },
  {
    id: "eyes-renew",
    system: "eyes",
    drivers: ["eyes.rx"],
    kind: "task",
    on: ["drift", "off"],
    when: (c) => {
      const rx = latestRx(c.state);
      if (!rx) return false;
      const st = rxStatus(rx, c.asOf);
      return st.expired || st.expiringSoon;
    },
    title: (c) => {
      const rx = latestRx(c.state)!;
      return rxStatus(rx, c.asOf).expired ? "Renew your expired prescription" : `Renew your prescription before ${rxStatus(rx, c.asOf).expiry}`;
    },
    why: (c) => c.driver.detail,
    how: () => ["Book an exam; a renewal needs one.", "Until then, keep wearing your current glasses as prescribed."],
    measure: () => "New prescription added",
    evidence: ["aoa2023"],
  },
  {
    id: "eyes-add-rx",
    system: "eyes",
    drivers: ["eyes.rx"],
    kind: "task",
    on: ["unknown"],
    title: () => "Add your glasses prescription",
    why: () => "With your prescription in, Datum tracks expiry and your annual exam, and reads the numbers for you.",
    how: () => ["Copy SPH, CYL and AXIS for each eye, plus PD.", "Add the exam and expiry dates.", "Any optometrist notes, such as an ADD, go in notes."],
    measure: () => "Prescription added",
    evidence: ["aoa2023"],
  },
  {
    id: "eyes-202020",
    moves: ["eyeStrain"],
    system: "eyes",
    drivers: ["eyes.breaks", "eyes.strain"],
    kind: "habit",
    on: ["drift", "off"],
    title: () => "Run 20-20-20 during every study block",
    why: (c) => `${c.driver.detail} In a 2023 trial, reminders cut eye strain, and the benefit faded once they stopped.`,
    how: () => [
      "Start study blocks in the Datum timer; it prompts every 20 minutes.",
      "Look at something 20 feet (6 m) away for 20 seconds.",
      "Blink fully a few times; keep the screen at arm's length.",
    ],
    measure: (c) => `${c.state.targets.eyeBreaks} eye breaks a day`,
    evidence: ["aao2020", "talens2023"],
    checkKey: () => "breaks",
  },
  {
    id: "eyes-screens",
    system: "eyes",
    drivers: ["eyes.screen"],
    kind: "habit",
    on: ["drift", "off"],
    title: (c) => `Keep screens under ${c.state.targets.screenHoursMax} hours a day`,
    why: (c) => `${c.driver.detail} Every hour of leisure screen time adds to the strain from study.`,
    how: () => ["Use your phone's screen-time limit for social and video apps.", "Swap one evening hour for a walk or a paper book.", "Raise text size instead of leaning in."],
    measure: (c) => `Screen time ≤ ${c.state.targets.screenHoursMax} h`,
    evidence: ["aao2020"],
    checkKey: () => "screenCap",
  },
  /* heart */
  {
    id: "heart-bp-measure",
    system: "heart",
    drivers: ["heart.bp"],
    kind: "task",
    on: ["unknown"],
    title: () => "Measure your blood pressure",
    why: () => "Blood pressure has no symptoms until it does. One good reading calibrates the Heart system.",
    how: () => [
      "Sit quietly for 5 minutes, back supported, feet flat.",
      "Cuff on bare upper arm at heart level; two readings a minute apart.",
      "Morning, before coffee. Pharmacies often have a free machine.",
    ],
    measure: () => "A reading logged",
    evidence: ["aha2025"],
  },
  {
    id: "heart-rhr",
    system: "heart",
    drivers: ["heart.rhr"],
    kind: "task",
    on: ["unknown"],
    title: () => "Take your resting pulse on waking",
    why: () => "Resting heart rate is a free fitness gauge: it drops as your cardio base grows.",
    how: () => ["Before getting up, two fingers on your wrist or neck.", "Count beats for 60 seconds.", "Or use a watch's resting heart rate."],
    measure: () => "A reading logged",
    evidence: ["ahaHeartRate"],
  },
  {
    id: "heart-bp-lower",
    moves: ["activeMinutes"],
    system: "heart",
    drivers: ["heart.bp"],
    kind: "habit",
    on: ["drift", "off"],
    title: () => "Walk daily and re-check blood pressure twice a week",
    why: (c) => `${c.driver.detail} The 2025 guideline target for all adults is under 130/80.`,
    how: () => [
      "30 minutes of brisk walking a day lowers pressure for most people.",
      "Cut back on salty, processed food and alcohol.",
      "If two weeks of readings stay at 130/80 or above, book a clinician visit.",
    ],
    measure: () => "30 active minutes on 5 days",
    evidence: ["aha2025", "who2020"],
    checkKey: () => "active30",
  },
  {
    id: "heart-cardio",
    moves: ["activeMinutes"],
    system: "heart",
    drivers: ["heart.cardio"],
    kind: "habit",
    on: ["drift", "off"],
    title: (c) => `Reach ${c.state.targets.activeMinutesWeek} active minutes this week`,
    why: (c) => `${c.driver.detail} It is the WHO floor for adults.`,
    how: () => ["22 minutes of brisk walking a day gets you there.", "Anything that makes you breathe faster counts.", "Two 11-minute walks count the same as one 22-minute walk."],
    measure: () => "22 active minutes a day",
    evidence: ["who2020"],
    checkKey: () => "active22",
  },
  {
    id: "heart-labs",
    system: "heart",
    drivers: ["heart.labs"],
    kind: "task",
    on: ["drift", "off"],
    title: () => "Go through your flagged heart labs with a clinician",
    why: (c) => c.driver.detail,
    how: () => ["Take the Body page's lab sheet with you.", "Ask what your overall 10-year risk is, not just single numbers.", "Ask when to re-test."],
    measure: () => "Appointment booked",
    evidence: ["ncep2002"],
  },
  /* metabolism */
  {
    id: "metab-weigh",
    system: "metabolism",
    drivers: ["metabolism.bmi"],
    kind: "task",
    on: ["unknown"],
    title: () => "Add your weight",
    why: () => "Weight and height give the drawing its proportions and your BMI.",
    how: () => ["Morning, after the bathroom, before breakfast.", "Same scale each time.", "Three weigh-ins a week is plenty; Datum smooths the trend."],
    measure: () => "Weight logged",
    evidence: ["whoBmi"],
  },
  {
    id: "metab-waist",
    system: "metabolism",
    drivers: ["metabolism.whtr"],
    kind: "task",
    on: ["unknown"],
    title: () => "Measure your waist",
    why: (c) => {
      const h = c.state.profile?.heightCm;
      return `Waist-to-height ratio tracks heart risk better than BMI.${h ? ` Your target is a waist under ${Math.round(h / 2)} cm.` : ""}`;
    },
    how: () => [
      "Find the bottom of your ribs and the top of your hips; measure midway, just above the belly button.",
      "Breathe out normally; the tape snug, not tight.",
      "Re-measure every two weeks.",
    ],
    measure: () => "Waist logged",
    evidence: ["nice2025", "ashwell2012"],
  },
  {
    id: "metab-plate",
    system: "metabolism",
    drivers: ["metabolism.bmi", "metabolism.whtr"],
    kind: "habit",
    on: ["drift", "off"],
    title: () => "Build every meal around vegetables and protein",
    why: (c) => {
      const s = weightSeries(c.state);
      const kg = s.length ? s[s.length - 1].trend : undefined;
      const extra = kg ? ` A 5% change, from ${kg.toFixed(1)} to ${milestoneKg(kg).toFixed(1)} kg, is a meaningful first milestone.` : "";
      return `${c.driver.detail}${extra}`;
    },
    how: () => [
      "Half the plate vegetables, a palm of protein, a fist of carbs.",
      "A 10-minute walk after your largest meal.",
      "Weigh in three mornings a week and follow the trend line, not single days.",
    ],
    measure: (c) => `${c.state.targets.veg} portions of fruit and veg a day`,
    evidence: ["cdcWeight", "whoDiet"],
    checkKey: () => "veg",
  },
  {
    id: "metab-water",
    system: "metabolism",
    drivers: ["metabolism.water"],
    kind: "habit",
    on: ["drift", "off"],
    title: (c) => `Drink ${c.state.targets.waterL} L of water a day`,
    why: (c) => c.driver.detail,
    how: () => ["Keep a bottle on your desk and refill it at every break.", "A glass with each meal.", "More on training days and hot days."],
    measure: (c) => `${c.state.targets.waterL} L a day`,
    evidence: ["efsa2010"],
    checkKey: () => "water",
  },
  {
    id: "metab-veg",
    system: "metabolism",
    drivers: ["metabolism.veg"],
    kind: "habit",
    on: ["drift", "off"],
    title: (c) => `Eat ${c.state.targets.veg} portions of fruit and veg a day`,
    why: (c) => c.driver.detail,
    how: () => ["A portion is a handful (about 80 g).", "Add one to breakfast and two to each main meal.", "Frozen and canned count."],
    measure: (c) => `${c.state.targets.veg} portions a day`,
    evidence: ["whoDiet"],
    checkKey: () => "veg",
  },
  {
    id: "metab-alcohol",
    system: "metabolism",
    drivers: ["metabolism.alcohol"],
    kind: "habit",
    on: ["drift", "off"],
    title: () => "Keep at least 4 alcohol-free days a week",
    why: (c) => `${c.driver.detail} Alcohol also fragments sleep.`,
    how: () => ["Pick your dry days in advance.", "Alternate each drink with water.", "Keep alcohol out of the house on dry days."],
    measure: () => "4 alcohol-free days",
    evidence: ["whoDiet"],
    checkKey: () => "alcoholFree",
  },
  {
    id: "metab-labs",
    system: "metabolism",
    drivers: ["metabolism.labs"],
    kind: "task",
    on: ["drift", "off"],
    title: () => "Go through your flagged labs with a clinician",
    why: (c) => c.driver.detail,
    how: () => ["Take the Body page's lab sheet with you.", "Ask what caused it and when to re-test.", "Ask which change would matter most."],
    measure: () => "Appointment booked",
    evidence: ["ada"],
  },
  /* movement */
  {
    id: "move-steps",
    moves: ["steps"],
    system: "movement",
    drivers: ["movement.steps"],
    kind: "habit",
    on: ["drift", "off"],
    title: (c) => `Walk ${fmtSteps(c.state.targets.steps)} steps a day`,
    why: (c) => `${c.driver.detail} Gains continue up to about 8,000–10,000 steps a day for adults under 60.`,
    how: () => ["Two 15-minute walks add about 3,500 steps.", "Walk during calls or while reviewing notes out loud.", "Stairs, and get off a stop early."],
    measure: (c) => `${fmtSteps(c.state.targets.steps)} steps a day`,
    evidence: ["paluch2022"],
    checkKey: () => "steps",
  },
  {
    id: "move-strength",
    system: "movement",
    drivers: ["movement.strength"],
    kind: "habit",
    on: ["drift", "off"],
    title: (c) => `Strength-train ${c.state.targets.strengthDays} times this week`,
    why: (c) => `${c.driver.detail} WHO advises muscle strengthening on 2 or more days a week.`,
    how: () => ["30 minutes: squats, push-ups, rows, lunges, planks.", "2–3 sets of 8–12 reps; the last reps should feel hard.", "A rest day between sessions."],
    measure: (c) => `${c.state.targets.strengthDays} sessions`,
    evidence: ["who2020"],
    checkKey: () => "strength",
  },
  {
    id: "move-active",
    moves: ["activeMinutes"],
    system: "movement",
    drivers: ["movement.active"],
    kind: "habit",
    on: ["drift", "off"],
    title: () => "Move briskly for 22 minutes every day",
    why: (c) => `${c.driver.detail} 22 minutes a day reaches the WHO floor of 150 a week.`,
    how: () => ["A brisk walk, a cycle or a dance class all count.", "Break it up if you need to.", "Schedule it like a meeting."],
    measure: () => "22 active minutes a day",
    evidence: ["who2020"],
    checkKey: () => "active22",
  },
  {
    id: "move-log",
    system: "movement",
    drivers: ["movement.steps"],
    kind: "habit",
    on: ["unknown"],
    title: () => "Log steps and active minutes each evening",
    why: () => "Movement has no readings yet, and it is the biggest lever in the drawing.",
    how: () => ["Copy steps from your phone's health app.", "Active minutes: anything that made you breathe faster.", "Tick strength on days you lift."],
    measure: () => "Movement logged on 5 days",
    evidence: ["who2020"],
    checkKey: () => "steps",
  },
];

/* ───────────────────────── ranking ───────────────────────── */

const GOAL_WEIGHTS: Record<GoalId, Partial<Record<SystemId, number>>> = {
  sleep: { sleep: 1.4 },
  focus: { learning: 1.4, eyes: 1.1 },
  weight: { metabolism: 1.4, movement: 1.15 },
  strength: { movement: 1.4 },
  stress: { mood: 1.4, sleep: 1.1 },
  eyes: { eyes: 1.4 },
  heart: { heart: 1.4, movement: 1.1 },
  energy: { sleep: 1.2, mood: 1.2, movement: 1.1 },
};

function goalWeight(state: DatumState, id: SystemId | null): number {
  if (!id) return 1;
  let w = 1;
  for (const g of state.profile?.goals ?? []) w = Math.max(w, GOAL_WEIGHTS[g]?.[id] ?? 1);
  return w;
}

const linkCache = new WeakMap<DatumState, Map<ISODate, LinkCheck[]>>();

/** Research links, plus whether your own data confirms each one. Cached per state. */
export function confirmedLinks(state: DatumState, asOf: ISODate): LinkCheck[] {
  let m = linkCache.get(state);
  if (!m) {
    m = new Map();
    linkCache.set(state, m);
  }
  let hit = m.get(asOf);
  if (!hit) {
    hit = checkAllLinks(state, asOf);
    m.set(asOf, hit);
  }
  return hit;
}

const deficitOf = (reports: Reports, id: SystemId) => {
  const s = reports.systems[id].score;
  return s === null ? 0.3 : (100 - s) / 100;
};

/**
 * How much fixing this system would help the others, given how they are doing.
 * A link your own data confirms counts for more.
 */
export function leverage(reports: Reports, id: SystemId, checks: LinkCheck[] = []): number {
  let l = 1;
  for (const link of linksFrom(id)) {
    const c = checks.find((x) => x.link === link && x.confirmed);
    l += 0.25 * link.strength * (1 + (c ? Math.abs(c.r ?? 0) : 0)) * deficitOf(reports, link.to);
  }
  return round(l, 3);
}

const influence = (c: LinkCheck) => c.link.strength * Math.abs(c.r ?? 0);

/**
 * If a weak system is mostly explained by a weak upstream system (confirmed in your
 * data), fix the cause first: damp the symptom's priority. In a loop (sleep and mood
 * feed each other) only the stronger direction counts.
 */
export function rootFactor(reports: Reports, id: SystemId, checks: LinkCheck[]): number {
  const own = deficitOf(reports, id);
  let share = 0;
  for (const c of checks) {
    if (!c.confirmed || c.link.to !== id) continue;
    const reverse = checks.find((x) => x.confirmed && x.link.from === id && x.link.to === c.link.from);
    if (reverse && influence(reverse) >= influence(c)) continue;
    share = Math.max(share, (influence(c) * deficitOf(reports, c.link.from)) / Math.max(own, 0.01));
  }
  return round(Math.max(0.6, 1 - 0.6 * Math.min(1, share)), 3);
}

/** Your own data backing an action: a confirmed link from what it changes to a system that needs help. */
function proofFor(a: ActionDef, reports: Reports, checks: LinkCheck[]): LinkCheck | undefined {
  if (!a.moves?.length) return undefined;
  return checks
    .filter((c) => c.confirmed && c.effect && c.link.pair && a.moves!.includes(c.link.pair.xKey) && reports.systems[c.link.to].status !== "ok")
    .sort((x, y) => Math.abs(y.r ?? 0) - Math.abs(x.r ?? 0))[0];
}

export interface Candidate {
  item: PlanItem;
  priority: number;
  lever: number;
}

function toItem(a: ActionDef, c: Ctx): PlanItem {
  return {
    id: a.id,
    system: a.system,
    kind: a.kind,
    title: a.title(c),
    why: a.why(c),
    how: a.how(c),
    measure: a.measure(c),
    evidence: a.evidence,
    checkKey: a.checkKey?.(c),
    ticks: [],
  };
}

export function candidates(state: DatumState, asOf: ISODate): Candidate[] {
  const reports = computeReports(state, asOf);
  const checks = confirmedLinks(state, asOf);
  const out: Candidate[] = [];
  for (const a of ACTIONS) {
    if (!a.system) continue;
    const report = reports.systems[a.system];
    for (const driverId of a.drivers) {
      const driver = report.drivers.find((d) => d.id === driverId);
      if (!driver) continue;
      if (!a.on.includes(driver.status)) continue;
      const c: Ctx = { state, reports, asOf, report, driver };
      if (a.when && !a.when(c)) continue;
      const deficit = driver.score === null ? 0.3 : (100 - driver.score) / 100;
      const lev = leverage(reports, a.system, checks);
      const root = a.kind === "habit" ? rootFactor(reports, a.system, checks) : 1;
      const urgency = a.kind === "task" && driver.status !== "unknown" ? 1.25 : 1;
      const priority = round(100 * deficit * (0.5 + driver.weight) * lev * root * goalWeight(state, a.system) * urgency, 1);
      const item = toItem(a, c);
      const proof = proofFor(a, reports, checks);
      if (proof?.effect) item.why = `${item.why} In your data: ${proof.effect.charAt(0).toLowerCase()}${proof.effect.slice(1)}`;
      out.push({ item, priority: proof ? round(priority * 1.1, 1) : priority, lever: lev });
      break;
    }
  }
  return out.sort((x, y) => y.priority - x.priority);
}

const CALIBRATION_DAYS = 5;

export function buildPlan(state: DatumState, asOf: ISODate, keep?: WeekPlan): WeekPlan {
  const reports = computeReports(state, asOf);
  const all = candidates(state, asOf);
  const habits: PlanItem[] = [];
  const usedSystems = new Set<SystemId | null>();
  const usedChecks = new Set<string>();

  const loggedDays = range(addDays(asOf, -13), asOf).filter((d) => dayView(state, d).logged).length;
  if (loggedDays < CALIBRATION_DAYS) {
    const a = ACTIONS.find((x) => x.id === "calibrate-checkin")!;
    const dummy = reports.systems.sleep;
    habits.push(toItem(a, { state, reports, asOf, report: dummy, driver: dummy.drivers[0] }));
    usedChecks.add("checkin");
  }

  const pick = (allowUnknown: boolean) => {
    for (const c of all) {
      if (habits.length >= 3) break;
      if (c.item.kind !== "habit") continue;
      const isCalibration = c.item.checkKey === "sleepLogged" || c.item.checkKey === "moodLogged" || c.item.id.endsWith("-log");
      if (!allowUnknown && isCalibration) continue;
      if (usedChecks.has("checkin") && isCalibration) continue;
      if (usedSystems.has(c.item.system)) continue;
      if (c.item.checkKey && usedChecks.has(c.item.checkKey)) continue;
      habits.push(c.item);
      usedSystems.add(c.item.system);
      if (c.item.checkKey) usedChecks.add(c.item.checkKey);
    }
  };
  pick(false);
  pick(true);

  const tasks = all.filter((c) => c.item.kind === "task").slice(0, 4).map((c) => c.item);

  // Keep ticks and done flags for items that survive a re-plan.
  if (keep) {
    const prev = new Map([...keep.items, ...keep.tasks].map((i) => [i.id, i]));
    for (const i of [...habits, ...tasks]) {
      const p = prev.get(i.id);
      if (p) {
        i.ticks = [...p.ticks];
        i.done = p.done;
      }
    }
  }

  const leverSystem = habits.find((h) => h.system)?.system ?? null;
  return { weekStart: weekStart(asOf), createdAt: Date.now(), lever: leverSystem, items: habits, tasks };
}

/** The lever: the system whose improvement helps the most, by priority. */
export function leverText(plan: WeekPlan): { system: SystemId | null; reason: string } {
  const first = plan.items.find((i) => i.system);
  if (!first || !first.system) {
    return { system: null, reason: "Check in daily this week so Datum can calibrate your drawing." };
  }
  const downstream = linksFrom(first.system).map((l) => SYSTEMS[l.to].name);
  const feeds = downstream.length ? ` It feeds ${listJoin(downstream)}.` : "";
  return { system: first.system, reason: `${first.why.split(". ")[0].replace(/\.$/, "")}.${feeds}` };
}

export function listJoin(xs: string[]): string {
  if (xs.length <= 1) return xs.join("");
  return `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
}

