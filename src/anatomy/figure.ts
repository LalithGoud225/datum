/**
 * The anterior body figure, in figure units: x = 0 is the midline, y = 0 the top of the head
 * and y = 1400 the sole (about 8.3 units to the centimetre for a 168 cm adult). The subject's
 * right is on the viewer's left, as in every anatomy atlas.
 *
 * Positions come from surface anatomy landmarks: the jugular notch at T2/T3 (y 252), the
 * sternal angle at T4/T5 (294), the transpyloric plane at L1 (475, the pylorus, pancreas neck
 * and renal hila), the iliac crests at L4 (556), the pubic symphysis (690) and the knee (1000).
 * Organs are schematic but sit where a clinician would percuss or palpate them.
 */
import { circle, ellipse, inset, muscle, mx, poly, ribbon, rng, rot, rungs, sample, smooth, sym, wobble, type Pt } from "./geom";

export type SysKey =
  | "skeletal"
  | "muscular"
  | "nervous"
  | "endocrine"
  | "cardiovascular"
  | "lymphatic"
  | "respiratory"
  | "digestive"
  | "urinary"
  | "reproductive"
  | "integumentary";

export interface Shape {
  /** Closed outlines with a fill. */
  o?: string[];
  /** Hollow outlines: veins, ducts drawn as tubes. */
  h?: string[];
  /** Fine detail lines. */
  d?: string[];
  /** Heavier lines: arteries, nerves, lymph trunks. */
  k?: string[];
  /** Small solid marks: nodes, glands. */
  s?: string[];
}

export interface FigPart {
  id: string;
  sys: SysKey;
  also?: SysKey[];
  /** Back to front. */
  z: number;
  mirror?: boolean;
  /** Drawn faintly behind other systems. */
  ctx?: boolean;
  /** Part of the default overview. */
  ov?: boolean;
  sex?: "female" | "male";
  /** Clip the part to another part's outline (bronchial tree inside the lungs). */
  clip?: string;
  /** Selecting this part selects another one (the back of the ribs selects the ribs). */
  as?: string;
  /** Leader-line target, on the viewer's right for mirrored parts. */
  at: Pt;
  shape: Shape;
}

const P = (pts: Pt[], closed = true) => smooth(pts, closed);
const M = (pts: Pt[]) => smooth(mx(pts), false);

function rrect(x: number, y: number, w: number, h: number, r: number): string {
  const q = Math.min(r, w / 2, h / 2);
  return `M${x + q},${y}H${x + w - q}Q${x + w},${y} ${x + w},${y + q}V${y + h - q}Q${x + w},${y + h} ${x + w - q},${y + h}H${x + q}Q${x},${y + h} ${x},${y + h - q}V${y + q}Q${x},${y} ${x + q},${y}Z`;
}

/* ───────────────────────── surface ───────────────────────── */

const HEAD_HALF: Pt[] = [
  [0, 0], [26, 3], [46, 13], [59, 30], [65, 52], [66, 76], [64, 96], [61, 114], [56, 132], [49, 149], [39, 164], [26, 176], [12, 182], [0, 184],
];

const BODY_HALF: Pt[] = [
  [0, 150], [30, 150], [33, 176], [36, 204], [40, 220],
  [58, 228], [90, 238], [124, 248],
  [148, 255], [166, 267], [178, 288], [183, 316],
  [185, 350], [188, 390], [189, 430], [192, 470], [196, 508], [200, 540],
  [205, 572], [210, 610], [213, 655], [214, 700], [215, 740], [216, 768],
  [223, 786], [229, 804], [234, 822], [236, 838], [233, 848], [227, 846], [222, 834], [220, 826],
  [219, 850], [217, 878], [213, 902], [207, 911], [199, 917], [190, 914], [182, 906], [176, 890], [174, 866], [172, 840], [171, 812], [172, 790], [173, 772],
  [170, 735], [165, 690], [160, 640], [157, 598], [155, 566],
  [152, 530], [148, 482], [146, 430], [145, 390], [143, 358],
  [138, 346], [132, 360], [130, 398], [127, 440], [122, 480], [116, 515], [112, 546], [115, 575], [123, 604], [132, 634], [139, 664], [142, 694],
  [142, 730], [138, 790], [131, 850], [121, 908], [111, 958], [103, 996],
  [104, 1028], [108, 1062], [106, 1112], [100, 1172], [92, 1242], [87, 1300], [86, 1334],
  [91, 1350], [97, 1368], [100, 1386], [97, 1401], [82, 1408], [62, 1411], [46, 1407], [40, 1396], [41, 1376], [44, 1356], [47, 1338],
  [46, 1300], [42, 1242], [38, 1182], [36, 1122], [38, 1078], [40, 1042], [42, 1012],
  [40, 982], [36, 934], [30, 874], [22, 814], [14, 768], [6, 748], [0, 745],
];

export const HEAD = P(sym(HEAD_HALF));
export const BODY = P(sym(BODY_HALF));
export const EAR = P([[63, 84], [70, 79], [75, 87], [75, 101], [71, 113], [64, 120], [62, 110], [63, 96]]);

/** Faces, joints and surface marks, drawn as fine lines on the skin. */
export const SURFACE: string[] = [
  // brows, lids, irises
  P([[14, 77], [26, 72], [39, 76]], false), M([[14, 77], [26, 72], [39, 76]]),
  P([[15, 90], [26, 85], [38, 89], [26, 94]]), P(mx([[15, 90], [26, 85], [38, 89], [26, 94]])),
  circle(26.5, 89.5, 4.2), circle(-26.5, 89.5, 4.2),
  // nose and mouth
  P([[5, 86], [7, 108], [11, 124], [8, 130]], false), M([[5, 86], [7, 108], [11, 124], [8, 130]]),
  P([[-9, 131], [-4, 128], [0, 130], [4, 128], [9, 131]], false),
  P([[-15, 153], [-6, 150], [0, 151], [6, 150], [15, 153]], false),
  P([[-11, 157], [0, 160], [11, 157]], false),
  P([[-7, 172], [0, 174], [7, 172]], false),
  // ear inner curve
  P([[66, 88], [71, 92], [70, 104], [66, 112]], false), M([[66, 88], [71, 92], [70, 104], [66, 112]]),
  // neck and torso surface marks
  P([[-7, 250], [0, 254], [7, 250]], false),
  P([[22, 204], [26, 228], [34, 246]], false), M([[22, 204], [26, 228], [34, 246]]),
  circle(62, 336, 2.4), circle(-62, 336, 2.4),
  ellipse(0, 550, 3.2, 4.4),
  P([[100, 592], [60, 640], [22, 674]], false), M([[100, 592], [60, 640], [22, 674]]),
  // fingers and toes
  P([[206, 858], [205, 906]], false), P([[194, 860], [194, 914]], false), P([[184, 858], [185, 906]], false),
  M([[206, 858], [205, 906]]), M([[194, 860], [194, 914]]), M([[184, 858], [185, 906]]),
  P([[84, 1394], [84, 1407]], false), P([[72, 1396], [72, 1410]], false), P([[60, 1396], [60, 1410]], false),
  M([[84, 1394], [84, 1407]]), M([[72, 1396], [72, 1410]]), M([[60, 1396], [60, 1410]]),
  // knees and ankles
  ellipse(79, 966, 13, 17), ellipse(-79, 966, 13, 17),
  P([[46, 1330], [50, 1338]], false), M([[46, 1330], [50, 1338]]),
];

/* ───────────────────────── skeleton ───────────────────────── */

