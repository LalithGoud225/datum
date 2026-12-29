import { useState } from "react";
import { ckdStage, recentLab } from "../../lib/anatomy";
import { fmtShort, today } from "../../lib/dates";
import { useDatum } from "../../lib/store";
import { fmtNum } from "../../lib/units";
import { Sources } from "../../ui/kit";
import { href } from "../../ui/router";
import Figure from "../Figure";
import { pathPoints, reach, smooth, type Pt } from "../geom";
import { bp, kidneyStage, lab, water, type MineCtx } from "../personal";
import { Diagram, Numbers, pad, PlateShell, Section, Seg, type Step, Stepper, Tags, useDrawnSex, YourPart } from "../shared";

const S = (ids: string[]) => <Sources ids={ids} compact />;

/* ───────── Drawing: a right kidney cut lengthwise, seen from the front ───────── */

const OUTLINE =
  "M300 60C232 60 178 116 172 196C166 262 168 318 180 360C200 428 252 462 308 462C362 462 404 430 414 382C420 354 410 330 398 320C384 308 372 288 372 262C372 236 384 218 398 206C410 196 420 172 414 144C404 96 360 60 300 60Z";
const OUT = pathPoints(OUTLINE, 12);
const C: Pt = [322, 262];
const u = (deg: number): Pt => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
/** The point a fraction f of the way from the centre of the hollow to the kidney's edge, at an angle. */
const at = (deg: number, f: number): Pt => {
  const r = reach(OUT, C, deg) * f;
  const [x, y] = u(deg);
  return [C[0] + x * r, C[1] + y * r];
};
const add = (p: Pt, d: Pt, k: number): Pt => [p[0] + d[0] * k, p[1] + d[1] * k];
const P = (p: Pt) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
const line = (a: Pt, b: Pt) => `M${P(a)}L${P(b)}`;

/* Eight pyramids fan round the hollow at the notch, top of the kidney to bottom. */
const STEP = 236 / 7;
const ANGLES = Array.from({ length: 8 }, (_, k) => -62 - k * STEP);
const GAPS = ANGLES.slice(0, -1).map((a) => a - STEP / 2);
const HW = 13;
const UP_J: Pt = [296, 212];
const DOWN_J: Pt = [296, 312];

interface Pyramid {
  d: string;
  tip: Pt;
  cup: string;
  stem: string;
  stria: string;
  centre: Pt;
}

const PYRAMIDS: Pyramid[] = ANGLES.map((a, i) => {
  const tip = at(a, 0.41);
  const d = `M${P(at(a - 4.5, 0.46))}L${P(at(a - HW, 0.8))}Q${P(at(a, 0.87))} ${P(at(a + HW, 0.8))}L${P(at(a + 4.5, 0.46))}Q${P(at(a, 0.37))} ${P(at(a - 4.5, 0.46))}Z`;
  const dir = u(a);
  const cup = `M${P(add(tip, u(a - 72), 12))}Q${P(add(tip, dir, -27))} ${P(add(tip, u(a + 72), 12))}`;
  const stem = line(add(tip, dir, -12), i < 4 ? UP_J : DOWN_J);
  const stria = [-9, -4.5, 0, 4.5, 9].map((o) => line(at(a + o * 0.35, 0.49), at(a + o, 0.78))).join("");
  return { d, tip, cup, stem, stria, centre: at(a, 0.62) };
});

const COLUMNS = GAPS.map((_, k) => `M${P(at(ANGLES[k] - 4.5, 0.46))}L${P(at(ANGLES[k] - HW, 0.8))}L${P(at(ANGLES[k + 1] + HW, 0.8))}L${P(at(ANGLES[k + 1] + 4.5, 0.46))}Z`).join("");

