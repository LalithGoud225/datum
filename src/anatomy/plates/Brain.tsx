import { useState } from "react";
import { addDays, fmtShort, today } from "../../lib/dates";
import { useDatum } from "../../lib/store";
import type { DatumState, ISODate } from "../../lib/types";
import { Sources } from "../../ui/kit";
import { href } from "../../ui/router";
import Figure from "../Figure";
import { poly, smooth, type Pt } from "../geom";
import { mood, screens, sleep, stress, study, type MineCtx } from "../personal";
import { Diagram, Numbers, PlateShell, Section, Seg, Stepper, Tags, YourPart, pad, useDrawnSex, type Step } from "../shared";

const S = (ids: string[]) => <Sources ids={ids} compact />;

/* ───────── Outside: the left side of the brain, front to the left ───────── */

const CEREBRUM = smooth([
  [92, 236],
  [104, 178],
  [140, 118],
  [196, 76],
  [264, 54],
  [340, 48],
  [414, 58],
  [478, 86],
  [528, 128],
  [560, 182],
  [572, 240],
  [560, 286],
  [524, 312],
  [470, 322],
  [430, 334],
  [380, 352],
  [318, 360],
  [262, 352],
  [216, 334],
  [190, 310],
  [180, 290],
  [186, 272],
  [160, 268],
  [124, 266],
  [100, 254],
]);

/** The central groove, top to bottom, and the lateral groove, front to back. */
const CS: Pt[] = [
  [346, 40],
  [340, 54],
  [320, 96],
  [302, 140],
  [290, 186],
  [284, 242],
];
const LF: Pt[] = [
  [186, 272],
  [232, 258],
  [284, 242],
  [334, 230],
  [378, 212],
];
const PO: Pt[] = [
  [508, 40],
  [504, 104],
  [484, 226],
  [470, 330],
];

const LOBES = {
  frontal: poly([[-10, -10], [346, -10], ...CS, [232, 258], [186, 272], [150, 300], [-10, 300]], true),
  parietal: poly([[346, -10], [508, -10], [508, 40], [504, 104], [484, 226], [378, 212], [334, 230], [284, 242], ...[...CS].reverse().slice(1)], true),
  temporal: poly([[150, 300], ...LF, [484, 226], [470, 330], [470, 420], [-10, 420], [-10, 300]], true),
  occipital: poly([[508, -10], [650, -10], [650, 420], [470, 420], [470, 330], [484, 226], [504, 104], [508, 40]], true),
};
const MOTOR = poly([...CS.slice(1), ...CS.slice(1).map(([x, y]) => [x - 26, y + 3] as Pt).reverse()], true);
const SENSORY = poly([...CS.slice(1), ...CS.slice(1).map(([x, y], i, a) => [x + 26, y - (i === a.length - 1 ? 8 : 3)] as Pt).reverse()], true);
const BROCA = "M206 236C206 222 222 214 238 216C254 218 262 228 258 240C254 250 238 252 224 250C212 248 206 244 206 236Z";
const HIPPO = smooth([
  [276, 300],
  [300, 292],
  [336, 290],
  [372, 286],
  [398, 278],
  [404, 290],
  [380, 300],
  [338, 306],
  [300, 310],
  [280, 312],
]);
const SULCI = [
  [[312, 58], [292, 104], [274, 150], [262, 196], [258, 236]],
  [[374, 58], [354, 104], [336, 148], [324, 194], [320, 226]],
  [[290, 104], [240, 98], [190, 106], [146, 130]],
  [[272, 168], [226, 164], [180, 176], [134, 198]],
  [[118, 214], [148, 224]],
  [[336, 150], [390, 132], [444, 140], [490, 166]],
  [[214, 300], [266, 284], [326, 268], [386, 252], [440, 256]],
  [[244, 334], [300, 324], [362, 314], [420, 306]],
  [[522, 150], [546, 200]],
  [[504, 262], [548, 272]],
  [[420, 82], [452, 106]],
  [[400, 186], [444, 196]],
  [[200, 140], [232, 150]],
].map((p) => smooth(p as unknown as Pt[], false));