function skull(): Shape {
  const cranium = sym([[0, 8], [24, 10], [43, 19], [55, 34], [60, 54], [61, 76], [58, 92], [61, 101], [57, 109], [50, 113], [48, 126], [47, 140], [45, 152], [40, 162], [30, 171], [17, 177], [0, 180]]);
  const orbit = (s: number) => P(([[12, 78], [26, 75], [39, 79], [41, 92], [36, 101], [24, 102], [13, 98], [10, 88]] as Pt[]).map(([x, y]) => [x * s, y] as Pt));
  const nasal = P(sym([[0, 104], [6, 110], [10, 120], [8, 129], [0, 131]]));
  const teeth: string[] = [];
  for (let i = -5; i <= 5; i++) {
    teeth.push(poly([[i * 3.6, 137], [i * 3.6, 144]]));
    teeth.push(poly([[i * 3.4, 146], [i * 3.4, 152]]));
  }
  return {
    o: [P(cranium), orbit(1), orbit(-1), nasal],
    d: [
      P([[-46, 26], [-20, 18], [0, 16], [20, 18], [46, 26]], false),
      P([[-22, 140], [0, 137], [22, 140]], false),
      P([[-22, 145], [0, 147], [22, 145]], false),
      P([[-22, 152], [0, 153], [22, 152]], false),
      P([[46, 126], [40, 146], [30, 160], [14, 166]], false),
      M([[46, 126], [40, 146], [30, 160], [14, 166]]),
      ...teeth,
    ],
  };
}

function spine(): Shape {
  const o: string[] = [];
  const d: string[] = [];
  const cv = [142, 154, 168, 180, 192, 204, 216];
  cv.forEach((y, i) => {
    const w = i === 0 ? 16 : 10.5 + i * 0.4;
    o.push(rrect(-w, y, 2 * w, i === 6 ? 12 : 10, 2));
    if (i > 1) d.push(poly([[-w - 5, y + 5], [-w, y + 5]]), poly([[w, y + 5], [w + 5, y + 5]]));
  });
  for (let i = 0; i < 12; i++) {
    const y = 232 + 19 * i;
    const w = 12.5 + i * 0.55;
    o.push(rrect(-w, y, 2 * w, 15, 3));
    d.push(poly([[-w - 8, y + 6], [-w, y + 6]]), poly([[w, y + 6], [w + 8, y + 6]]));
  }
  for (let i = 0; i < 5; i++) {
    const y = 460 + 30 * i;
    const w = 20.5 + i * 0.9;
    o.push(rrect(-w, y, 2 * w, 24, 4));
    const tp = i === 2 ? 43 : i === 4 ? 34 : 38;
    o.push(rrect(w - 1, y + 9, tp - w, 6, 2), rrect(-tp, y + 9, tp - w + 1, 6, 2));
  }
  return { o, d };
}

function sacrum(): Shape {
  const s = P(sym([[0, 606], [22, 606], [40, 610], [45, 620], [40, 640], [31, 658], [19, 673], [8, 682], [0, 685]]));
  const fo = [624, 640, 654, 666].flatMap((y, i) => [circle(13 - i, y, 2.6), circle(-13 + i, y, 2.6)]);
  return { o: [s, ellipse(0, 690, 5, 3.5), ellipse(0, 697, 4, 3), ellipse(0, 703, 3, 2.5)], d: [...fo, poly([[-30, 611], [30, 611]])] };
}

const PELVIS_R: Pt[] = [
  [42, 590], [54, 568], [72, 555], [92, 551], [110, 556], [122, 568], [128, 584], [127, 598], [120, 606], [118, 618], [114, 632], [110, 648], [104, 664], [96, 680], [88, 694], [80, 708], [70, 722], [58, 730], [46, 726], [34, 718], [20, 710], [8, 706], [4, 700], [4, 682], [14, 678], [28, 676], [46, 671], [62, 664], [66, 650], [58, 632], [48, 616], [44, 604],
];

function pelvis(): Shape {
  return {
    o: [P(PELVIS_R)],
    d: [
      ellipse(44, 696, 15, 10, -22),
      P([[60, 572], [92, 565], [114, 580], [108, 614], [90, 638], [66, 646]], false),
      P([[104, 656], [96, 652], [86, 653], [78, 660]], false),
    ],
  };
}

const FEMUR_R: Pt[] = [
  [78, 657], [92, 656], [100, 664], [103, 676], [112, 680], [122, 672], [130, 674], [134, 688], [130, 704], [122, 716], [118, 760], [112, 830], [105, 900], [102, 948], [106, 968], [104, 990], [97, 1000], [88, 1000], [80, 994], [72, 1000], [60, 1001], [52, 994], [50, 978], [56, 958], [66, 928], [78, 878], [88, 820], [96, 760], [98, 730], [91, 722], [95, 708], [88, 698], [80, 691], [71, 684], [69, 668],
];

const TIBIA_R: Pt[] = [
  [52, 1006], [64, 1002], [79, 1006], [94, 1002], [106, 1008], [104, 1020], [96, 1030], [90, 1042], [84, 1090], [78, 1180], [74, 1270], [74, 1318], [70, 1334], [60, 1346], [52, 1342], [50, 1326], [52, 1290], [55, 1200], [57, 1110], [57, 1050], [52, 1030], [50, 1016],
];

const HUMERUS_R: Pt[] = [
  [136, 262], [146, 254], [158, 256], [166, 266], [168, 284], [168, 300], [170, 360], [174, 440], [180, 500], [189, 520], [195, 534], [189, 546], [178, 550], [168, 548], [158, 546], [154, 534], [158, 520], [160, 480], [154, 400], [150, 330], [146, 302], [138, 288], [134, 274],
];

function hand(): Shape {
  const o: string[] = [];
  const k: string[] = [];
  const carpals: Pt[] = [[182, 776], [192, 775], [202, 776], [211, 780], [184, 788], [194, 788], [203, 789], [212, 792]];
  carpals.forEach(([x, y], i) => o.push(ellipse(x, y, 5, 4.5, i * 17)));
  const rays: Array<[Pt, Pt, Pt[]]> = [
    [[214, 796], [226, 822], [[229, 830], [234, 846]]],
    [[207, 798], [210, 852], [[211, 860], [212, 884], [212, 904]]],
    [[198, 799], [199, 856], [[200, 864], [200, 892], [200, 913]]],
    [[189, 798], [188, 852], [[188, 860], [189, 886], [189, 909]]],
    [[181, 796], [178, 846], [[178, 854], [178, 876], [179, 897]]],
  ];
  for (const [a, b, ph] of rays) {
    o.push(ribbon([a, b], 6));
    let prev = b;
    for (const q of ph) {
      o.push(ribbon([[prev[0], prev[1] + 3], q], 4.6));
      prev = q;
    }
  }
  return { o, k };
}

function foot(): Shape {
  const o: string[] = [P([[54, 1346], [70, 1340], [88, 1344], [96, 1356], [94, 1368], [72, 1371], [52, 1367], [48, 1356]])];
  const base = [58, 66, 74, 82, 90];
  const tip = [47, 59, 71, 83, 94];
  base.forEach((x, i) => {
    o.push(ribbon([[x, 1369], [tip[i] + (x - tip[i]) * 0.3, 1390]], i === 0 ? 6 : 4.4));
    o.push(ribbon([[tip[i] + (x - tip[i]) * 0.25, 1393], [tip[i], 1405]], i === 0 ? 5.5 : 4));
  });
  return { o };
}

const RIB_L: Pt[] = [[60, 252], [90, 262], [108, 280], [120, 300], [128, 322], [133, 344], [135, 368], [135, 392], [133, 416], [129, 440], [124, 458], [110, 470]];
const RIB_A: Pt[] = [[36, 268], [44, 300], [50, 322], [56, 346], [62, 372], [70, 400], [80, 428], [96, 452], [110, 474], [121, 500]];
const RIB_S: Pt[] = [[18, 262], [14, 292], [14, 310], [14, 328], [14, 345], [13, 362], [10, 376]];