const SINUS = smooth([at(-30, 1.3), at(-44, 0.62), ...[-56, -78, -100, -122, -146, -170, -190, -214, -238, -260, -282, -304].map((g) => at(g, 0.43)), at(-316, 0.62), at(-330, 1.3)]);
const MAJOR = `${line(UP_J, [328, 244])}${line(DOWN_J, [328, 282])}`;
const PELVIS = smooth([
  [306, 234],
  [336, 228],
  [364, 238],
  [386, 258],
  [400, 286],
  [406, 306],
  [394, 318],
  [372, 304],
  [340, 298],
  [308, 292],
  [294, 262],
]);
const URETER = smooth(
  [
    [400, 306],
    [420, 334],
    [434, 380],
    [442, 440],
    [446, 540],
  ],
  false,
);
const ADRENAL = "M236 78C250 40 300 18 348 30C374 36 392 52 396 70C372 64 348 62 320 64C290 66 262 72 236 78Z";

/* Vessels outside the kidney: the artery comes off the aorta and passes behind the vena cava. */
const AORTA = "M604 -10V540";
const CAVA = "M548 -10V540";
const ARTERY = smooth(
  [
    [604, 192],
    [540, 198],
    [460, 212],
    [384, 228],
  ],
  false,
);
const VEIN = smooth(
  [
    [376, 254],
    [440, 256],
    [500, 262],
    [548, 266],
  ],
  false,
);

/* Inside: segmental arteries fan out from the notch, run up between the pyramids (interlobar), arch over their bases (arcuate) and send twigs into the cortex. */
const HILUM: Pt = [384, 228];
const BRANCH: Pt = [356, 244];
const SPLIT: Pt[] = [
  [324, 222],
  [324, 222],
  [324, 222],
  [312, 262],
  [324, 300],
  [324, 300],
  [324, 300],
];
const ART_IN = {
  main: GAPS.map((g, k) => smooth([HILUM, BRANCH, SPLIT[k], at(g, 0.44), at(g, 0.81)], false)).join(""),
  arcs: ANGLES.map((a) => smooth([at(a - STEP / 2, 0.81), at(a - 7, 0.85), at(a + 7, 0.85), at(a + STEP / 2, 0.81)], false)).join(""),
  twigs: ANGLES.flatMap((a) => [-10, -3.5, 3.5, 10].map((o) => line(at(a + o, 0.86), at(a + o, 0.95)))).join(""),
};
const FLOW =
  PYRAMIDS.map((p, i) => `M${P(p.tip)}L${P(add(p.tip, u(ANGLES[i]), -12))}L${P(i < 4 ? UP_J : DOWN_J)}L${i < 4 ? "328 244" : "328 282"}L352 266`).join("") + "M352 266L398 300" + URETER.replace(/^M[\d.]+,[\d.]+/, "M400,306");

type KidId = "adrenal" | "capsule" | "cortex" | "medulla" | "column" | "papilla" | "minor" | "major" | "pelvis" | "ureter" | "artery" | "vein";
type KView = "parts" | "blood" | "urine";

const KEY: Array<{ id: KidId; name: string; text: string; tag: Pt; at: Pt }> = [
  { id: "adrenal", name: "Adrenal gland", text: "Sits on top of the kidney but is a separate gland. It makes adrenaline and cortisol, and aldosterone, which tells the kidney to hold on to salt.", tag: [222, 28], at: [298, 44] },
  { id: "capsule", name: "Capsule", text: "A tough, thin skin around the kidney, itself wrapped in a cushion of fat.", tag: [100, 100], at: at(-140, 1) },
  { id: "cortex", name: "Cortex", text: "The outer layer, where the filters of the kidney's 1.3 million or so nephrons sit.", tag: [100, 158], at: at(-152, 0.91) },
  { id: "medulla", name: "Medulla (pyramid)", text: "Cone-shaped pyramids packed with loops of tubule and collecting ducts. This is where urine is concentrated.", tag: [100, 216], at: PYRAMIDS[3].centre },
  { id: "column", name: "Renal column", text: "Strips of cortex reaching down between the pyramids, carrying blood vessels in and out.", tag: [100, 262], at: at(GAPS[3], 0.64) },
  { id: "papilla", name: "Papilla", text: "The tip of a pyramid, where urine drips out of the collecting ducts into a calyx.", tag: [100, 330], at: PYRAMIDS[4].tip },
  { id: "minor", name: "Minor calyx", text: "A cup that catches the urine from one papilla.", tag: [100, 404], at: add(PYRAMIDS[5].tip, u(ANGLES[5]), -11) },
  { id: "major", name: "Major calyx", text: "Where several minor calyces join, before opening into the pelvis.", tag: [250, 506], at: [312, 297] },
  { id: "pelvis", name: "Renal pelvis", text: "A funnel that gathers all the urine and narrows into the ureter.", tag: [362, 506], at: [350, 290] },
  { id: "ureter", name: "Ureter", text: "A muscular tube that squeezes urine down to the bladder in waves, which is why it still flows when you lie down.", tag: [492, 470], at: [444, 466] },
  { id: "artery", name: "Renal artery", text: "Comes straight off the aorta, so blood arrives at high pressure, which is what drives filtering.", tag: [492, 164], at: [492, 207] },
  { id: "vein", name: "Renal vein", text: "Carries the cleaned blood to the inferior vena cava and back to the heart.", tag: [492, 318], at: [492, 262] },
];
const KEY_BY_ID = new Map(KEY.map((k) => [k.id, k]));