const CEREBELLUM_SIDE = smooth([
  [404, 330],
  [440, 312],
  [494, 306],
  [544, 316],
  [570, 346],
  [556, 382],
  [500, 400],
  [440, 394],
  [408, 370],
]);
const FOLIA = [0, 1, 2, 3, 4, 5, 6].map((k) => {
  const y = 322 + k * 11;
  return smooth(
    [
      [404, y - 4],
      [486, y + 7],
      [572, y - 2],
    ],
    false,
  );
});
const BRAINSTEM_SIDE = smooth([
  [366, 318],
  [394, 316],
  [420, 322],
  [424, 356],
  [414, 400],
  [406, 476],
  [378, 476],
  [372, 404],
  [354, 380],
  [348, 348],
]);

/* ───────── Inside: the right half seen from the cut face, front to the left ───────── */

const MEDIAL = smooth([
  [92, 236],
  [104, 178],
  [140, 118],
  [196, 76],
  [264, 54],
  [340, 48],
  [414, 58],
  [478, 86],
  [528, 128],
  [560, 182],
  [572, 240],
  [562, 280],
  [528, 298],
  [476, 300],
  [430, 292],
  [404, 270],
  [372, 256],
  [336, 256],
  [312, 276],
  [282, 290],
  [248, 292],
  [210, 280],
  [160, 270],
  [120, 264],
  [100, 252],
]);
const MEDIAL_SULCI = [
  [[178, 226], [184, 170], [230, 124], [310, 106], [394, 112], [450, 140], [468, 170]],
  [[506, 96], [492, 150], [468, 204]],
  [[468, 204], [514, 230], [566, 240]],
  [[136, 172], [168, 150]],
  [[250, 80], [300, 90]],
  [[380, 72], [420, 92]],
  [[520, 160], [546, 196]],
  [[150, 236], [180, 250]],
].map((p) => smooth(p as unknown as Pt[], false));
const CC = smooth(
  [
    [250, 236],
    [218, 222],
    [212, 196],
    [236, 172],
    [292, 158],
    [352, 156],
    [404, 166],
    [432, 188],
    [428, 210],
  ],
  false,
);
const FORNIX = smooth(
  [
    [424, 212],
    [392, 214],
    [350, 210],
    [314, 220],
    [298, 244],
    [294, 262],
  ],
  false,
);
const HYPO = smooth([
  [286, 252],
  [308, 250],
  [318, 264],
  [308, 284],
  [286, 286],
  [274, 268],
]);
const MIDBRAIN = smooth([
  [318, 262],
  [350, 256],
  [380, 262],
  [392, 288],
  [362, 302],
  [326, 302],
]);
const PONS = smooth([
  [320, 302],
  [362, 300],
  [392, 296],
  [400, 330],
  [390, 354],
  [342, 360],
  [308, 334],
]);
const MEDULLA = smooth([
  [342, 358],
  [390, 354],
  [398, 384],
  [392, 410],
  [358, 412],
  [346, 386],
]);
const CORD = "M358 410L392 408L394 486L362 486Z";
const CEREBELLUM_IN = smooth([
  [412, 316],
  [444, 300],
  [500, 298],
  [548, 314],
  [572, 346],
  [558, 384],
  [502, 404],
  [440, 396],
  [412, 372],
]);

function arbor(): string {
  const out: string[] = [];
  const grow = (x: number, y: number, a: number, len: number, depth: number) => {
    const x2 = x + Math.cos(a) * len;
    const y2 = y + Math.sin(a) * len;
    out.push(`M${x.toFixed(1)} ${y.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`);
    if (!depth) return;
    grow(x2, y2, a - 0.42, len * 0.64, depth - 1);
    grow(x2, y2, a + 0.42, len * 0.64, depth - 1);
  };
  for (const a of [-1.05, -0.5, 0.05, 0.6, 1.1]) grow(426, 348, a, 46, 3);
  return out.join("");
}
const ARBOR = arbor();

/* ───────── Keys ───────── */

type BView = "outside" | "inside";
type BrainId =
  | "frontal"
  | "motor"
  | "sensory"
  | "parietal"
  | "occipital"
  | "temporal"
  | "broca"
  | "hippocampus"
  | "cerebellum"
  | "brainstem"
  | "cc"
  | "thalamus"
  | "hypothalamus"
  | "pituitary"
  | "pineal"
  | "midbrain"
  | "pons"
  | "medulla";

interface KeyItem {
  id: BrainId;
  name: string;
  text: string;
  tag: Pt;
  at: Pt;
}