function ribs(): { front: Shape; back: Shape } {
  const front: string[] = [];
  const cart: string[] = [];
  const back: string[] = [];
  for (let i = 0; i < 12; i++) {
    const L = RIB_L[i];
    const T: Pt = [12, 241 + 19 * i];
    back.push(ribbon([T, [T[0] + (L[0] - T[0]) * 0.55, T[1] + (L[1] - T[1]) * 0.3], L], 6.5));
    if (i < 10) {
      const A = RIB_A[i];
      const c1: Pt = [L[0], L[1] + (A[1] - L[1]) * 0.45];
      const c2: Pt = [A[0] + (L[0] - A[0]) * 0.42, A[1]];
      front.push(ribbon(sample([L, [c1[0] * 0.55 + c2[0] * 0.45, c1[1] * 0.4 + c2[1] * 0.6], A], false, 4), (t) => 8.2 - 2 * t));
      if (i < 7) cart.push(ribbon([A, [(A[0] + RIB_S[i][0]) / 2, (A[1] + RIB_S[i][1]) / 2 + (i > 4 ? 6 : 1)], RIB_S[i]], 5.2));
    } else {
      const tip: Pt = i === 10 ? [130, 486] : [114, 488];
      front.push(ribbon([L, [(L[0] + tip[0]) / 2 + 2, (L[1] + tip[1]) / 2], tip], 6));
    }
  }
  // Ribs 8–10 join the cartilage above and form the costal margin.
  cart.push(
    ribbon([RIB_A[7], [72, 424], [48, 400]], 5),
    ribbon([RIB_A[8], [92, 452], [78, 432]], 4.6),
    ribbon([RIB_A[9], [108, 478], [100, 460]], 4.2),
  );
  return { front: { o: front, h: cart }, back: { o: back } };
}

const STERNUM = P(sym([[0, 254], [8, 250], [18, 252], [22, 262], [18, 278], [14, 292], [15, 320], [15, 350], [13, 372], [9, 378], [7, 392], [4, 405], [0, 410]]));

/* ───────────────────────── muscles ───────────────────────── */

function mus(origin: Pt[], insertion: Pt[], n: number, bulge: number): Shape {
  const m = muscle(origin, insertion, n, bulge);
  return { o: [m.outline], d: [m.fibres] };
}

function joinShapes(...ss: Shape[]): Shape {
  const out: Shape = {};
  for (const s of ss) {
    for (const k of ["o", "h", "d", "k", "s"] as const) if (s[k]) out[k] = [...(out[k] ?? []), ...s[k]!];
  }
  return out;
}

function rectus(): Shape {
  const m = muscle([[4, 676], [22, 672]], [[5, 396], [30, 382], [58, 374]], 6, 2);
  const ints = [416, 480, 546].map((y) => P([[5, y + 2], [20, y - 2], [36, y + 1], [50, y - 2]], false));
  return { o: [m.outline], d: [m.fibres, ...ints] };
}

/* ───────────────────────── organs ───────────────────────── */

function sulci(pts: Pt[], seed: number): string[] {
  const out: string[] = [];
  const r = rng(seed);
  [0.84, 0.66, 0.48, 0.3].forEach((k, j) => {
    const ring = wobble(inset(pts, k, [0, 4]), 1.9, 6 + j * 2 + r() * 3, seed + j, true);
    const n = ring.length;
    let start = Math.floor(r() * n);
    for (let piece = 0; piece < 3; piece++) {
      const len = Math.floor(n * (0.22 + r() * 0.08));
      const seg: Pt[] = [];
      for (let q = 0; q < len; q++) seg.push(ring[(start + q) % n]);
      out.push(poly(seg));
      start += len + Math.floor(n * 0.06);
    }
  });
  return out;
}

const BRAIN_R: Pt[] = [[3, 12], [18, 9], [34, 13], [47, 23], [55, 38], [58, 56], [57, 74], [53, 88], [48, 100], [40, 106], [30, 103], [24, 94], [16, 84], [7, 80], [3, 82]];

const LUNG_R: Pt[] = [
  [-38, 228], [-62, 236], [-86, 252], [-106, 276], [-120, 306], [-130, 340], [-136, 375], [-140, 410], [-142, 444], [-128, 420], [-110, 394], [-88, 370], [-62, 355], [-40, 357], [-28, 362], [-20, 345], [-14, 320], [-12, 290], [-16, 262], [-26, 238],
];
const LUNG_L: Pt[] = [
  [40, 230], [62, 238], [86, 254], [106, 278], [120, 308], [130, 344], [136, 380], [140, 418], [142, 452], [126, 428], [108, 402], [90, 386], [70, 380], [52, 382], [42, 374], [46, 362], [56, 350], [50, 338], [34, 328], [18, 314], [12, 290], [16, 262], [26, 238],
];

const HEART: Pt[] = [
  [-22, 300], [-34, 306], [-42, 318], [-46, 334], [-46, 352], [-41, 368], [-30, 378], [-12, 383], [10, 385], [34, 386], [56, 385], [72, 382], [80, 375], [80, 364], [74, 350], [66, 334], [56, 318], [46, 306], [38, 298], [26, 294], [10, 294], [-6, 296],
];

const LIVER: Pt[] = [
  [-149, 470], [-146, 440], [-134, 410], [-112, 380], [-88, 360], [-62, 352], [-40, 356], [-20, 366], [0, 376], [22, 376], [44, 370], [62, 368], [78, 374], [88, 384], [82, 394], [64, 402], [40, 412], [16, 424], [-8, 436], [-30, 452], [-46, 464], [-54, 470], [-66, 476], [-90, 484], [-114, 494], [-134, 502], [-146, 496],
];

const STOMACH: Pt[] = [
  [22, 428], [26, 414], [36, 400], [52, 388], [70, 384], [88, 390], [102, 406], [110, 428], [112, 456], [108, 484], [98, 508], [82, 526], [60, 536], [36, 536], [14, 528], [-2, 514], [-12, 498], [-16, 484], [-12, 474], [-2, 478], [10, 490], [24, 500], [36, 496], [42, 480], [42, 462], [36, 446], [28, 434],
];

const PANCREAS: Pt[] = [
  [-50, 482], [-30, 480], [-6, 476], [24, 470], [56, 464], [86, 456], [108, 448], [120, 446], [118, 458], [96, 468], [64, 478], [32, 486], [6, 492], [-10, 504], [-22, 520], [-40, 524], [-54, 514], [-58, 498],
];

const SPLEEN: Pt[] = [[122, 404], [134, 394], [148, 398], [156, 414], [158, 438], [153, 458], [143, 468], [132, 463], [128, 448], [124, 432], [127, 420]];

const KIDNEY: Pt[] = [[-10, -46], [8, -47], [20, -38], [25, -20], [25, 20], [20, 38], [8, 47], [-10, 46], [-20, 37], [-24, 22], [-17, 10], [-13, 0], [-17, -10], [-24, -22], [-20, -37]];

function kidney(cx: number, cy: number, deg: number, flip: boolean): { outline: string; detail: string[] } {
  // Local shape has its hilum on the -x side; flip puts it on the +x side (the subject's right kidney).
  const f = (pts: Pt[]) => (flip ? mx(pts) : pts);
  const place = (pts: Pt[]) => rot(f(pts), deg).map(([x, y]) => [x + cx, y + cy] as Pt);
  const outline = P(place(KIDNEY));
  const cortex = P(place(inset(KIDNEY, 0.8, [2, 0])));
  const hil: Pt = [-12, 0];
  const pyr: string[] = [];
  for (let i = 0; i < 5; i++) {
    const a = ((-64 + i * 32) * Math.PI) / 180;
    const tip: Pt = [hil[0] + Math.cos(a) * 11, hil[1] + Math.sin(a) * 14];
    const b: Pt = [hil[0] + Math.cos(a) * 29, hil[1] + Math.sin(a) * 34];
    const pr: Pt = [-Math.sin(a) * 5, Math.cos(a) * 5];
    pyr.push(poly(place([[b[0] + pr[0], b[1] + pr[1]], tip, [b[0] - pr[0], b[1] - pr[1]]])));
  }
  const pelvis = P(place([[-4, -16], [-14, -6], [-24, 0], [-14, 6], [-4, 16]]), false);
  return { outline, detail: [cortex, ...pyr, pelvis] };
}