function KidneyDrawing({ view, focus, onPick }: { view: KView; focus: KidId | null; onPick: (id: KidId) => void }) {
  const hl = (id: KidId) => (focus === id ? " is-hl" : "");
  const pick = (id: KidId) => ({ onClick: () => onPick(id) });
  return (
    <svg className={`dg dg-kidney is-${view}`} viewBox="0 0 640 540" role="img" aria-labelledby="kd-t kd-d">
      <title id="kd-t">A kidney cut in half lengthwise, with 12 numbered parts</title>
      <desc id="kd-d">An outer cortex surrounds eight cone-shaped pyramids of medulla, separated by renal columns. The tip of each pyramid drains into a cup-shaped minor calyx; these join into major calyces and the funnel-shaped renal pelvis, which narrows into the ureter. The renal artery, from the aorta, and the renal vein, to the vena cava, enter and leave at the notch on the inner side. The adrenal gland sits on top.</desc>
      <defs>
        <clipPath id="kd-clip">
          <path d={OUTLINE} />
        </clipPath>
      </defs>
      <path className="kd-fat" d={OUTLINE} transform="translate(300 262) scale(1.05) translate(-300 -262)" />
      <path className={`kd-adrenal${hl("adrenal")}`} d={ADRENAL} {...pick("adrenal")} />

      {/* vessels outside: artery and aorta merge, then the vena cava and vein over them */}
      <g className={`kd-v kd-rich${hl("artery")}`}>
        <path className="kd-o" d={AORTA} style={{ strokeWidth: 33 }} />
        <path className="kd-o kd-sel" d={ARTERY} style={{ strokeWidth: 17 }} />
        <path className="kd-i" d={AORTA} style={{ strokeWidth: 30 }} />
        <path className="kd-i" d={ARTERY} style={{ strokeWidth: 14 }} />
      </g>
      <g className={`kd-v kd-poor${hl("vein")}`}>
        <path className="kd-o" d={CAVA} style={{ strokeWidth: 37 }} />
        <path className="kd-o kd-sel" d={VEIN} style={{ strokeWidth: 21 }} />
        <path className="kd-i" d={CAVA} style={{ strokeWidth: 34 }} />
        <path className="kd-i" d={VEIN} style={{ strokeWidth: 18 }} />
      </g>
      <text className="kd-vlab" transform="translate(553 500) rotate(-90)">
        VENA CAVA
      </text>
      <text className="kd-vlab" transform="translate(609 500) rotate(-90)">
        AORTA
      </text>

      <path className={`kd-cortex${hl("cortex")}`} d={OUTLINE} {...pick("cortex")} />
      <g clipPath="url(#kd-clip)">
        <path className={`kd-column${hl("column")}`} d={COLUMNS} />
        {PYRAMIDS.map((p) => (
          <path key={p.d} className={`kd-pyr${hl("medulla")}`} d={p.d} {...pick("medulla")} />
        ))}
        <path className="kd-stria" d={PYRAMIDS.map((p) => p.stria).join("")} />
        <path className="kd-sinus" d={SINUS} />
        <g className="kd-art">
          <path className="kd-art-o" d={ART_IN.main} />
          <path className="kd-art-o" d={ART_IN.arcs} />
          <path className="kd-art-i" d={ART_IN.main} />
          <path className="kd-art-i is-arc" d={ART_IN.arcs} />
          <path className="kd-art-i is-twig" d={ART_IN.twigs} />
        </g>
      </g>
      {PYRAMIDS.map((p) => (
        <circle key={`pa${p.d}`} className={`kd-papilla${hl("papilla")}`} cx={p.tip[0]} cy={p.tip[1]} r={3.2} />
      ))}

      {/* the collecting system, drawn twice so its parts share one outline */}
      <g className="kd-urine">
        <g className="kd-uo">
          <path className={`kd-cup${hl("minor")}`} d={PYRAMIDS.map((p) => p.cup).join("")} />
          <path className={`kd-stem${hl("minor")}`} d={PYRAMIDS.map((p) => p.stem).join("")} />
          <path className={`kd-major${hl("major")}`} d={MAJOR} />
          <path className={`kd-ureter${hl("ureter")}`} d={URETER} />
          <path className={`kd-pelvis${hl("pelvis")}`} d={PELVIS} />
        </g>
        <g className="kd-ui">
          <path className="kd-cup" d={PYRAMIDS.map((p) => p.cup).join("")} {...pick("minor")} />
          <path className="kd-stem" d={PYRAMIDS.map((p) => p.stem).join("")} {...pick("minor")} />
          <path className="kd-major" d={MAJOR} {...pick("major")} />
          <path className="kd-ureter" d={URETER} {...pick("ureter")} />
          <path className="kd-pelvis" d={PELVIS} {...pick("pelvis")} />
        </g>
        <path className="kd-flow" d={FLOW} />
      </g>

      <path className={`kd-capsule${hl("capsule")}`} d={OUTLINE} />
      <g className="kd-hit">
        <path d={OUTLINE} {...pick("capsule")} />
        <path d={ARTERY} style={{ strokeWidth: 22 }} {...pick("artery")} />
        <path d={VEIN} style={{ strokeWidth: 26 }} {...pick("vein")} />
      </g>
      <Tags items={KEY} sel={focus} className="kd-tags" onPick={onPick} />
    </svg>
  );
}

