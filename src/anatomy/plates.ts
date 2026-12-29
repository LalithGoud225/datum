import type { Box } from "./Figure";
import type { SysKey } from "./figure";
import type { PlateId } from "./parts";

export interface PlateMeta {
  id: PlateId;
  n: number;
  title: string;
  blurb: string;
  /** Thumbnail: the system drawn, the frame, and the parts to light. */
  sys: SysKey;
  box: Box;
  focus: string[];
}

export const PLATES: PlateMeta[] = [
  {
    id: "digestion",
    n: 1,
    title: "Digestion",
    blurb: "Follow a meal from mouth to colon: what breaks it down, where it is absorbed and how long each stage takes.",
    sys: "digestive",
    box: [-150, 130, 300, 620],
    focus: ["esophagus", "stomach", "duodenum", "smallIntestine", "colon", "rectum"],
  },
  {
    id: "liver",
    n: 2,
    title: "The liver",
    blurb: "Two blood supplies, eight surgical segments, the lobule where the work happens, and what a liver panel tells you.",
    sys: "digestive",
    box: [-170, 330, 300, 200],
    focus: ["liver", "gallbladder", "bileDucts"],
  },
  {
    id: "heart",
    n: 3,
    title: "The heart",
    blurb: "Four chambers and four valves, the route blood takes, and the electrical system that times each beat.",
    sys: "cardiovascular",
    box: [-110, 230, 220, 190],
    focus: ["heart"],
  },
  {
    id: "lungs",
    n: 4,
    title: "The lungs",
    blurb: "From the windpipe to hundreds of millions of air sacs, and what happens in one breath.",
    sys: "respiratory",
    box: [-170, 180, 340, 290],
    focus: ["lungRight", "lungLeft", "trachea", "bronchialTree"],
  },
  {
    id: "kidney",
    n: 5,
    title: "The kidneys",
    blurb: "How a million filters in each kidney clean the blood, and what eGFR and creatinine measure.",
    sys: "urinary",
    box: [-130, 400, 260, 300],
    focus: ["kidneys", "ureters", "bladder"],
  },
  {
    id: "brain",
    n: 6,
    title: "The brain",
    blurb: "The lobes and deep structures, which part does what, and what sleep does for memory.",
    sys: "nervous",
    box: [-110, -10, 220, 190],
    focus: ["brain"],
  },
  {
    id: "eye",
    n: 7,
    title: "The eye",
    blurb: "How the eye focuses, what short sight and astigmatism are, and how to read your prescription.",
    sys: "nervous",
    box: [-70, 50, 140, 90],
    focus: ["eye"],
  },
];

export const PLATE_BY_ID = new Map(PLATES.map((p) => [p.id, p]));