/** Coiled loops of jejunum and ileum, drawn as overlapping tube segments inside the colon's frame. */
function smallIntestine(): string[] {
  const r = rng(29);
  const out: string[] = [];
  const cols = 6;
  const rows = 4;
  const x0 = -90;
  const x1 = 102;
  const y0 = 554;
  const y1 = 664;
  const cells: Pt[] = [];
  for (let row = 0; row < rows; row++) {
    for (let c = 0; c < cols; c++) {
      const off = row % 2 ? 0.25 : -0.25;
      cells.push([x0 + ((c + 0.5 + off) * (x1 - x0)) / cols, y0 + ((row + 0.5) * (y1 - y0)) / rows]);
    }
  }
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  for (const [cx, cy] of cells) {
    const a0 = r() * Math.PI * 2;
    const sweep = Math.PI * (1 + r() * 0.75);
    const rad = 10.5 + r() * 4.5;
    const pts: Pt[] = [];
    for (let i = 0; i <= 9; i++) {
      const a = a0 + (sweep * i) / 9;
      const rr = rad * (1 + 0.22 * Math.sin(i * 1.4 + a0 * 3));
      pts.push([cx + (r() - 0.5) * 2 + Math.cos(a) * rr * 1.3, cy + Math.sin(a) * rr]);
    }
    out.push(ribbon(pts, (t) => 12.5 * Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, t / 0.07, (1 - t) / 0.07)) ** 2)), 2));
  }
  return out;
}

const COLON_PATH: Pt[] = [
  [-98, 632], [-104, 612], [-108, 590], [-110, 566], [-112, 540], [-112, 520], [-104, 504], [-86, 502], [-60, 512], [-34, 526], [-8, 536], [18, 534], [44, 522], [70, 504], [94, 486], [112, 474], [122, 482], [122, 504], [120, 532], [118, 560], [117, 586], [114, 606], [102, 626], [82, 640], [62, 636], [44, 626], [30, 634], [22, 650],
];

function colon(): Shape {
  const n = 30;
  const w = (t: number) => (t < 0.12 ? 31 : t < 0.32 ? 28 : t > 0.86 ? 21 : 26) * (0.86 + 0.14 * Math.abs(Math.sin(Math.PI * t * n)));
  return {
    o: [ribbon(COLON_PATH, w, 2.5)],
    d: [rungs(COLON_PATH, (t) => w(t) * 0.88, sampleLen(COLON_PATH) / n, 0), P(COLON_PATH.map(([x, y]) => [x * 0.985, y] as Pt), false)],
  };
}

function sampleLen(pts: Pt[]): number {
  const s = sample(pts, false, 2);
  let L = 0;
  for (let i = 1; i < s.length; i++) L += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
  return L;
}

/* ───────────────────────── vessels and nerves ───────────────────────── */

// The right main bronchus is shorter, wider and steeper than the left.
const BRONCHUS_R: Pt[] = [[-2, 296], [-12, 308], [-22, 322], [-31, 336]];
const BRONCHUS_L: Pt[] = [[2, 296], [16, 304], [32, 314], [46, 328]];
const ESO: Pt[] = [[0, 212], [0, 250], [2, 290], [6, 330], [10, 370], [16, 410], [22, 428]];
const AORTA: Pt[] = [[4, 296], [2, 280], [6, 266], [20, 260], [34, 268], [34, 290], [28, 330], [20, 380], [14, 420], [11, 452], [9, 500], [8, 540], [7, 560]];
const IVC: Pt[] = [[-22, 380], [-18, 410], [-15, 450], [-13, 500], [-12, 540], [-12, 576]];
const SVC: Pt[] = [[-22, 302], [-23, 280], [-24, 256]];

function bronchialTree(start: Pt, dir: number, depth: number, len: number, seed: number): string[] {
  const out: string[] = [];
  const r = rng(seed);
  const grow = (p: Pt, a: number, d: number, l: number) => {
    if (d === 0) return;
    const q: Pt = [p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l];
    out.push(poly([p, q]));
    const spread = 0.42 + r() * 0.16;
    grow(q, a - spread, d - 1, l * (0.7 + r() * 0.08));
    grow(q, a + spread, d - 1, l * (0.7 + r() * 0.08));
  };
  grow(start, dir, depth, len);
  return out;
}

/* ───────────────────────── the parts ───────────────────────── */

const SK = skull();
const RB = ribs();