const VIEW_TEXT: Record<KView, [string, string]> = {
  parts: ["Parts of the kidney", "Blood comes in at the notch, is filtered in the cortex, and the filtrate is concentrated in the pyramids. Urine leaves the other way, through the calyces and pelvis into the ureter."],
  blood: ["Blood in", "The renal artery splits into branches that run between the pyramids and then arch along their bases. From these, tiny arterioles feed each filter."],
  urine: ["Urine out", "Urine drips from the tip of each pyramid into a cup-shaped calyx. The calyces join into the funnel-shaped pelvis, which drains into the ureter and down to the bladder."],
};

/* ───────── The nephron ───────── */

const NEPHRON = {
  glom: "M200 52A40 40 0 1 1 199.9 52",
  pct: "M200 132C196 160 150 152 140 128C130 104 94 110 90 136C86 162 118 178 140 172C160 166 170 182 160 204C154 218 150 232 150 250",
  loop: "M150 250V382C150 420 196 420 196 382V250",
  dct: "M196 250V214C196 180 228 162 252 150C278 138 284 112 304 104C328 94 344 118 366 122C386 126 398 110 414 112",
  cd: "M422 20V428",
};
const NEPHRON_ROUTE: Record<string, Pt> = {
  glom: [200, 92],
  pct: [104, 150],
  loop: [173, 410],
  dct: [304, 104],
  cd: [422, 420],
};

interface NStep extends Step {
  seg: keyof typeof NEPHRON;
}