const OUTSIDE: KeyItem[] = [
  { id: "frontal", name: "Frontal lobe", text: "Planning, decisions, attention and self-control. Its back edge holds the strip that controls movement.", tag: [56, 150], at: [168, 168] },
  { id: "motor", name: "Motor cortex", text: "The strip just in front of the central groove. It sends the signals for movements you choose to make; each part of the body has its own patch, and each side of the brain moves the opposite side of the body.", tag: [250, 22], at: [306, 98] },
  { id: "sensory", name: "Sensory cortex", text: "The strip just behind the central groove. It receives touch, pain, temperature and the position of your body.", tag: [404, 22], at: [334, 98] },
  { id: "parietal", name: "Parietal lobe", text: "Brings the senses together and works out where things are, including the parts of your own body.", tag: [570, 64], at: [432, 150] },
  { id: "occipital", name: "Occipital lobe", text: "At the back: the visual cortex, where signals from the eyes are turned into what you see.", tag: [614, 210], at: [540, 236] },
  { id: "temporal", name: "Temporal lobe", text: "Hearing, understanding words, recognising faces and, with the hippocampus inside it, forming memories.", tag: [150, 400], at: [252, 322] },
  { id: "broca", name: "Broca's area", text: "Part of the frontal lobe, usually only on the left side, that is needed to produce speech.", tag: [56, 250], at: [214, 236] },
  { id: "hippocampus", name: "Hippocampus (deep inside)", text: "Curled deep inside the temporal lobe, so it is drawn dashed. It is needed to form new memories, and during sleep it replays the day's learning to the cortex.", tag: [292, 446], at: [338, 304] },
  { id: "cerebellum", name: "Cerebellum", text: "Tucked under the back of the brain. It coordinates movement and balance and helps you learn physical skills.", tag: [614, 404], at: [526, 372] },
  { id: "brainstem", name: "Brainstem", text: "Links the brain to the spinal cord and runs the automatic basics: breathing, heart rate, swallowing, and sleeping and waking.", tag: [470, 456], at: [404, 436] },
];

const INSIDE: KeyItem[] = [
  { id: "cc", name: "Corpus callosum", text: "A thick bridge of nerve fibres that lets the left and right halves of the brain work together.", tag: [56, 150], at: [222, 186] },
  { id: "thalamus", name: "Thalamus", text: "The relay station: signals from the senses, except smell, pass through it on their way to the cortex.", tag: [330, 22], at: [340, 228] },
  { id: "hypothalamus", name: "Hypothalamus", text: "Small but vital: it controls body temperature, hunger and thirst and the daily body clock, and it steers the pituitary.", tag: [56, 268], at: [288, 268] },
  { id: "pituitary", name: "Pituitary gland", text: "The master gland. Its hormones control growth, the thyroid, the adrenal glands and reproduction.", tag: [140, 366], at: [278, 316] },
  { id: "pineal", name: "Pineal gland", text: "Releases melatonin as it gets dark, one of the signals that it is time to sleep. Bright screens late in the evening hold it back.", tag: [614, 196], at: [396, 232] },
  { id: "midbrain", name: "Midbrain", text: "Relays signals for eye movements and for reflexes to sights and sounds, such as turning toward a sudden noise.", tag: [614, 270], at: [376, 280] },
  { id: "pons", name: "Pons", text: "A bridge between the brain and the cerebellum, and one of the centres that sets the rhythm of breathing.", tag: [200, 430], at: [326, 334] },
  { id: "medulla", name: "Medulla", text: "Runs the vital automatic controls: heart rate, blood pressure and breathing.", tag: [268, 462], at: [364, 392] },
  { id: "cerebellum", name: "Cerebellum", text: "Cut through, its white matter branches like a tree inside the folded grey matter. It coordinates movement, balance and physical skills.", tag: [614, 404], at: [526, 372] },
];

const KEYS: Record<BView, KeyItem[]> = { outside: OUTSIDE, inside: INSIDE };
const VIEW_TEXT: Record<BView, [string, string]> = {
  outside: ["Lobes of the brain", "The wrinkled outer layer, the cortex, is split into four lobes on each side. Each lobe leads on some jobs, but most of what you do uses several areas working together."],
  inside: ["Inside the brain", "Cut down the middle, the brain shows the bridge between its two halves, the relay stations deep inside, the hormone controls underneath, and the brainstem running down to the spinal cord."],
};