export const FIGURE: FigPart[] = [
  /* skeletal */
  { id: "skull", sys: "skeletal", z: 46, ctx: true, at: [44, 36], shape: { o: SK.o, d: SK.d!.slice(0, 1) } },
  { id: "jaw", sys: "skeletal", z: 46, ctx: true, at: [36, 164], shape: { d: SK.d!.slice(1) } },
  { id: "spine", sys: "skeletal", z: 6, ctx: true, at: [-24, 520], shape: spine() },
  { id: "sacrum", sys: "skeletal", z: 6, ctx: true, at: [0, 650], shape: sacrum() },
  { id: "ribs", sys: "skeletal", z: 45, ctx: true, mirror: true, at: [128, 392], shape: RB.front },
  { id: "ribsBack", sys: "skeletal", as: "ribs", z: 5, ctx: true, mirror: true, at: [100, 330], shape: RB.back },
  { id: "sternum", sys: "skeletal", z: 46, ctx: true, at: [0, 336], shape: { o: [STERNUM], d: [poly([[-14, 292], [14, 292]]), poly([[-10, 377], [10, 377]])] } },
  { id: "clavicle", sys: "skeletal", z: 46, ctx: true, mirror: true, at: [86, 252], shape: { o: [ribbon([[16, 253], [40, 247], [70, 251], [100, 253], [124, 249], [142, 253]], (t) => 9 + 2 * Math.cos(t * Math.PI * 2))] } },
  { id: "scapula", sys: "skeletal", z: 5, ctx: true, mirror: true, at: [116, 330], shape: { o: [P([[100, 250], [136, 250], [142, 262], [136, 276], [130, 300], [122, 340], [114, 372], [100, 360], [86, 330], [72, 290], [68, 262], [88, 256]])], d: [P([[118, 262], [126, 270], [122, 280]], false), P([[80, 270], [104, 262], [128, 258]], false)] } },
  { id: "humerus", sys: "skeletal", z: 7, ctx: true, mirror: true, at: [170, 420], shape: { o: [P(HUMERUS_R)], d: [P([[140, 274], [150, 266], [160, 270]], false)] } },
  { id: "radius", sys: "skeletal", z: 7, ctx: true, mirror: true, at: [202, 660], shape: { o: [ribbon([[187, 552], [196, 640], [202, 700], [208, 764]], (t) => 9 + 9 * t)] } },
  { id: "ulna", sys: "skeletal", z: 7, ctx: true, mirror: true, at: [176, 660], shape: { o: [ribbon([[166, 546], [174, 640], [180, 710], [186, 768]], (t) => 13 - 6 * t), ellipse(185, 769, 5, 4)] } },
  { id: "handBones", sys: "skeletal", z: 7, ctx: true, mirror: true, at: [200, 830], shape: hand() },
  { id: "pelvis", sys: "skeletal", z: 6, ctx: true, mirror: true, at: [112, 566], shape: pelvis() },
  { id: "femur", sys: "skeletal", z: 7, ctx: true, mirror: true, at: [112, 820], shape: { o: [P(FEMUR_R)], d: [circle(85, 671, 14)] } },
  { id: "patella", sys: "skeletal", z: 8, ctx: true, mirror: true, at: [88, 962], shape: { o: [ellipse(79, 966, 12, 15)] } },
  { id: "tibia", sys: "skeletal", z: 7, ctx: true, mirror: true, at: [68, 1160], shape: { o: [P(TIBIA_R)], d: [P([[56, 1010], [79, 1014], [100, 1010]], false)] } },
  { id: "fibula", sys: "skeletal", z: 7, ctx: true, mirror: true, at: [96, 1180], shape: { o: [ribbon([[104, 1022], [101, 1060], [97, 1150], [93, 1250], [90, 1330], [90, 1350]], (t) => 10.5 - 5 * Math.sin(Math.PI * t)), ellipse(104, 1024, 7, 6), ellipse(90, 1346, 6, 9)] } },
  { id: "footBones", sys: "skeletal", z: 7, ctx: true, mirror: true, at: [74, 1380], shape: foot() },

  /* muscular */
  { id: "face", sys: "muscular", z: 50, mirror: true, at: [52, 110], shape: joinShapes(mus([[42, 26], [12, 22]], [[34, 70], [14, 70]], 5, 0), mus([[52, 112], [58, 116]], [[44, 152], [48, 150]], 3, 2), mus([[50, 46], [60, 56]], [[54, 106]], 4, 2), { d: [ellipse(26, 89, 16, 11), ellipse(0, 154, 17, 9)] }) },
  { id: "scm", sys: "muscular", z: 50, mirror: true, at: [34, 214], shape: mus([[56, 150], [60, 160]], [[10, 250], [30, 252]], 5, 3) },
  { id: "trapezius", sys: "muscular", z: 49, mirror: true, at: [96, 240], shape: mus([[30, 168], [34, 210]], [[96, 246], [136, 252]], 5, 2) },
  { id: "deltoid", sys: "muscular", z: 51, mirror: true, at: [176, 300], shape: mus([[100, 248], [128, 248], [150, 254], [168, 268]], [[180, 395]], 9, 10) },
  { id: "pectoralis", sys: "muscular", z: 50, mirror: true, at: [80, 302], shape: mus([[96, 250], [60, 249], [24, 256], [16, 290], [17, 330], [22, 362], [44, 380]], [[150, 302], [152, 330]], 12, 3) },
  { id: "serratus", sys: "muscular", z: 49, mirror: true, at: [126, 400], shape: joinShapes(...[0, 1, 2, 3].map((k) => mus([[110 + 3 * k, 352 + 20 * k], [116 + 3 * k, 366 + 20 * k]], [[134, 330 + 16 * k]], 3, 1))) },
  { id: "latissimus", sys: "muscular", z: 48, mirror: true, at: [124, 470], shape: mus([[118, 470], [124, 520]], [[144, 318]], 3, 2) },
  { id: "rectus", sys: "muscular", z: 50, mirror: true, at: [30, 500], shape: rectus() },
  { id: "oblique", sys: "muscular", z: 49, mirror: true, at: [100, 500], shape: mus([[128, 360], [134, 400], [132, 440], [124, 480], [118, 540]], [[64, 400], [70, 460], [74, 520], [96, 586], [118, 594]], 8, 0) },
  { id: "biceps", sys: "muscular", z: 50, mirror: true, at: [168, 450], shape: joinShapes(mus([[146, 296], [154, 304]], [[178, 560]], 5, 14), mus([[170, 430], [186, 440]], [[180, 558]], 3, 2)) },
  { id: "triceps", sys: "muscular", z: 48, mirror: true, at: [152, 430], shape: mus([[146, 340], [148, 360]], [[160, 530]], 3, 4) },
  { id: "brachioradialis", sys: "muscular", z: 50, mirror: true, at: [206, 600], shape: mus([[190, 470], [196, 500]], [[211, 760]], 4, 6) },
  { id: "flexors", sys: "muscular", z: 50, mirror: true, at: [182, 650], shape: joinShapes(mus([[156, 552], [164, 560]], [[180, 760], [200, 765]], 7, 4), mus([[158, 545], [164, 552]], [[198, 640]], 3, 1)) },
  { id: "tfl", sys: "muscular", z: 50, mirror: true, at: [134, 720], shape: joinShapes(mus([[122, 604], [128, 610]], [[138, 700]], 3, 3), { o: [ribbon([[138, 700], [130, 800], [118, 900], [104, 996]], 8)] }) },
  { id: "sartorius", sys: "muscular", z: 52, mirror: true, at: [90, 760], shape: { o: [ribbon([[118, 604], [100, 680], [76, 780], [54, 900], [46, 1008], [54, 1040]], 14)], d: [ribbon([[118, 604], [100, 680], [76, 780], [54, 900], [46, 1008], [54, 1040]], 4)] } },
  { id: "quadriceps", sys: "muscular", z: 51, mirror: true, at: [112, 840], shape: joinShapes(mus([[100, 640], [108, 646]], [[78, 952]], 6, 12), mus([[128, 680], [136, 700]], [[95, 960]], 6, 14), mus([[62, 760], [70, 800]], [[64, 958]], 4, 10)) },
  { id: "adductors", sys: "muscular", z: 50, mirror: true, at: [40, 780], shape: joinShapes(mus([[12, 690], [20, 694]], [[62, 840]], 4, 4), mus([[24, 680], [40, 676]], [[72, 720]], 3, 1), { o: [ribbon([[8, 700], [16, 800], [30, 900], [44, 1010]], 10)] }) },
  { id: "iliopsoas", sys: "muscular", z: 49, mirror: true, at: [70, 680], shape: mus([[60, 640], [80, 636]], [[84, 712]], 3, 1) },
  { id: "tibialis", sys: "muscular", z: 50, mirror: true, at: [84, 1130], shape: joinShapes(mus([[88, 1030], [96, 1040]], [[58, 1335]], 4, 6), mus([[100, 1040], [104, 1060]], [[80, 1340]], 3, 3)) },
  { id: "fibularis", sys: "muscular", z: 50, mirror: true, at: [102, 1110], shape: mus([[104, 1036], [108, 1046]], [[90, 1300]], 3, 3) },
  { id: "calf", sys: "muscular", z: 49, mirror: true, at: [42, 1110], shape: joinShapes(mus([[46, 1000], [52, 996]], [[48, 1210]], 4, 10), mus([[38, 1100], [42, 1104]], [[46, 1270]], 2, 2)) },

  /* nervous */
  {
    id: "brain",
    sys: "nervous",
    z: 47,
    ctx: true,
    ov: true,
    at: [40, 40],
    shape: { o: [P(BRAIN_R), P(mx(BRAIN_R))], d: [...sulci(BRAIN_R, 3), ...sulci(mx(BRAIN_R), 7)] },
  },
  { id: "spinalCord", sys: "nervous", z: 8, at: [-6, 400], shape: { o: [ribbon([[0, 112], [0, 200], [0, 300], [0, 420], [0, 486], [0, 500]], (t) => (t > 0.95 ? 7 - (t - 0.95) * 100 : 7.5))], d: [-14, -9, -4, 4, 9, 14].map((x) => P([[x * 0.2, 500], [x * 0.6, 560], [x, 630]], false)) } },
  {
    id: "spinalNerves",
    sys: "nervous",
    z: 8,
    mirror: true,
    at: [28, 560],
    shape: {
      d: [
        ...[160, 176, 190, 204, 218, 230].map((y) => P([[4, y], [18, y + 6], [30, y + 14]], false)),
        ...Array.from({ length: 12 }, (_, i) => 246 + 19 * i).map((y) => P([[4, y], [16, y + 4], [24, y + 10]], false)),
        ...[476, 506, 536, 566, 596].map((y) => P([[6, y], [24, y + 10], [36, y + 22]], false)),
      ],
    },
  },
  { id: "eye", sys: "nervous", z: 48, ctx: true, ov: true, mirror: true, at: [36, 92], shape: { o: [circle(27, 90, 11)], d: [circle(27, 90, 5), circle(27, 90, 2)], k: [P([[22, 98], [12, 100], [3, 102]], false)] } },
  {
    id: "brachialPlexus",
    sys: "nervous",
    z: 40,
    mirror: true,
    at: [70, 252],
    shape: { k: [P([[12, 186], [40, 232], [80, 252], [120, 284], [138, 306]], false), P([[12, 210], [44, 240], [86, 258], [124, 288]], false), P([[12, 234], [52, 250], [96, 266], [130, 296]], false), P([[138, 304], [168, 300]], false)] },
  },
  { id: "median", sys: "nervous", z: 40, mirror: true, at: [188, 650], shape: { k: [P([[140, 310], [152, 420], [166, 540], [186, 640], [196, 765], [200, 820], [205, 860]], false)] } },
  { id: "ulnar", sys: "nervous", z: 40, mirror: true, at: [170, 650], shape: { k: [P([[138, 312], [148, 420], [155, 540], [168, 650], [180, 765], [181, 830]], false)] } },
  { id: "radial", sys: "nervous", z: 40, mirror: true, at: [208, 640], shape: { k: [P([[142, 308], [168, 420], [192, 530], [205, 650], [214, 765], [222, 806]], false), P([[146, 312], [170, 400], [184, 540], [204, 640]], false)] } },
  { id: "phrenic", sys: "nervous", z: 40, at: [-50, 330], shape: { k: [P([[-12, 190], [-26, 230], [-34, 270], [-46, 320], [-52, 352]], false), P([[12, 190], [26, 230], [36, 270], [66, 320], [82, 372]], false)] } },
  {
    id: "vagus",
    sys: "nervous",
    z: 41,
    at: [30, 220],
    shape: { k: [P([[-6, 125], [-30, 142], [-30, 200], [-26, 250], [-18, 300], [-8, 340], [4, 400], [16, 426], [30, 446], [50, 454]], false), P([[6, 125], [30, 142], [30, 200], [26, 250], [18, 300], [10, 340], [12, 400], [20, 428], [10, 456], [6, 470]], false)], d: [P([[30, 446], [40, 470], [44, 496]], false), P([[24, 440], [8, 460], [-6, 474]], false)] },
  },
  { id: "femoralNerve", sys: "nervous", z: 40, mirror: true, at: [86, 720], shape: { k: [P([[16, 486], [36, 540], [56, 600], [72, 650], [80, 676], [86, 720]], false), P([[80, 676], [74, 740], [60, 800], [48, 900], [44, 1000], [44, 1150], [48, 1330]], false)], d: [P([[82, 690], [96, 730], [104, 790]], false), P([[82, 690], [86, 760], [86, 840]], false)] } },
  { id: "sciatic", sys: "nervous", z: 4, mirror: true, at: [80, 860], shape: { k: [P([[28, 600], [50, 640], [64, 680], [74, 720], [78, 800], [77, 900], [76, 950]], false), P([[76, 950], [68, 1000], [58, 1100], [54, 1200], [50, 1340]], false), P([[76, 950], [96, 1010], [102, 1030], [90, 1060], [80, 1150], [70, 1330]], false)] } },
  { id: "obturator", sys: "nervous", z: 40, mirror: true, at: [46, 760], shape: { k: [P([[22, 540], [32, 600], [40, 650], [44, 694], [40, 760], [44, 830]], false)] } },

  /* endocrine */
  { id: "hypothalamus", sys: "endocrine", z: 60, at: [0, 92], shape: { s: [ellipse(0, 92, 5, 3)] } },
  { id: "pituitary", sys: "endocrine", z: 60, at: [0, 100], shape: { s: [circle(0, 100.5, 3.6)], d: [poly([[0, 95], [0, 97]])] } },
  { id: "pineal", sys: "endocrine", z: 60, at: [0, 82], shape: { s: [ellipse(0, 82, 2.4, 2)] } },
  { id: "thyroid", sys: "endocrine", z: 44, ov: true, at: [14, 218], shape: { o: [P([[2, 220], [8, 206], [16, 204], [22, 212], [23, 226], [19, 236], [11, 236], [4, 228], [-4, 228], [-11, 236], [-19, 236], [-23, 226], [-22, 212], [-16, 204], [-8, 206], [-2, 220]])] } },
  { id: "parathyroid", sys: "endocrine", z: 61, mirror: true, at: [20, 230], shape: { s: [ellipse(17, 210, 2.4, 2), ellipse(18, 230, 2.4, 2)] } },
  { id: "adrenal", sys: "endocrine", also: ["urinary"], z: 20, ov: true, at: [54, 420], shape: { o: [P([[-66, 432], [-58, 422], [-48, 426], [-44, 436], [-54, 440]]), P([[44, 418], [54, 410], [64, 416], [66, 428], [56, 430]])] } },

  /* cardiovascular */
  {
    id: "heart",
    sys: "cardiovascular",
    z: 30,
    ctx: true,
    ov: true,
    at: [44, 344],
    shape: {
      o: [P(HEART), P([[-34, 306], [-46, 298], [-50, 310], [-44, 322]]), P([[46, 306], [60, 300], [64, 312], [56, 320]])],
      d: [P(inset(HEART, 0.8, [6, 2])), P([[28, 296], [36, 320], [46, 346], [60, 370], [74, 380]], false), P([[-8, 298], [-30, 330], [-34, 360], [-20, 380]], false), P([[22, 296], [12, 330], [6, 384]], false)],
    },
  },
  {
    id: "aorta",
    sys: "cardiovascular",
    z: 12,
    ov: true,
    at: [36, 300],
    shape: {
      o: [ribbon(AORTA, (t) => (t < 0.12 ? 13 : t < 0.5 ? 11 : 9.5)), ribbon([[7, 556], [20, 580], [38, 602]], 7), ribbon([[7, 556], [-8, 580], [-36, 602]], 7)],
      k: [P([[8, 266], [-6, 252], [-16, 240]], false), P([[16, 262], [20, 230]], false), P([[26, 262], [40, 248], [60, 250]], false)],
    },
  },
  { id: "venaCava", sys: "cardiovascular", z: 11, ov: true, at: [-30, 280], shape: { h: [ribbon(SVC, 11), ribbon(IVC, 12), ribbon([[-24, 256], [-34, 248], [-42, 240]], 7), ribbon([[-24, 256], [0, 250], [24, 244], [42, 240]], 7), ribbon([[-12, 572], [-24, 588], [-40, 604]], 7), ribbon([[-12, 572], [6, 588], [30, 604]], 7)] } },
  { id: "pulmonary", sys: "cardiovascular", also: ["respiratory"], z: 13, at: [54, 284], shape: { o: [ribbon([[22, 296], [26, 284], [34, 276], [56, 282], [70, 292]], 10), ribbon([[30, 280], [10, 286], [-20, 290], [-40, 296]], 8)], h: [ribbon([[52, 316], [32, 312], [24, 310]], 6), ribbon([[-46, 316], [-30, 312], [-24, 310]], 6)] } },
  { id: "carotid", sys: "cardiovascular", z: 42, mirror: true, at: [26, 190], shape: { k: [P([[20, 240], [22, 210], [24, 190], [26, 150]], false), P([[24, 190], [34, 172], [42, 150]], false)] } },
  { id: "jugular", sys: "cardiovascular", z: 41, mirror: true, at: [44, 180], shape: { h: [ribbon([[42, 240], [40, 210], [38, 180], [40, 146]], 6)], d: [P([[46, 168], [50, 200], [54, 240]], false)] } },
  { id: "armArteries", sys: "cardiovascular", z: 40, mirror: true, at: [164, 470], shape: { k: [P([[60, 250], [100, 254], [130, 276], [142, 300], [152, 360], [160, 450], [172, 545]], false), P([[172, 545], [194, 620], [206, 700], [212, 765], [204, 830], [190, 836]], false), P([[172, 545], [172, 640], [178, 720], [184, 768], [190, 836]], false)] } },
  { id: "armVeins", sys: "cardiovascular", z: 39, mirror: true, at: [190, 420], shape: { h: [ribbon([[150, 268], [170, 300], [184, 400], [192, 540], [206, 640], [210, 760]], 5), ribbon([[134, 290], [150, 360], [158, 450], [162, 545], [170, 640], [176, 760]], 5), ribbon([[192, 540], [176, 552], [162, 560]], 4.5)] } },
  { id: "abdominalArteries", sys: "cardiovascular", z: 14, at: [26, 470], shape: { k: [P([[10, 462], [-14, 456], [-34, 452]], false), P([[10, 462], [40, 460], [70, 452], [110, 440]], false), P([[10, 478], [-8, 520], [-20, 560]], false), P([[9, 480], [-30, 482], [-48, 480]], false), P([[9, 480], [32, 476], [46, 474]], false), P([[8, 530], [24, 560], [40, 590]], false)] } },
  { id: "legArteries", sys: "cardiovascular", z: 40, mirror: true, at: [66, 800], shape: { k: [P([[38, 602], [56, 636], [72, 670], [68, 740], [60, 820], [54, 900], [62, 990]], false), P([[62, 990], [84, 1040], [80, 1150], [72, 1330], [68, 1372]], false), P([[62, 990], [52, 1060], [52, 1200], [52, 1336]], false)] } },
  { id: "legVeins", sys: "cardiovascular", z: 39, mirror: true, at: [42, 900], shape: { h: [ribbon([[48, 1336], [42, 1200], [38, 1100], [40, 1000], [36, 900], [40, 800], [52, 720], [62, 690]], 5), ribbon([[62, 690], [64, 740], [58, 820], [50, 900], [58, 990]], 6), ribbon([[30, 604], [48, 636], [64, 670], [62, 690]], 7)] } },
  { id: "portalVein", sys: "cardiovascular", also: ["digestive"], z: 26, at: [-40, 450], shape: { h: [ribbon([[-6, 478], [-20, 466], [-36, 452]], 8), ribbon([[120, 446], [80, 462], [40, 472], [-6, 478]], 5.5), ribbon([[-6, 560], [-8, 520], [-6, 478]], 6.5)] } },

  /* lymphatic */
  { id: "spleen", sys: "lymphatic", z: 22, ctx: true, ov: true, at: [152, 432], shape: { o: [P(SPLEEN)], d: [P([[128, 420], [134, 432], [130, 446]], false), P(inset(SPLEEN, 0.7, [2, 0]))] } },
  { id: "thymus", sys: "lymphatic", also: ["endocrine"], z: 33, at: [-14, 274], shape: { o: [P([[-2, 256], [-12, 260], [-18, 276], [-16, 292], [-4, 298]]), P([[2, 254], [12, 258], [20, 274], [18, 294], [4, 300]])] } },
  { id: "tonsils", sys: "lymphatic", z: 61, mirror: true, at: [12, 150], shape: { s: [ellipse(11, 150, 3, 5), ellipse(0, 120, 8, 3)] } },
  { id: "thoracicDuct", sys: "lymphatic", z: 15, at: [-4, 400], shape: { k: [P([[8, 488], [4, 460], [-2, 420], [-4, 380], [-2, 340], [6, 310], [14, 280], [24, 255], [34, 241], [40, 238]], false), P([[-30, 250], [-40, 240]], false)], s: [ellipse(8, 492, 5, 8)] } },
  {
    id: "lymphNodes",
    sys: "lymphatic",
    z: 62,
    mirror: true,
    at: [136, 316],
    shape: {
      s: [
        ...([[42, 175], [44, 190], [42, 205], [38, 220], [52, 244]] as Pt[]).map(([x, y]) => ellipse(x, y, 3, 2.2)),
        ...([[128, 300], [136, 310], [130, 322], [140, 330], [124, 334]] as Pt[]).map(([x, y]) => ellipse(x, y, 3.4, 2.6)),
        ...([[18, 290], [24, 312]] as Pt[]).map(([x, y]) => ellipse(x, y, 3, 2.4)),
        ...([[18, 470], [18, 500], [20, 530], [36, 590], [48, 620]] as Pt[]).map(([x, y]) => ellipse(x, y, 3, 2.4)),
        ...([[52, 672], [66, 680], [80, 674], [62, 700]] as Pt[]).map(([x, y]) => ellipse(x, y, 3.6, 2.6)),
        ellipse(162, 535, 3, 2.2),
        ellipse(62, 1000, 3, 2.2),
      ],
      d: [P([[80, 674], [100, 720], [110, 800], [100, 900], [80, 1000], [70, 1150], [60, 1330]], false), P([[136, 310], [160, 400], [170, 535], [186, 650], [198, 770]], false), P([[44, 190], [56, 150], [58, 120]], false)],
    },
  },
  { id: "abdominalNodes", sys: "lymphatic", z: 27, at: [-24, 560], shape: { s: ([[-10, 530], [6, 520], [22, 540], [-20, 560], [0, 566], [18, 572], [-6, 590]] as Pt[]).map(([x, y]) => ellipse(x, y, 3.4, 2.6)), d: [P([[-10, 530], [0, 566], [-6, 590]], false), P([[6, 520], [22, 540], [18, 572]], false)] } },

  /* respiratory */
  { id: "nose", sys: "respiratory", z: 59, at: [-12, 112], shape: { o: [P(sym([[0, 96], [6, 100], [12, 112], [12, 124], [8, 130], [0, 131]]))], d: [P([[3, 108], [9, 112], [10, 118]], false), M([[3, 108], [9, 112], [10, 118]]), P([[3, 118], [9, 122], [9, 127]], false), M([[3, 118], [9, 122], [9, 127]])] } },
  { id: "pharynx", sys: "respiratory", also: ["digestive"], z: 17, at: [-12, 176], shape: { o: [ribbon([[0, 106], [0, 140], [0, 170], [0, 196], [0, 214]], (t) => 17 - 6 * t)], d: [P([[0, 112], [0, 210]], false)] } },
  { id: "larynx", sys: "respiratory", z: 57, ov: true, at: [-16, 200], shape: { o: [P(sym([[0, 190], [10, 191], [16, 196], [15, 206], [10, 212], [0, 214]]))], d: [poly([[-8, 192], [0, 198], [8, 192]]), poly([[-10, 210], [10, 210]])] } },
  { id: "trachea", sys: "respiratory", z: 16, ov: true, at: [-16, 260], shape: { o: [ribbon(BRONCHUS_R, (t) => 9.5 - 2 * t), ribbon(BRONCHUS_L, (t) => 8.5 - 2 * t), ribbon([[0, 212], [0, 260], [0, 300]], 15)], d: [rungs([[0, 214], [0, 260], [0, 298]], 14, 6.5), rungs(BRONCHUS_R, 8, 6, 0.8), rungs(BRONCHUS_L, 7, 6, 0.8)] } },
  {
    id: "bronchialTree",
    sys: "respiratory",
    z: 17,
    at: [-74, 380],
    clip: "lungs",
    shape: { d: [...bronchialTree([-31, 336], 1.85, 6, 32, 5), ...bronchialTree([-28, 330], 2.6, 5, 26, 9), ...bronchialTree([46, 328], 1.25, 6, 32, 13), ...bronchialTree([42, 324], 0.45, 5, 26, 17)] },
  },
  { id: "lungRight", sys: "respiratory", z: 15, ctx: true, ov: true, at: [-120, 330], shape: { o: [P(LUNG_R)], d: [P([[-18, 330], [-60, 334], [-110, 338], [-131, 344]], false), P([[-128, 316], [-110, 344], [-90, 360], [-70, 356]], false), P(inset(LUNG_R, 0.75, [-6, 4]))] } },
  { id: "lungLeft", sys: "respiratory", z: 15, ctx: true, ov: true, at: [126, 340], shape: { o: [P(LUNG_L)], d: [P([[122, 314], [106, 346], [90, 372], [78, 376]], false), P(inset(LUNG_L, 0.75, [6, 4]))] } },
  { id: "diaphragm", sys: "respiratory", also: ["muscular"], z: 29, ov: true, at: [104, 392], shape: { k: [P([[-150, 452], [-128, 414], [-100, 380], [-62, 352], [-34, 360], [-12, 376], [0, 380], [20, 378], [44, 368], [62, 364], [86, 378], [112, 404], [134, 430], [150, 462]], false)] } },

  /* digestive */
  { id: "mouth", sys: "digestive", z: 59, at: [-20, 154], shape: { o: [ellipse(0, 152, 15, 6)], d: [P([[-10, 152], [0, 149], [10, 152]], false), P([[-8, 156], [0, 158], [8, 156]], false)] } },
  { id: "salivary", sys: "digestive", z: 59, mirror: true, at: [56, 132], shape: { o: [P([[52, 106], [60, 104], [62, 118], [58, 134], [52, 130], [50, 118]]), ellipse(36, 166, 8, 5, -20), ellipse(14, 160, 6, 3)], d: [P([[50, 118], [40, 124], [24, 132]], false)] } },
  { id: "esophagus", sys: "digestive", z: 18, ov: true, at: [-12, 340], shape: { o: [ribbon(ESO, 11)], d: [P(ESO, false)] } },
  { id: "stomach", sys: "digestive", z: 31, ctx: true, ov: true, at: [104, 470], shape: { o: [P(STOMACH)], d: [P(wobble([[30, 430], [50, 404], [80, 400], [98, 430], [100, 470], [90, 500], [64, 518], [34, 520], [8, 506]], 1.6, 6, 2), false), P(wobble([[42, 440], [70, 420], [88, 446], [86, 480], [66, 502], [36, 506], [16, 496]], 1.4, 5, 4), false), poly([[-16, 482], [-8, 474]])] } },
  { id: "liver", sys: "digestive", z: 33, ctx: true, ov: true, at: [-110, 420], shape: { o: [P(LIVER)], d: [P([[-6, 372], [-10, 400], [-14, 430]], false), P(inset(LIVER, 0.8, [-18, -6])), P(inset(LIVER, 0.6, [-28, -10]))] } },
  { id: "gallbladder", sys: "digestive", z: 34, ov: true, at: [-60, 484], shape: { o: [P([[-46, 450], [-40, 456], [-44, 470], [-52, 484], [-62, 488], [-68, 482], [-64, 468], [-54, 456]])], k: [P([[-44, 452], [-36, 448], [-30, 446]], false)] } },
  { id: "bileDucts", sys: "digestive", z: 35, at: [-24, 470], shape: { k: [P([[-36, 432], [-30, 440], [-30, 446]], false), P([[-24, 432], [-28, 440], [-30, 446]], false), P([[-30, 446], [-34, 470], [-42, 490], [-52, 500]], false)] } },
  { id: "pancreas", sys: "digestive", also: ["endocrine"], z: 24, ov: true, at: [84, 470], shape: { o: [P(PANCREAS)], d: [P([[-48, 500], [-20, 490], [20, 478], [60, 470], [110, 452]], false), P([[-30, 506], [-40, 508], [-52, 500]], false)] } },
  { id: "duodenum", sys: "digestive", z: 25, ov: true, at: [-74, 510], shape: { o: [ribbon([[-14, 480], [-34, 476], [-52, 478], [-62, 492], [-64, 516], [-60, 538], [-44, 548], [-20, 550], [4, 544], [18, 530], [22, 506]], 15)] } },
  { id: "smallIntestine", sys: "digestive", z: 36, ctx: true, ov: true, at: [40, 608], shape: { o: smallIntestine() } },
  { id: "colon", sys: "digestive", z: 37, ctx: true, ov: true, at: [124, 560], shape: colon() },
  { id: "appendix", sys: "digestive", also: ["lymphatic"], z: 37, ov: true, at: [-90, 660], shape: { o: [ribbon([[-90, 632], [-84, 646], [-80, 660], [-84, 670], [-90, 668]], 6)] } },
  { id: "rectum", sys: "digestive", z: 38, ov: true, at: [16, 704], shape: { o: [ribbon([[22, 650], [12, 664], [4, 682], [2, 700], [0, 716], [0, 730]], (t) => (t < 0.7 ? 18 + 6 * Math.sin(Math.PI * t) : 9))] } },

  /* urinary */
  (() => {
    const L = kidney(62, 472, -12, false);
    const R = kidney(-62, 487, 12, true);
    return { id: "kidneys", sys: "urinary", z: 19, ctx: true, ov: true, at: [84, 470], shape: { o: [L.outline, R.outline], d: [...L.detail, ...R.detail] } } as FigPart;
  })(),
  { id: "ureters", sys: "urinary", z: 19, ov: true, at: [44, 580], shape: { o: [ribbon([[42, 482], [40, 530], [38, 590], [40, 630], [30, 662], [18, 676]], 4.2), ribbon([[-42, 496], [-40, 540], [-38, 592], [-40, 632], [-30, 662], [-18, 676]], 4.2)] } },
  { id: "bladder", sys: "urinary", z: 39, ctx: true, ov: true, at: [32, 670], shape: { o: [P(sym([[0, 646], [18, 649], [28, 660], [30, 676], [22, 688], [8, 693], [0, 694]]))], d: [poly([[-16, 678], [16, 678], [0, 690]], true)] } },
  { id: "urethra", sys: "urinary", z: 39, at: [-12, 712], shape: { o: [ribbon([[0, 692], [0, 710], [0, 728]], 4)] } },

  /* reproductive */
  { id: "uterus", sys: "reproductive", sex: "female", z: 40, ov: true, at: [-24, 640], shape: { o: [P(sym([[0, 622], [12, 623], [20, 630], [18, 646], [10, 660], [6, 672], [0, 674]]))], d: [P(sym([[0, 630], [8, 632], [8, 646], [3, 660], [0, 662]]))] } },
  { id: "tubes", sys: "reproductive", sex: "female", z: 40, mirror: true, at: [44, 616], shape: { o: [ribbon([[18, 628], [30, 622], [44, 620], [54, 626]], 3.6)], d: [P([[54, 626], [60, 620]], false), P([[54, 626], [62, 628]], false), P([[54, 626], [58, 634]], false)] } },
  { id: "ovaries", sys: "reproductive", also: ["endocrine"], sex: "female", z: 41, mirror: true, at: [50, 640], shape: { o: [ellipse(48, 636, 8, 5, -20)] } },
  { id: "vagina", sys: "reproductive", sex: "female", z: 40, at: [14, 704], shape: { o: [ribbon([[0, 671], [1, 690], [0, 710], [0, 730]], (t) => 11 - 3 * t)], d: [P([[0, 676], [0.6, 692], [0, 726]], false)] } },
  { id: "testes", sys: "reproductive", also: ["endocrine"], sex: "male", z: 40, mirror: true, at: [24, 766], shape: { o: [ellipse(11, 764, 7, 11)], d: [P([[17, 756], [20, 766], [16, 776]], false), P(sym([[0, 744], [14, 747], [24, 757], [26, 772], [20, 785], [10, 791], [0, 789]]))] } },
  { id: "vasDeferens", sys: "reproductive", sex: "male", z: 40, mirror: true, at: [44, 652], shape: { k: [P([[14, 754], [18, 728], [30, 700], [48, 672], [54, 650], [44, 636], [28, 646], [18, 676], [8, 694]], false)] } },
  { id: "seminalVesicles", sys: "reproductive", sex: "male", z: 38, mirror: true, at: [26, 684], shape: { o: [P([[8, 682], [16, 672], [26, 670], [28, 678], [16, 688]])] } },
  { id: "prostate", sys: "reproductive", sex: "male", z: 41, at: [-20, 702], shape: { o: [P(sym([[0, 693], [10, 695], [12, 702], [8, 710], [0, 712]]))], d: [poly([[0, 694], [0, 712]])] } },

  /* integumentary */
  { id: "skin", sys: "integumentary", z: 2, at: [-188, 430], shape: {} },
  { id: "nails", sys: "integumentary", z: 63, mirror: true, at: [212, 908], shape: { s: [ellipse(212, 900, 2.6, 3.4), ellipse(200, 910, 2.6, 3.4), ellipse(189, 906, 2.6, 3.4), ellipse(179, 894, 2.4, 3.2), ellipse(234, 842, 2.4, 3), ellipse(46, 1400, 4, 3)] } },
];

export const FIGURE_BY_ID = new Map(FIGURE.map((p) => [p.id, p]));

/** Outline paths that other parts can clip to. */
export const CLIPS: Record<string, string[]> = {
  lungs: [P(LUNG_R), P(LUNG_L)],
};

/** The route a meal takes, mouth to anus, used by the digestion plate's animation. */
export const GUT_ROUTE: Pt[] = [
  [0, 152], [0, 175], [0, 212], [0, 250], [2, 290], [6, 330], [10, 370], [16, 410], [22, 428],
  [40, 420], [70, 410], [96, 440], [98, 480], [80, 508], [50, 518], [20, 508], [-6, 488], [-16, 480],
  [-34, 476], [-52, 478], [-62, 492], [-64, 516], [-60, 538], [-44, 548], [-20, 550], [4, 544], [18, 530], [22, 506],
  [40, 548], [80, 562], [40, 580], [-60, 590], [-40, 612], [60, 622], [40, 640], [-74, 640], [-92, 614],
  ...COLON_PATH.slice(1),
  [12, 664], [4, 682], [2, 700], [0, 716], [0, 730],
];