const NSTEPS: NStep[] = [
  {
    key: "glom",
    seg: "glom",
    name: "Filter",
    title: "Glomerulus: the filter",
    body: <p>A knot of capillaries sits in a cup called Bowman's capsule. Blood pressure pushes water and small molecules, salts, glucose and urea, out through the capillary walls into the cup. Blood cells and most proteins are too big to pass.</p>,
    meta: [["Filtered a day", <>About 180 litres {S(["openstaxUrine"])}</>]],
  },
  {
    key: "pct",
    seg: "pct",
    name: "Proximal tubule",
    title: "Proximal tubule: take back the useful",
    body: <p>The first, twisting part of the tubule takes back most of the water and salt, and normally all of the glucose and amino acids, into the surrounding capillaries.</p>,
  },
  {
    key: "loop",
    seg: "loop",
    name: "Loop of Henle",
    title: "Loop of Henle: build the salt gradient",
    body: <p>The loop dips deep into the medulla and back. Water leaves the descending limb; salt is pumped out of the ascending limb. Together they make the medulla very salty, which later lets the kidney pull extra water out of the urine.</p>,
  },
  {
    key: "dct",
    seg: "dct",
    name: "Distal tubule",
    title: "Distal tubule: fine-tune",
    body: <p>Back in the cortex, the tubule passes right beside its own filter and adjusts salt, potassium and acid under the control of hormones such as aldosterone.</p>,
  },
  {
    key: "cd",
    seg: "cd",
    name: "Collecting duct",
    title: "Collecting duct: decide how much water to keep",
    body: <p>Many nephrons drain into one collecting duct running down through the salty medulla. Antidiuretic hormone sets how leaky it is to water: more is kept when you are short of water, less when you have drunk plenty. What is left is urine.</p>,
    meta: [
      ["Returned to the blood", <>About 99% of the filtrate {S(["openstaxUrine"])}</>],
      ["Urine a day", <>About 1–2 litres {S(["openstaxUrine"])}</>],
    ],
  },
];

function Nephron({ step }: { step: NStep }) {
  const order = NSTEPS.map((s) => s.seg);
  const at = order.indexOf(step.seg);
  const p = NEPHRON_ROUTE[step.seg];
  const cls = (seg: keyof typeof NEPHRON) => `nf-seg${seg === step.seg ? " is-on" : order.indexOf(seg) < at ? " is-past" : ""}`;
  return (
    <svg className="dg dg-nephron" viewBox="0 0 520 440" role="img" aria-label={`A nephron, at step ${at + 1}: ${step.title}`}>
      <defs>
        <linearGradient id="nf-salt" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="nf-s0" />
          <stop offset="1" className="nf-s1" />
        </linearGradient>
      </defs>
      <rect className="nf-cortex" x={0} y={0} width={520} height={196} />
      <rect className="nf-medulla" x={0} y={196} width={520} height={244} fill="url(#nf-salt)" />
      <text className="nf-zone" x={506} y={24} textAnchor="end">
        CORTEX
      </text>
      <text className="nf-zone" x={506} y={220} textAnchor="end">
        MEDULLA
      </text>
      <text className="nf-zone nf-salt" x={24} y={424}>
        SALTIER ↓
      </text>
      <path className="nf-art" d="M150 14C170 30 184 44 192 54" />
      <path className="nf-art is-out" d="M208 54C218 40 232 28 250 14" />
      {(["o", "i"] as const).map((k) => (
        <g key={k} className={`nf-tube nf-${k}`}>
          {(["pct", "loop", "dct", "cd"] as const).map((seg) => (
            <path key={seg} className={cls(seg)} d={NEPHRON[seg]} />
          ))}
        </g>
      ))}
      <path className="nf-join" d="M520 74C490 78 452 84 428 96M520 140C490 146 452 158 428 170" />
      <circle className={`nf-capsule ${cls("glom")}`} cx={200} cy={92} r={40} />
      <g className="nf-glom">
        {[
          [186, 84],
          [204, 78],
          [214, 96],
          [196, 104],
          [186, 98],
          [202, 92],
        ].map(([x, y]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r={11} />
        ))}
      </g>
      <g className="nf-lab">
        <text x={252} y={66}>GLOMERULUS</text>
        <text x={24} y={84}>PROXIMAL</text>
        <text x={24} y={100}>TUBULE</text>
        <text x={208} y={344}>LOOP OF HENLE</text>
        <text x={286} y={146}>DISTAL TUBULE</text>
        <text x={408} y={330} textAnchor="end">COLLECTING</text>
        <text x={408} y={346} textAnchor="end">DUCT</text>
      </g>
      <g className="nf-drop" style={{ transform: `translate(${p[0]}px, ${p[1]}px)` }}>
        <circle r={12} className="gb-halo" />
        <circle r={6} className="gb-dot" />
      </g>
    </svg>
  );
}