function BrainDrawing({ view, focus, onPick }: { view: BView; focus: BrainId | null; onPick: (id: BrainId) => void }) {
  const hl = (id: BrainId) => (focus === id ? " is-hl" : "");
  const pick = (id: BrainId) => ({ onClick: () => onPick(id) });
  if (view === "outside") {
    return (
      <svg className="dg dg-brain" viewBox="0 0 640 480" role="img" aria-labelledby="br-t br-d">
        <title id="br-t">The left side of the brain, with 10 numbered parts</title>
        <desc id="br-d">The front of the brain is on the left. The central groove separates the frontal lobe from the parietal lobe, with the motor strip in front of it and the sensory strip behind. The lateral groove separates the temporal lobe below. The occipital lobe is at the back. The cerebellum sits under the back of the brain and the brainstem runs down to the spinal cord.</desc>
        <defs>
          <clipPath id="br-clip">
            <path d={CEREBRUM} />
          </clipPath>
          <clipPath id="cb-clip">
            <path d={CEREBELLUM_SIDE} />
          </clipPath>
        </defs>
        <path className={`br-stem${hl("brainstem")}`} d={BRAINSTEM_SIDE} {...pick("brainstem")} />
        <path className={`br-cb${hl("cerebellum")}`} d={CEREBELLUM_SIDE} {...pick("cerebellum")} />
        <g clipPath="url(#cb-clip)" className="br-folia">
          {FOLIA.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        <path className="br-cb-out" d={CEREBELLUM_SIDE} />
        <g clipPath="url(#br-clip)">
          {(Object.keys(LOBES) as Array<keyof typeof LOBES>).map((k) => (
            <path key={k} className={`br-lobe lb-${k}${hl(k)}`} d={LOBES[k]} {...pick(k)} />
          ))}
          <path className={`br-strip is-motor${hl("motor")}`} d={MOTOR} {...pick("motor")} />
          <path className={`br-strip is-sensory${hl("sensory")}`} d={SENSORY} {...pick("sensory")} />
          <g className="br-sulci">
            {SULCI.map((d) => (
              <path key={d} d={d} />
            ))}
          </g>
          <path className="br-fissure" d={smooth(CS, false)} />
          <path className="br-fissure" d={smooth(LF, false)} />
          <path className="br-border" d={smooth(PO, false)} />
          <path className={`br-area${hl("broca")}`} d={BROCA} {...pick("broca")} />
          <path className={`br-hippo${hl("hippocampus")}`} d={HIPPO} {...pick("hippocampus")} />
        </g>
        <path className="br-out" d={CEREBRUM} />
        <text className="br-k" transform="translate(300 254) rotate(-16)">
          LATERAL GROOVE
        </text>
        <Tags items={OUTSIDE} sel={focus} onPick={onPick} />
      </svg>
    );
  }
  return (
    <svg className="dg dg-brain" viewBox="0 0 640 480" role="img" aria-labelledby="bi-t bi-d">
      <title id="bi-t">The brain cut down the middle, with 9 numbered parts</title>
      <desc id="bi-d">The front of the brain is on the left. The corpus callosum arches through the middle. Below it sit the thalamus and, in front and below, the hypothalamus with the pituitary gland hanging underneath. The pineal gland sits behind the thalamus. The brainstem runs down from the midbrain through the pons and medulla to the spinal cord, with the cerebellum behind it.</desc>
      <defs>
        <clipPath id="bm-clip">
          <path d={MEDIAL} />
        </clipPath>
        <clipPath id="ci-clip">
          <path d={CEREBELLUM_IN} />
        </clipPath>
      </defs>
      <path className="bi-cord" d={CORD} />
      <path className={`bi-medulla${hl("medulla")}`} d={MEDULLA} {...pick("medulla")} />
      <path className={`bi-pons${hl("pons")}`} d={PONS} {...pick("pons")} />
      <path className={`bi-mid${hl("midbrain")}`} d={MIDBRAIN} {...pick("midbrain")} />
      <path className={`br-cb${hl("cerebellum")}`} d={CEREBELLUM_IN} {...pick("cerebellum")} />
      <path className="bi-arbor" d={ARBOR} clipPath="url(#ci-clip)" />
      <path className="br-cb-out" d={CEREBELLUM_IN} />
      <path className="bi-v4" d="M398 312L420 334L398 352Z" />
      <path className="bi-cortex" d={MEDIAL} />
      <g clipPath="url(#bm-clip)" className="br-sulci">
        {MEDIAL_SULCI.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <path className="br-out" d={MEDIAL} />
      <path className={`bi-cc-o${hl("cc")}`} d={CC} />
      <path className="bi-cc" d={CC} {...pick("cc")} />
      <path className="bi-fornix" d={FORNIX} />
      <ellipse className={`bi-thal${hl("thalamus")}`} cx={340} cy={236} rx={40} ry={22} {...pick("thalamus")} />
      <path className={`bi-hypo${hl("hypothalamus")}`} d={HYPO} {...pick("hypothalamus")} />
      <ellipse className="bi-chiasm" cx={260} cy={292} rx={12} ry={5} />
      <path className={`bi-stalk${hl("pituitary")}`} d="M292 284L284 304" />
      <ellipse className={`bi-pit${hl("pituitary")}`} cx={280} cy={314} rx={13} ry={10} {...pick("pituitary")} />
      <ellipse className={`bi-pineal${hl("pineal")}`} cx={396} cy={232} rx={9} ry={6} {...pick("pineal")} />
      <text className="br-k" x={404} y={470}>
        SPINAL CORD
      </text>
      <Tags items={INSIDE} sel={focus} onPick={onPick} />
    </svg>
  );
}

/* ───────── A neuron ───────── */

type NPart = "dendrites" | "soma" | "axon" | "myelin" | "synapse";

function dendrites(): Array<{ d: string; w: number }> {
  const out: Array<{ d: string; w: number }> = [];
  const grow = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
    const x2 = x + Math.cos(a) * len;
    const y2 = y + Math.sin(a) * len;
    out.push({ d: `M${x.toFixed(1)} ${y.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`, w });
    if (!depth) return;
    grow(x2, y2, a - 0.5, len * 0.72, w * 0.62, depth - 1);
    grow(x2, y2, a + 0.45, len * 0.72, w * 0.62, depth - 1);
  };
  for (const deg of [-158, -118, -78, 158, 118, 78, 180]) {
    const a = (deg * Math.PI) / 180;
    grow(128 + Math.cos(a) * 26, 130 + Math.sin(a) * 26, a, 32, 6, 2);
  }
  return out;
}
const DENDRITES = dendrites();
const SOMA = smooth([
  [100, 112],
  [124, 100],
  [148, 108],
  [160, 130],
  [148, 152],
  [124, 160],
  [100, 148],
  [94, 130],
]);
const MYELIN = [0, 1, 2, 3, 4].map((k) => 200 + k * 66);
const TERMINALS: Pt[] = [
  [584, 82],
  [600, 116],
  [600, 146],
  [584, 180],
];
const PULSE: Record<NPart, Pt> = {
  dendrites: [52, 70],
  soma: [146, 116],
  axon: [178, 130],
  myelin: [393, 130],
  synapse: [600, 116],
};

interface NStep extends Step {
  part: NPart;
}

const NSTEPS: NStep[] = [
  {
    key: "dendrites",
    part: "dendrites",
    name: "Dendrites",
    title: "Dendrites: take in signals",
    body: <p>A neuron's branching dendrites pick up signals from many other neurons, at junctions called synapses. {S(["openstaxNervous"])}</p>,
    meta: [["Neurons in the brain", <>About 86 billion {S(["azevedo2009"])}</>]],
  },
  {
    key: "soma",
    part: "soma",
    name: "Cell body",
    title: "Cell body: add it up",
    body: <p>The cell body holds the nucleus and keeps the cell alive. Incoming signals spread across it: some push the neuron toward firing and some hold it back.</p>,
  },
  {
    key: "axon",
    part: "axon",
    name: "Axon",
    title: "Axon: fire, or not",
    body: <p>Where the axon begins, the signals are summed. If they pass a threshold, the neuron fires an action potential: a pulse of electricity that is the same size every time. It is all or nothing. {S(["openstaxSignal"])}</p>,
  },
  {
    key: "myelin",
    part: "myelin",
    name: "Myelin",
    title: "Myelin: jump ahead",
    body: <p>Many axons are wrapped in fatty myelin, made by support cells. The pulse jumps from one gap in the wrapping to the next, which is faster than creeping along a bare axon. {S(["openstaxSignal"])}</p>,
  },
  {
    key: "synapse",
    part: "synapse",
    name: "Synapse",
    title: "Synapse: pass it on",
    body: <p>At the axon's tips, the pulse releases chemical messengers, neurotransmitters. They cross a tiny gap and act on the next cell, nudging it toward firing or away from it.</p>,
  },
];

function Neuron({ step }: { step: NStep }) {
  const on = (p: NPart) => (step.part === p ? " is-on" : "");
  const p = PULSE[step.part];
  return (
    <svg className="dg dg-neuron" viewBox="0 0 640 260" role="img" aria-label={`A neuron. Step ${NSTEPS.indexOf(step) + 1} of ${NSTEPS.length}: ${step.title}`}>
      <g className={`nr-dend${on("dendrites")}`}>
        {DENDRITES.map((b) => (
          <path key={b.d} d={b.d} style={{ strokeWidth: b.w }} />
        ))}
      </g>
      <path className="nr-axon" d="M182 130H540" />
      <path className={`nr-hill${on("axon")}`} d="M154 118L186 127V133L154 142Z" />
      <path className={`nr-axon-hl${on("axon")}`} d="M186 130H540" />
      <g className={`nr-myelin${on("myelin")}`}>
        {MYELIN.map((x) => (
          <rect key={x} x={x} y={121} width={56} height={18} rx={9} />
        ))}
      </g>
      <g className={`nr-term${on("synapse")}`}>
        {TERMINALS.map(([x, y]) => (
          <path key={`${x}${y}`} d={`M540 130Q${(540 + x) / 2 + 6} ${(130 + y) / 2} ${x} ${y}`} />
        ))}
        {TERMINALS.map(([x, y]) => (
          <circle key={`k${x}${y}`} cx={x} cy={y} r={7} />
        ))}
      </g>
      <g className="nr-next">
        <path d="M618 70C626 100 626 160 618 194" />
        <path d="M618 110H640M618 150H640" />
      </g>
      <path className={`nr-soma${on("soma")}`} d={SOMA} />
      <circle className="nr-nuc" cx={124} cy={130} r={11} />
      <circle className="nr-nucleolus" cx={127} cy={127} r={3.5} />
      <g className="nr-lab">
        <text x={18} y={26}>DENDRITES</text>
        <text x={166} y={174}>CELL BODY</text>
        <text x={240} y={108}>AXON</text>
        <text x={300} y={166}>MYELIN</text>
        <text x={393} y={108} textAnchor="middle">
          GAP
        </text>
        <text x={630} y={238} textAnchor="end">
          SYNAPSES
        </text>
      </g>
      <g className="nr-pulse" style={{ transform: `translate(${p[0]}px, ${p[1]}px)` }}>
        <circle r={13} className="gb-halo" />
        <circle r={6.5} className="gb-dot" />
      </g>
    </svg>
  );
}

/* ───────── Your nights ───────── */

const WEEKDAY = "SMTWTFS";

function bar(x0: number, y0: number, w: number, h: number, r = 4): string {
  const rr = Math.min(r, h, w / 2);
  return `M${x0} ${y0 + h}V${y0 + rr}Q${x0} ${y0} ${x0 + rr} ${y0}H${x0 + w - rr}Q${x0 + w} ${y0} ${x0 + w} ${y0 + rr}V${y0 + h}Z`;
}

function Nights({ state, asOf }: { state: DatumState; asOf: ISODate }) {
  const nights = Array.from({ length: 14 }, (_, i) => {
    const d = addDays(asOf, i - 13);
    return { d, h: state.days[d]?.sleepHours };
  });
  const have = nights.filter((n): n is { d: ISODate; h: number } => n.h !== undefined);
  if (!have.length)
    return (
      <p className="muted plate-empty">
        Log your sleep in the{" "}
        <a className="link" href={href("/log")}>
          daily check-in
        </a>{" "}
        to see your last two weeks of nights here.
      </p>
    );
  const W = 560;
  const H = 210;
  const L = 52;
  const R = 66;
  const T = 12;
  const B = 30;
  const max = 10;
  const step = (W - L - R) / 14;
  const y = (h: number) => T + (1 - Math.min(h, max) / max) * (H - T - B);
  const bw = step * 0.58;
  const avg = have.reduce((t, n) => t + n.h, 0) / have.length;
  const short = have.filter((n) => n.h < 7).length;
  return (
    <figure className="nights">
      <svg className="nights-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Sleep on the last 14 nights. ${have.length} nights logged, averaging ${avg.toFixed(1)} hours; ${short} of them under 7 hours.`}>
        {[0, 5, 10].map((t) => (
          <g key={t} className="nt-grid">
            <path d={`M${L} ${y(t)}H${W - R}`} />
            <text x={L - 8} y={y(t) + 4} textAnchor="end">
              {t === 10 ? "10 h" : t}
            </text>
          </g>
        ))}
        {nights.map((n, i) => {
          const x0 = L + i * step + (step - bw) / 2;
          const wd = WEEKDAY[new Date(`${n.d}T12:00:00`).getDay()];
          return (
            <g key={n.d} className={`nt-night${n.h !== undefined && n.h < 7 ? " is-short" : ""}`}>
              {n.h !== undefined ? (
                <path className="nt-bar" d={bar(x0, y(n.h), bw, y(0) - y(n.h))}>
                  <title>{`${fmtShort(n.d)}: ${n.h.toFixed(1)} h`}</title>
                </path>
              ) : (
                <path className="nt-none" d={`M${x0 + bw / 2 - 4} ${y(0) - 3}H${x0 + bw / 2 + 4}`}>
                  <title>{`${fmtShort(n.d)}: not logged`}</title>
                </path>
              )}
              <text className="nt-day" x={x0 + bw / 2} y={H - 10} textAnchor="middle">
                {wd}
              </text>
            </g>
          );
        })}
        <path className="nt-line" d={`M${L} ${y(7)}H${W - R}`} />
        <text className="nt-line-k" x={W - R + 8} y={y(7) - 2}>
          7 H
        </text>
        <text className="nt-line-k nt-line-sub" x={W - R + 8} y={y(7) + 11}>
          MINIMUM
        </text>
      </svg>
      <figcaption className="plate-note">
        {have.length} of 14 nights logged, averaging <b>{avg.toFixed(1)} h</b>; {short === 0 ? "none" : short} under 7 h. Guideline from {S(["aasm2015"])}
      </figcaption>
      <table className="sr-only">
        <caption>Sleep on the last 14 nights</caption>
        <thead>
          <tr>
            <th scope="col">Night</th>
            <th scope="col">Hours</th>
          </tr>
        </thead>
        <tbody>
          {nights.map((n) => (
            <tr key={n.d}>
              <td>{fmtShort(n.d)}</td>
              <td>{n.h !== undefined ? n.h.toFixed(1) : "Not logged"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/* ───────── Plate ───────── */

export default function Brain() {
  const state = useDatum();
  const asOf = today();
  const [sex] = useDrawnSex();
  const [view, setView] = useState<BView>("outside");
  const [sel, setSel] = useState<BrainId | null>(null);
  const [hover, setHover] = useState<BrainId | null>(null);
  const [at, setAt] = useState(0);
  const keys = KEYS[view];
  const focus = hover ?? sel;
  const info = sel ? keys.find((k) => k.id === sel) : undefined;
  const pick = (id: BrainId) => setSel(sel === id ? null : id);
  const c: MineCtx = { state, asOf };
  const mine = [sleep(c), study(c), screens(c), mood(c), stress(c)].filter((x): x is NonNullable<typeof x> => !!x);

  return (
    <PlateShell
      id="brain"
      title={
        <>
          The brain, <em>in four parts</em>
        </>
      }
      lead={
        <>
          The cerebrum does the thinking, the diencephalon deep inside relays signals and runs the hormones, the brainstem keeps you breathing, and the cerebellum keeps you steady. Around 86 billion neurons do the work. {S(["openstaxCNS", "azevedo2009"])}
        </>
      }
    >
      <Section label="Structure" title={<>Lobes outside, <em>relays inside</em></>} lead="Look at the outside for the lobes of the cortex, then cut the brain down the middle to see the structures deep inside.">
        <div className="plate-grid">
          <Diagram
            title={view === "outside" ? "Left side" : "Cut down the middle"}
            tools={
              <Seg
                label="Show"
                value={view}
                options={[
                  ["outside", "Outside"],
                  ["inside", "Inside"],
                ]}
                onChange={(v) => (setView(v), setSel(null), setHover(null))}
              />
            }
            caption={view === "outside" ? "The front of the brain is on the left. Dashed: the hippocampus, deep inside the temporal lobe. Tap a part or a number." : "The front of the brain is on the left. Tap a part or a number."}
          >
            <BrainDrawing view={view} focus={focus} onPick={pick} />
          </Diagram>
          <div className="plate-side">
            <h3 className="plate-h3">{info ? info.name : VIEW_TEXT[view][0]}</h3>
            <p className="plate-p">{info ? info.text : VIEW_TEXT[view][1]}</p>
            <ol className="key-list">
              {keys.map((k, i) => (
                <li key={k.id}>
                  <button type="button" aria-pressed={sel === k.id} onClick={() => pick(k.id)} onPointerEnter={() => setHover(k.id)} onPointerLeave={() => setHover(null)} onFocus={() => setHover(k.id)} onBlur={() => setHover(null)}>
                    <span className="kl-n">{pad(i + 1)}</span>
                    <span>{k.name}</span>
                  </button>
                </li>
              ))}
            </ol>
            <div className="plate-inplace">
              <p className="cell-k">The nervous system</p>
              <Figure sys="nervous" box={[-170, -16, 340, 560]} sex={sex} compact height={[230, 230]} title="The brain and spinal cord, with nerves branching out to the body" partClass={(id) => (id === "brain" || id === "spinalCord" ? "is-sel" : undefined)} />
              <p className="plate-note">The brain and spinal cord make up the central nervous system; nerves branch from them to the rest of the body.</p>
            </div>
          </div>
        </div>
        <Numbers
          items={[
            { k: "Neurons", v: "~86 billion", note: "Plus a similar number of support cells.", src: ["azevedo2009"] },
            { k: "Main regions", v: "4", note: "Cerebrum, diencephalon, brainstem, cerebellum.", src: ["openstaxCNS"] },
            { k: "Lobes a side", v: "4", note: "Frontal, parietal, temporal, occipital.", src: ["openstaxCNS"] },
          ]}
        />
      </Section>

      <Section tone="alt" label="Neurons" title={<>How one neuron <em>talks</em></>} lead="Every thought, movement and memory runs on neurons passing signals: electrical inside each cell, chemical between them. Follow one signal through a neuron.">
        <div className="plate-grid journey">
          <div className="journey-fig hx-frame">
            <Neuron step={NSTEPS[at]} />
          </div>
          <Stepper steps={NSTEPS} at={at} onAt={setAt} label="Steps through a neuron" playable />
        </div>
      </Section>

      <Section label="Your brain" title={<>Sleep is when <em>learning sticks</em></>} lead={<>During deep sleep the brain replays what you learned that day and moves it into long-term memory, so sleep after studying is part of studying. {S(["rasch2013"])}</>}>
        <div className="plate-grid plate-grid-even">
          <div className="panel quiet">
            <p className="cell-k">Your last 14 nights</p>
            <Nights state={state} asOf={asOf} />
          </div>
          <YourPart items={mine} empty="Log sleep, study, mood or screen time in your check-ins to see them here." />
        </div>
      </Section>

      <Section tone="alt" label="Look after it" title={<>Sleep, practise, <em>move</em></>}>
        <ol className="steps care-steps">
          <li>
            <span>
              <b>Sleep 7 hours or more</b> on a regular schedule. {S(["aasm2015"])}
            </span>
          </li>
          <li>
            <span>
              <b>Study by testing yourself and spacing it out.</b> Practice tests and spaced sessions beat rereading and highlighting. {S(["dunlosky2013"])}
            </span>
          </li>
          <li>
            <span>
              <b>Put bright screens away before bed.</b> Reading on a tablet in the evening held back melatonin and made it take longer to fall asleep. {S(["chang2015"])}
            </span>
          </li>
          <li>
            <span>
              <b>Keep moving:</b> 150–300 minutes of moderate activity a week. {S(["who2020"])}
            </span>
          </li>
          <li>
            <span>
              <b>Know the signs of a stroke: B.E. F.A.S.T.</b> Sudden loss of balance, a change in vision, a drooping face, a weak arm or slurred speech: call emergency services straight away, even if the signs pass. {S(["strokeFast"])}
            </span>
          </li>
        </ol>
      </Section>
    </PlateShell>
  );
}
