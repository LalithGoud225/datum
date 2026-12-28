import type { SystemId } from "./types";

export interface SystemDef {
  id: SystemId;
  /** Balloon number on the drawing, 1–7. */
  index: number;
  name: string;
  domain: "mind" | "body";
  /** Callout column on the drawing. */
  side: "left" | "right";
  tagline: string;
  description: string;
  tracks: string[];
}

export const SYSTEMS: Record<SystemId, SystemDef> = {
  learning: {
    id: "learning",
    index: 1,
    name: "Learning",
    domain: "mind",
    side: "left",
    tagline: "Deep work, spaced practice, recall.",
    description:
      "How much focused study you do, how often, and how well it lands. Little and often beats cramming, and testing yourself beats rereading.",
    tracks: ["Study minutes", "Study days per week", "Focus quality"],
  },
  mood: {
    id: "mood",
    index: 2,
    name: "Mood",
    domain: "mind",
    side: "left",
    tagline: "Mood, energy and stress.",
    description:
      "Your daily mood, energy and stress. It is the system that moves first when sleep or movement slips, and it decides how much study sticks.",
    tracks: ["Mood", "Stress", "Energy"],
  },
  sleep: {
    id: "sleep",
    index: 3,
    name: "Sleep",
    domain: "mind",
    side: "left",
    tagline: "Duration, regularity, quality.",
    description:
      "How long, how regular and how restful your sleep is. Regular bed and wake times matter as much as total hours.",
    tracks: ["Hours slept", "Bedtime regularity", "Sleep quality"],
  },
  eyes: {
    id: "eyes",
    index: 4,
    name: "Eyes",
    domain: "body",
    side: "right",
    tagline: "Prescription, exams, screen strain.",
    description:
      "Your prescription and exam dates, plus the daily load on your eyes: screen hours, eye breaks and strain.",
    tracks: ["Prescription and exam dates", "Eye breaks", "Eye strain", "Screen hours"],
  },
  heart: {
    id: "heart",
    index: 5,
    name: "Heart",
    domain: "body",
    side: "right",
    tagline: "Blood pressure, resting pulse, cardio.",
    description:
      "Blood pressure, resting heart rate, weekly cardio minutes and cholesterol. Most of it is quiet until it isn't, so it is measured, not felt.",
    tracks: ["Blood pressure", "Resting heart rate", "Active minutes", "Lipids"],
  },
  metabolism: {
    id: "metabolism",
    index: 6,
    name: "Metabolism",
    domain: "body",
    side: "right",
    tagline: "Body composition, blood sugar, fuel.",
    description:
      "Weight trend, BMI, waist-to-height ratio and blood sugar, plus the daily fuel that drives them: water, vegetables and alcohol.",
    tracks: ["Weight trend", "BMI", "Waist-to-height ratio", "Glucose and HbA1c", "Water, vegetables, alcohol"],
  },
  movement: {
    id: "movement",
    index: 7,
    name: "Movement",
    domain: "body",
    side: "right",
    tagline: "Steps, active minutes, strength.",
    description:
      "Daily steps, weekly active minutes and strength sessions. It is the biggest lever in the drawing: it feeds sleep, mood, heart, metabolism and learning.",
    tracks: ["Steps", "Active minutes per week", "Strength sessions per week"],
  },
};

export const SYSTEM_LIST = Object.values(SYSTEMS).sort((a, b) => a.index - b.index);

export const balloon = (id: SystemId) => String(SYSTEMS[id].index).padStart(2, "0");

export const STATUS_LABEL = {
  ok: "In tolerance",
  drift: "Drifting",
  off: "Out of tolerance",
  unknown: "Uncalibrated",
} as const;