/* ───────── eGFR scale ───────── */

const STAGES: Array<[string, number, number]> = [
  ["G5", 0, 15],
  ["G4", 15, 30],
  ["G3b", 30, 45],
  ["G3a", 45, 60],
  ["G2", 60, 90],
  ["G1", 90, 130],
];

function EgfrScale({ value }: { value: number | null }) {
  const max = 130;
  const pct = (v: number) => `${(Math.min(v, max) / max) * 100}%`;
  return (
    <div className="gauge egfr" role="img" aria-label={`Kidney function stages by eGFR, from G5 below 15 to G1 at 90 or more${value !== null ? `; your latest eGFR is ${value}` : ""}`}>
      <div className="egfr-k" aria-hidden="true">
        {STAGES.map(([k, a, b]) => (
          <span key={k} style={{ left: pct(a), width: `calc(${pct(b)} - ${pct(a)})` }}>
            {k}
          </span>
        ))}
      </div>
      <div className="gauge-bar egfr-bar" aria-hidden="true">
        {STAGES.map(([k, a, b]) => (
          <i key={k} className={`eg-${k}`} style={{ width: `calc(${pct(b)} - ${pct(a)})` }} />
        ))}
        {value !== null && <b className="g-mark" style={{ left: pct(value) }} />}
      </div>
      <div className="gauge-t" aria-hidden="true">
        {[0, 15, 30, 45, 60, 90, 130].map((t) => (
          <span key={t} style={{ left: pct(t) }}>
            {t === 130 ? "" : t}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ───────── Plate ───────── */

export default function Kidney() {
  const state = useDatum();
  const asOf = today();
  const [sex] = useDrawnSex();
  const [view, setView] = useState<KView>("parts");
  const [sel, setSel] = useState<KidId | null>(null);
  const [hover, setHover] = useState<KidId | null>(null);
  const [at, setAt] = useState(0);
  const focus = hover ?? sel;
  const info = sel ? KEY_BY_ID.get(sel) : undefined;
  const pick = (id: KidId) => setSel(sel === id ? null : id);
  const c: MineCtx = { state, asOf };
  const egfr = recentLab(state, "egfr", asOf);
  const stage = egfr ? ckdStage(egfr.value) : null;
  const mine = [kidneyStage(c), lab(c, "creatinine"), bp(c), water(c)].filter((x): x is NonNullable<typeof x> => !!x);

  return (
    <PlateShell
      id="kidney"
      title={
        <>
          The kidneys, <em>the body's filters</em>
        </>
      }
      lead={
        <>
          Two fist-sized organs at the back of the belly, either side of the spine. Together they filter about 180 litres of fluid a day, return 99% of it, and turn the rest into urine, keeping your water, salts and acid in balance. {S(["openstaxUrine"])}
        </>
      }
    >
      <Section label="Structure" title={<>Cortex, pyramids, <em>pelvis</em></>} lead="Cut lengthwise, a kidney shows three zones: an outer cortex, a ring of cone-shaped pyramids, and a hollow at the notch that funnels urine out.">
        <div className="plate-grid">
          <Diagram
            title="Lengthwise section"
            tools={
              <Seg
                label="Show"
                value={view}
                options={[
                  ["parts", "Parts"],
                  ["blood", "Blood in"],
                  ["urine", "Urine out"],
                ]}
                onChange={(v) => (setView(v), setSel(null))}
              />
            }
            caption="A right kidney seen from the front, so its notch faces the middle of the body. Tap a part or a number."
          >
            <KidneyDrawing view={view} focus={focus} onPick={pick} />
          </Diagram>
          <div className="plate-side">
            <h3 className="plate-h3">{info ? info.name : VIEW_TEXT[view][0]}</h3>
            <p className="plate-p">{info ? info.text : VIEW_TEXT[view][1]}</p>
            <ol className="key-list">
              {KEY.map((k, i) => (
                <li key={k.id}>
                  <button type="button" aria-pressed={sel === k.id} onClick={() => pick(k.id)} onPointerEnter={() => setHover(k.id)} onPointerLeave={() => setHover(null)} onFocus={() => setHover(k.id)} onBlur={() => setHover(null)}>
                    <span className="kl-n">{pad(i + 1)}</span>
                    <span>{k.name}</span>
                  </button>
                </li>
              ))}
            </ol>
            <div className="plate-inplace">
              <p className="cell-k">Where they sit</p>
              <Figure sys="urinary" box={[-150, 360, 300, 330]} sex={sex} compact height={[200, 200]} title="The kidneys at the back of the belly, with the ureters running down to the bladder" partClass={(id) => (id === "kidneys" ? "is-sel" : undefined)} />
              <p className="plate-note">High at the back of the belly, partly behind the lower ribs. The right one sits a little lower, under the liver.</p>
            </div>
          </div>
        </div>
        <Numbers
          items={[
            { k: "Filtered a day", v: "~180 L", note: "Your whole blood plasma, many times over.", src: ["openstaxUrine"] },
            { k: "Returned", v: "~99%", note: "Almost everything filtered is taken back.", src: ["openstaxUrine"] },
            { k: "Urine a day", v: "1–2 L", note: "Less when you are short of water.", src: ["openstaxUrine"] },
            { k: "Nephrons", v: "~1.3 million", note: "In each kidney.", src: ["openstaxKidney"] },
          ]}
        />
      </Section>

      <Section tone="alt" label="The nephron" title={<>A million <em>tiny filters</em>, twice</>} lead={<>Each kidney is made of about 1.3 million nephrons, each a filter attached to a long, folded tube. Follow the filtrate through one. {S(["openstaxKidney"])}</>}>
        <div className="plate-grid journey">
          <div className="journey-fig hx-frame">
            <Nephron step={NSTEPS[at]} />
          </div>
          <Stepper steps={NSTEPS} at={at} onAt={setAt} label="Steps through the nephron" playable />
        </div>
      </Section>

      <Section label="Your kidneys" title={<>What your data <em>says</em></>} lead="Kidney trouble rarely causes symptoms until late, so it is found with blood and urine tests. The key number is eGFR, an estimate of how much blood your kidneys filter each minute.">
        <div className="plate-grid plate-grid-even">
          <div className="panel quiet">
            <p className="cell-k">eGFR, mL a minute per 1.73 m²</p>
            {egfr && stage ? (
              <>
                <p className="num">{fmtNum(egfr.value)}</p>
                <p className="plate-p">
                  Stage {stage.stage}: {stage.label.toLowerCase()}. Tested {fmtShort(egfr.date)}.
                  {stage.stage === "G1" || stage.stage === "G2" ? " Stages G1 and G2 count as kidney disease only with other signs of damage, such as protein in the urine." : ""}
                </p>
              </>
            ) : (
              <p className="muted plate-empty">
                Add an eGFR result on the{" "}
                <a className="link" href={href("/body#labs")}>
                  Body page
                </a>{" "}
                to see your stage.
              </p>
            )}
            <EgfrScale value={egfr ? egfr.value : null} />
            <p className="plate-note">Stages from {S(["kdigo2024"])}</p>
          </div>
          <YourPart items={mine} empty="Add kidney blood tests, blood pressure readings or water in your check-ins to see them here." />
        </div>
      </Section>

      <Section tone="alt" label="Look after them" title={<>Pressure, water, <em>care with pills</em></>}>
        <ol className="steps care-steps">
          <li>
            <span>
              <b>Keep your blood pressure down.</b> High pressure damages the kidneys' filters over years. Below 120/80 is normal. {S(["aha2025"])}
            </span>
          </li>
          <li>
            <span>
              <b>Drink enough water:</b> about 2 litres a day for women and 2.5 for men, counting food. {S(["efsa2010"])}
            </span>
          </li>
          <li>
            <span>
              <b>Get tested if you are at risk.</b> High blood pressure, diabetes and a family history of kidney disease are reasons to ask for an eGFR and a urine test. Stages are defined by {S(["kdigo2024"])}
            </span>
          </li>
          <li>
            <span>
              <b>See a doctor</b> about blood in your urine, swollen ankles or eyelids, or passing much more or less urine than usual.
            </span>
          </li>
        </ol>
      </Section>
    </PlateShell>
  );
}
