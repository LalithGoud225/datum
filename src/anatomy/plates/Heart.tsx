import { useMemo, useState } from "react";
import { beatsPerDay } from "../../lib/anatomy";
import { bpCategory, latest, measuresOf } from "../../lib/body";
import { addDays, fmtShort, today } from "../../lib/dates";
import { useDatum } from "../../lib/store";
import { fmtNum } from "../../lib/units";
import { Sources } from "../../ui/kit";
import { href } from "../../ui/router";
import Figure from "../Figure";
import { smooth, type Pt } from "../geom";
import { activity, bp, rhr, type MineCtx } from "../personal";
import { Diagram, Numbers, pad, PlateShell, Section, Seg, type Step, Stepper, Tags, useCycle, useDrawnSex, useReducedMotion, YourPart } from "../shared";

const S = (ids: string[]) => <Sources ids={ids} compact />;

/* ───────── Drawing: a frontal section, viewer's left is the body's right ───────── */

const WALL =
  "M140 200C118 240 116 300 146 350L196 370C240 432 300 490 380 535C420 525 470 470 495 400C515 340 515 270 490 230C476 205 470 185 470 175L330 165L200 165C170 165 152 180 140 200Z";

const CAV = {
  ra: "M156 206C142 240 142 294 158 324C172 348 226 352 244 330C260 308 260 232 248 208C232 186 172 184 156 206Z",
  rv: "M206 382C230 424 272 468 326 500C334 470 326 420 320 380C298 366 228 366 206 382Z",
  la: "M352 204C352 186 388 182 420 184C452 186 464 204 462 226C460 250 434 264 404 264C374 264 354 250 352 226Z",
  lv: "M348 380C352 428 362 472 378 508C420 482 462 434 474 380C482 340 470 314 446 308C410 302 362 326 348 380Z",
};
// Openings between spaces. Chambers and openings are drawn as one outlined shape, so they read as connected.
const CHANNEL = {
  svc: "M152 168H188V232H152Z",
  ivc: "M156 322C170 330 184 334 196 332V378H156Z",
  tv: "M200 334C202 350 202 366 206 384L246 374C244 360 244 348 246 334Z",
  rvo: "M268 400V344H304V400Z",
  mv: "M384 252C386 274 386 296 384 320L432 314C430 292 430 272 432 252Z",
  lvo: "M350 398C340 362 316 330 303 296H343C354 322 372 340 396 350Z",
  pvl: "M448 189H478V203H448ZM446 233H498V247H446Z",
};

// Vessel centrelines, drawn as tubes.
const V = {
  svc: "M170 18V184",
  ivc: "M176 572V350",
  rpa: "M372 172C340 160 300 152 240 150C160 148 90 150 30 152",
  aoAsc: "M323 306V112",
  aoArch: "M323 112C323 52 378 30 428 46C458 56 470 84 470 122",
  aoDesc: "M470 122V176",
  aoBranches: "M352 46C352 30 352 18 352 4M386 36C388 22 390 12 392 2M418 42C424 28 430 16 436 6",
  pt: "M286 352V320C286 270 330 220 372 172",
  lpa: "M372 172C400 158 440 150 480 148C530 146 570 146 610 146",
  pvnL: "M612 196H462M612 240H462",
};
const RPV = "M24 230C120 232 240 232 352 220M24 272C130 272 250 264 356 244";

type SpaceId = "ra" | "rv" | "la" | "lv";
// grp: the chamber an opening belongs to, so it lights up with it.
const SPACES: Array<{ d: string; kind: "poor" | "rich"; id?: SpaceId; grp: SpaceId }> = [
  { d: CAV.ra, kind: "poor", id: "ra", grp: "ra" },
  { d: CAV.rv, kind: "poor", id: "rv", grp: "rv" },
  { d: CAV.la, kind: "rich", id: "la", grp: "la" },
  { d: CAV.lv, kind: "rich", id: "lv", grp: "lv" },
  { d: CHANNEL.svc, kind: "poor", grp: "ra" },
  { d: CHANNEL.ivc, kind: "poor", grp: "ra" },
  { d: CHANNEL.tv, kind: "poor", grp: "ra" },
  { d: CHANNEL.rvo, kind: "poor", grp: "rv" },
  { d: CHANNEL.mv, kind: "rich", grp: "la" },
  { d: CHANNEL.lvo, kind: "rich", grp: "lv" },
  { d: CHANNEL.pvl, kind: "rich", grp: "la" },
];

type HeartId = "svc" | "ivc" | "ra" | "tv" | "rv" | "pv" | "pa" | "pvn" | "la" | "mv" | "lv" | "av" | "ao" | "sep";

const KEY: Array<{ id: HeartId; name: string; text: string; tag: Pt; at?: Pt }> = [
  { id: "svc", name: "Superior vena cava", text: "Brings oxygen-poor blood back from the head, neck and arms into the right atrium.", tag: [118, 70], at: [170, 70] },
  { id: "ivc", name: "Inferior vena cava", text: "Brings oxygen-poor blood back from the legs, gut and lower body. It is the largest vein in the body.", tag: [118, 500], at: [175, 500] },
  { id: "ra", name: "Right atrium", text: "A thin-walled collecting chamber. It holds blood returning from the body and tops up the right ventricle. The heart's pacemaker sits in its wall.", tag: [200, 262] },
  { id: "tv", name: "Tricuspid valve", text: "Three flaps between the right atrium and right ventricle. They shut when the ventricle squeezes, so blood cannot flow back.", tag: [112, 404], at: [223, 360] },
  { id: "rv", name: "Right ventricle", text: "Pumps blood to the lungs. The lungs are close and need only low pressure, so its wall is much thinner than the left ventricle's.", tag: [274, 456] },
  { id: "pv", name: "Pulmonary valve", text: "Three half-moon flaps at the exit of the right ventricle. They stop blood falling back from the pulmonary artery.", tag: [250, 410], at: [286, 356] },
  { id: "pa", name: "Pulmonary arteries", text: "Carry oxygen-poor blood to the lungs: the only arteries that carry blood low in oxygen.", tag: [560, 118], at: [540, 147] },
  { id: "pvn", name: "Pulmonary veins", text: "Four veins, two from each lung, bringing oxygen-rich blood to the left atrium: the only veins that carry blood rich in oxygen.", tag: [586, 272], at: [560, 240] },
  { id: "la", name: "Left atrium", text: "Collects oxygen-rich blood from the lungs and tops up the left ventricle.", tag: [412, 226] },
  { id: "mv", name: "Mitral valve", text: "Two flaps between the left atrium and left ventricle, named for their likeness to a bishop's mitre.", tag: [500, 300], at: [424, 290] },
  { id: "lv", name: "Left ventricle", text: "The main pump. Its wall is the thickest in the heart because it pushes blood around the whole body.", tag: [420, 420] },
  { id: "av", name: "Aortic valve", text: "Three flaps at the exit of the left ventricle. They open with each beat and seal between beats.", tag: [376, 316], at: [323, 302] },
  { id: "ao", name: "Aorta", text: "The body's main artery. It arches up and over the heart, gives off the arteries to the head and arms, then runs down in front of the spine.", tag: [470, 30], at: [440, 54] },
  { id: "sep", name: "Septum", text: "The muscular wall between the right and left sides, so oxygen-poor and oxygen-rich blood never mix.", tag: [336, 452] },
];
const KEY_BY_ID = new Map(KEY.map((k) => [k.id, k]));

const VENOUS: Pt[] = [[170, 18], [170, 150], [186, 230], [208, 290], [221, 350], [250, 412], [272, 430], [290, 390], [290, 320], [304, 270], [334, 226], [372, 174], [430, 154], [500, 147], [612, 146]];
const ARTERIAL: Pt[] = [[612, 196], [500, 197], [440, 214], [412, 240], [408, 290], [412, 360], [416, 420], [396, 420], [362, 372], [326, 306], [323, 220], [323, 112], [350, 48], [400, 34], [448, 52], [470, 110], [470, 176]];

interface FlowStep extends Step {
  hl: HeartId[];
  /** Index into the venous or arterial route where the cell has got to. */
  route: "v" | "a";
  to: number;
}

const FLOW: FlowStep[] = [
  {
    key: "in",
    name: "Right atrium",
    title: "Back from the body",
    hl: ["svc", "ivc", "ra"],
    route: "v",
    to: 3,
    body: <p>Blood that has given up some of its oxygen to the body returns through the two great veins, the superior and inferior venae cavae, and fills the right atrium.</p>,
  },
  {
    key: "tv",
    name: "Right ventricle",
    title: "Through the tricuspid valve",
    hl: ["tv", "rv"],
    route: "v",
    to: 6,
    body: <p>The right atrium squeezes and pushes the blood through the open tricuspid valve into the right ventricle. When the ventricle starts to contract, the valve snaps shut: that closing is the first heart sound, the "lub".</p>,
  },
  {
    key: "pa",
    name: "To the lungs",
    title: "Out through the pulmonary artery",
    hl: ["pv", "pa"],
    route: "v",
    to: 14,
    body: <p>The right ventricle contracts, the pulmonary valve opens, and blood is pushed up the pulmonary trunk, which splits into the left and right pulmonary arteries, one for each lung.</p>,
  },
  {
    key: "lungs",
    name: "Lungs",
    title: "In the lungs: swap gases",
    hl: ["pa", "pvn"],
    route: "a",
    to: 0,
    body: (
      <>
        <p>In the lungs the blood runs through capillaries wrapped around millions of tiny air sacs. Carbon dioxide leaves the blood to be breathed out, and oxygen moves in. The blood turns from dark red to bright red.</p>
        <p>
          <a className="link" href={href("/anatomy/lungs")}>
            Plate 04: the lungs
          </a>
        </p>
      </>
    ),
  },
  {
    key: "la",
    name: "Left atrium",
    title: "Back to the heart, now full of oxygen",
    hl: ["pvn", "la"],
    route: "a",
    to: 3,
    body: <p>Oxygen-rich blood returns through four pulmonary veins and fills the left atrium. The right side of the heart serves the lungs; the left side serves everything else.</p>,
  },
  {
    key: "mv",
    name: "Left ventricle",
    title: "Through the mitral valve",
    hl: ["mv", "lv"],
    route: "a",
    to: 6,
    body: <p>The left atrium squeezes blood through the mitral valve into the left ventricle, the thickest and strongest chamber. Both atria contract together, and so do both ventricles.</p>,
  },
  {
    key: "ao",
    name: "To the body",
    title: "Out through the aorta",
    hl: ["av", "ao"],
    route: "a",
    to: 16,
    body: <p>The left ventricle contracts hard, the aortic valve opens, and blood is driven into the aorta and on to every organ. As the ventricles relax, the aortic and pulmonary valves close: the second heart sound, the "dub".</p>,
    meta: [
      ["Each beat", <>About 70 mL {S(["openstaxCardiac"])}</>],
      ["Each minute at rest", <>About 5 L {S(["openstaxCardiac"])}</>],
    ],
  },
];

function Tube({ d, w, cls }: { d: string; w: number; cls: string }) {
  return (
    <g className={cls}>
      <path className="hx-tube-o" d={d} style={{ strokeWidth: w + 3 }} />
      <path className="hx-tube-i" d={d} style={{ strokeWidth: w }} />
    </g>
  );
}

function HeartDrawing({ hl, onPick, flow, conduction }: { hl: Set<string>; onPick?: (id: HeartId) => void; flow?: FlowStep; conduction?: Phase | null }) {
  const on = (id: HeartId) => (hl.has(id) ? " is-hl" : "");
  const pick = (id: HeartId) => (onPick ? { onClick: () => onPick(id) } : {});
  const venous = flow ? (flow.route === "v" ? VENOUS.slice(0, flow.to + 1) : VENOUS) : null;
  const arterial = flow && flow.route === "a" ? ARTERIAL.slice(0, flow.to + 1) : null;
  const cell = flow ? (flow.route === "v" ? VENOUS[flow.to] : ARTERIAL[flow.to]) : null;
  return (
    <g className={`hx${conduction ? ` hx-cond is-${conduction}` : ""}`}>
      {/* behind the heart */}
      <path className={`hx-rpv${on("pvn")}`} d={RPV} {...pick("pvn")} />
      <Tube d={V.rpa} w={26} cls={`hx-poor hx-v${on("pa")}`} />
      <Tube d={V.aoDesc} w={40} cls={`hx-rich hx-v${on("ao")}`} />
      <path className="hx-behind" d="M450 176V330M490 176V330" />
      {/* the heart wall, then every blood space as one outlined shape */}
      <path className="hx-wall" d={WALL} />
      <path className={`hx-sep${on("sep")}`} d="M320 384C326 422 334 470 352 516L378 508C362 472 352 428 348 384Z" {...pick("sep")} />
      <g className="hx-spaces">
        {SPACES.map((sp) => (
          <path key={`e${sp.d}`} className="hx-edge" d={sp.d} />
        ))}
        {SPACES.map((sp) => (
          <path key={`f${sp.d}`} className={`hx-fill hx-${sp.kind} sp-${sp.grp}${sp.id ? " is-pick" : ""}`} d={sp.d} {...(sp.id ? pick(sp.id) : {})} />
        ))}
      </g>
      {/* veins entering, and the great arteries leaving, in front */}
      <Tube d={V.ivc} w={40} cls={`hx-poor hx-v${on("ivc")}`} />
      <Tube d={V.pvnL} w={16} cls={`hx-rich hx-v${on("pvn")}`} />
      <Tube d={`${V.aoAsc}${V.aoArch}`} w={40} cls={`hx-rich hx-v${on("ao")}`} />
      <Tube d={V.aoBranches} w={12} cls={`hx-rich hx-v${on("ao")}`} />
      <Tube d={`${V.pt}${V.lpa}`} w={34} cls={`hx-poor hx-v${on("pa")}`} />
      <Tube d={V.svc} w={40} cls={`hx-poor hx-v${on("svc")}`} />
      {SPACES.filter((sp) => sp.id && hl.has(sp.id)).map((sp) => (
        <path key={`h${sp.d}`} className="hx-hl" d={sp.d} />
      ))}
      {/* valves: leaflets drawn open in the direction of flow */}
      <g className="hx-valves">
        <path className={`hx-valve${on("tv")}`} d="M203 346L216 372M243 346L230 372" />
        <path className={`hx-valve${on("mv")}`} d="M387 268L400 296M429 268L416 296" />
        <path className={`hx-valve${on("pv")}`} d="M271 366L284 348M301 366L288 348" />
        <path className={`hx-valve${on("av")}`} d="M306 312L319 294M340 312L327 294" />
      </g>
      {/* hit areas for the vessels */}
      {onPick && (
        <g className="hx-hit">
          <path d={V.svc} style={{ strokeWidth: 44 }} onClick={() => onPick("svc")} />
          <path d={V.ivc} style={{ strokeWidth: 44 }} onClick={() => onPick("ivc")} />
          <path d={`${V.aoAsc}${V.aoArch}${V.aoDesc}`} style={{ strokeWidth: 42 }} onClick={() => onPick("ao")} />
          <path d={`${V.pt}${V.lpa}`} style={{ strokeWidth: 36 }} onClick={() => onPick("pa")} />
          <path d={V.pvnL} style={{ strokeWidth: 22 }} onClick={() => onPick("pvn")} />
        </g>
      )}
      {conduction && <Conduction phase={conduction} />}
      {venous && <path className="hx-route is-poor" d={smooth(venous, false)} />}
      {arterial && arterial.length > 1 && <path className="hx-route is-rich" d={smooth(arterial, false)} />}
      {cell && (
        <g className={`hx-cell ${flow?.route === "v" ? "is-poor" : "is-rich"}`} style={{ transform: `translate(${cell[0]}px, ${cell[1]}px)` }}>
          <circle r={13} className="hc-halo" />
          <circle r={7} className="hc-dot" />
        </g>
      )}
    </g>
  );
}

/* ───────── The beat: conduction and ECG ───────── */

type Phase = "p" | "qrs" | "t";
const PHASE_ORDER: readonly Phase[] = ["p", "qrs", "t"];

function Conduction({ phase }: { phase: Phase }) {
  return (
    <g className={`hx-wire is-${phase}`} aria-hidden="true">
      <path className="w-atria" d="M168 196C200 230 240 280 296 352M168 196C230 186 300 190 380 210C420 220 440 236 450 250" />
      <path className="w-down" d="M296 352L334 384M334 384C330 420 336 466 360 512M334 384C328 420 322 458 312 488" />
      <path className="w-purk" d="M360 512C400 500 440 460 462 410M312 488C280 466 244 432 222 398M402 494L414 470M440 462L450 440M286 470L272 452M252 444L240 426" />
      <circle className="w-sa" cx={168} cy={196} r={9} />
      <circle className="w-av" cx={296} cy={352} r={8} />
      <text className="w-lab" x={150} y={176} textAnchor="end">
        SA NODE
      </text>
      <text className="w-lab" x={284} y={370} textAnchor="end">
        AV NODE
      </text>
    </g>
  );
}

const BEAT_W = 200;
function ecgBeat(x: number, y: number): string {
  return [
    `M${x} ${y}H${x + 20}`,
    `C${x + 28} ${y - 13} ${x + 42} ${y - 13} ${x + 50} ${y}`,
    `H${x + 66}L${x + 70} ${y + 8}L${x + 78} ${y - 62}L${x + 86} ${y + 18}L${x + 92} ${y}`,
    `H${x + 112}C${x + 122} ${y - 22} ${x + 140} ${y - 22} ${x + 150} ${y}H${x + BEAT_W}`,
  ].join("");
}
const WAVE: Record<Phase, [number, number]> = { p: [16, 54], qrs: [62, 96], t: [108, 154] };

function Ecg({ phase }: { phase: Phase }) {
  const y = 84;
  const beats = [0, 1, 2];
  return (
    <svg className="dg dg-ecg" viewBox="0 0 600 130" role="img" aria-labelledby="ecg-t">
      <title id="ecg-t">An ECG trace of three normal beats: a small P wave, a tall narrow QRS complex and a rounded T wave.</title>
      <path className="ecg-trace" d={beats.map((b) => ecgBeat(b * BEAT_W, y)).join("")} />
      {beats.map((b) => {
        const [a, z] = WAVE[phase];
        return <rect key={b} className="ecg-hl" x={b * BEAT_W + a} y={10} width={z - a} height={110} />;
      })}
      <path className="ecg-trace is-on" d={beats.map((b) => ecgBeat(b * BEAT_W, y)).join("")} clipPath="url(#ecg-clip)" />
      <defs>
        <clipPath id="ecg-clip">
          {beats.map((b) => (
            <rect key={b} x={b * BEAT_W + WAVE[phase][0]} y={0} width={WAVE[phase][1] - WAVE[phase][0]} height={130} />
          ))}
        </clipPath>
      </defs>
      <text className="ecg-k" x={BEAT_W + 35} y={y + 32} textAnchor="middle">
        P
      </text>
      <text className="ecg-k" x={BEAT_W + 79} y={y + 42} textAnchor="middle">
        QRS
      </text>
      <text className="ecg-k" x={BEAT_W + 131} y={y + 32} textAnchor="middle">
        T
      </text>
    </svg>
  );
}

const PHASES: Array<[Phase, string, string, string]> = [
  ["p", "P wave", "The atria fire", "The sinoatrial (SA) node, a small patch of pacemaker cells in the wall of the right atrium, fires on its own. The signal spreads across both atria, which contract and top up the ventricles."],
  ["qrs", "QRS", "The ventricles fire", "The signal is held up briefly at the atrioventricular (AV) node, so the ventricles can finish filling. Then it races down the septum along the bundle of His and its two branches, and out through Purkinje fibres, so both ventricles squeeze from the tip upward."],
  ["t", "T wave", "The ventricles reset", "The ventricle muscle recharges electrically and relaxes. The valves to the arteries close, and the heart fills for the next beat."],
];

/* ───────── Blood pressure map ───────── */

function BpMap({ points }: { points: Array<{ sys: number; dia: number; date: string }> }) {
  const W = 460;
  const H = 300;
  const L = 52;
  const B = 44;
  const T = 12;
  const R = 14;
  const X0 = 40;
  const X1 = 120;
  const Y0 = 80;
  const Y1 = 190;
  const x = (d: number) => L + ((Math.min(X1, Math.max(X0, d)) - X0) / (X1 - X0)) * (W - L - R);
  const y = (s: number) => T + (1 - (Math.min(Y1, Math.max(Y0, s)) - Y0) / (Y1 - Y0)) * (H - T - B);
  const last = points[points.length - 1];
  const rect = (d1: number, s1: number, cls: string) => <rect className={cls} x={x(X0)} y={y(s1)} width={x(d1) - x(X0)} height={y(Y0) - y(s1)} />;
  return (
    <svg className="dg dg-bp" viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby="bp-t bp-d">
      <title id="bp-t">Blood pressure categories</title>
      <desc id="bp-d">
        Systolic pressure up the side, diastolic along the bottom. Normal is below 120 and below 80; elevated is 120 to 129 and below 80; stage 1 high blood pressure is 130 to 139 or 80 to 89; stage 2 is 140 or more, or 90 or more.
        {last ? ` Your latest reading, ${last.sys}/${last.dia}, is marked.` : ""}
      </desc>
      <rect className="bp-s2" x={x(X0)} y={y(Y1)} width={x(X1) - x(X0)} height={y(Y0) - y(Y1)} />
      {rect(90, 140, "bp-s1")}
      {rect(80, 130, "bp-el")}
      {rect(80, 120, "bp-ok")}
      <text className="bp-k" x={x(X0) + 10} y={y(Y0) - 12}>NORMAL</text>
      <text className="bp-k" x={x(X0) + 10} y={y(125) + 4}>ELEVATED</text>
      <text className="bp-k" x={x(X0) + 10} y={y(135) + 4}>STAGE 1</text>
      <text className="bp-k" x={x(X1) - 10} y={y(Y1) + 22} textAnchor="end">STAGE 2</text>
      {[40, 60, 80, 90, 120].map((d) => (
        <text key={d} className="bp-tick" x={x(d)} y={H - B + 18} textAnchor="middle">
          {d}
        </text>
      ))}
      {[80, 120, 130, 140, 190].map((s) => (
        <text key={s} className="bp-tick" x={L - 8} y={y(s) + 4} textAnchor="end">
          {s}
        </text>
      ))}
      <text className="bp-axis" x={L + (W - L - R) / 2} y={H - 6} textAnchor="middle">
        LOWER NUMBER (DIASTOLIC), mm Hg
      </text>
      <text className="bp-axis" transform={`translate(14 ${T + (H - T - B) / 2}) rotate(-90)`} textAnchor="middle">
        UPPER NUMBER (SYSTOLIC)
      </text>
      {points.slice(0, -1).map((p) => (
        <circle key={p.date + p.sys} className="bp-pt" cx={x(p.dia)} cy={y(p.sys)} r={5} />
      ))}
      {last && (
        <g className="bp-last">
          <circle cx={x(last.dia)} cy={y(last.sys)} r={11} className="bp-ring" />
          <circle cx={x(last.dia)} cy={y(last.sys)} r={6} />
          <text x={x(last.dia) + 16} y={y(last.sys) - 10}>
            {last.sys}/{last.dia}
          </text>
        </g>
      )}
    </svg>
  );
}

/* ───────── Plate ───────── */

export default function Heart() {
  const state = useDatum();
  const asOf = today();
  const [sex] = useDrawnSex();
  const [sel, setSel] = useState<HeartId | null>(null);
  const [hover, setHover] = useState<HeartId | null>(null);
  const [at, setAt] = useState(0);
  const [phase, setPhase] = useState<Phase>("p");
  const [playing, setPlaying] = useState(false);
  const reduced = useReducedMotion();
  const c: MineCtx = { state, asOf };

  useCycle(playing, phase, PHASE_ORDER, setPhase, reduced ? 2400 : 1100);

  const focus = hover ?? sel;
  const partHl = useMemo(() => new Set<string>(focus ? [focus] : []), [focus]);
  const flowHl = useMemo(() => new Set<string>(FLOW[at].hl), [at]);
  const info = sel ? KEY_BY_ID.get(sel) : undefined;

  const pulse = latest(state, "rhr", asOf);
  const bpPoints = measuresOf(state, "bp")
    .filter((m) => m.value2 !== undefined && m.date <= asOf && m.date >= addDays(asOf, -365))
    .slice(-20)
    .map((m) => ({ sys: m.value, dia: m.value2 as number, date: m.date }));
  const lastBp = bpPoints[bpPoints.length - 1];
  const cat = lastBp ? bpCategory(lastBp.sys, lastBp.dia) : null;
  const mine = [rhr(c), bp(c), activity(c)].filter((x): x is NonNullable<typeof x> => !!x);
  const rate = pulse?.value ?? 70;
  const perDay = beatsPerDay(rate);
  const ph = PHASES.find((p) => p[0] === phase)!;

  return (
    <PlateShell
      id="heart"
      title={
        <>
          The heart, <em>two pumps in one</em>
        </>
      }
      lead={
        <>
          A muscle about the size of a fist that beats around 100,000 times a day. Its right side pumps blood through the lungs to pick up oxygen; its left side pumps that blood to every other part of the body. {S(["openstaxHeart"])}
        </>
      }
    >
      <Section label="Structure" title={<>Four chambers, <em>four valves</em></>} lead="Drawn as if you are facing someone, so their right side is on your left. Blue is blood low in oxygen, orange is blood rich in it.">
        <div className="plate-grid">
          <Diagram
            title="Frontal section"
            caption={
              <span className="dg-legend">
                <span>
                  <i className="lg-poor" /> Low in oxygen
                </span>
                <span>
                  <i className="lg-rich" /> Rich in oxygen
                </span>
                <span>Tap a part or a number.</span>
              </span>
            }
          >
            <svg className="dg dg-heart" viewBox="0 0 640 580" role="img" aria-labelledby="hx-t hx-d">
              <title id="hx-t">The heart in a frontal section, with 14 numbered parts</title>
              <desc id="hx-d">The right atrium and right ventricle on the left of the drawing hold blood low in oxygen; the left atrium and the thicker left ventricle on the right hold blood rich in oxygen. The venae cavae enter the right atrium, the pulmonary artery leaves the right ventricle, the pulmonary veins enter the left atrium and the aorta leaves the left ventricle and arches over the top.</desc>
              <HeartDrawing hl={partHl} onPick={(id) => setSel(sel === id ? null : id)} />
              <Tags items={KEY} sel={sel} hl={(id) => partHl.has(id)} onPick={(id) => setSel(sel === id ? null : id)} />
            </svg>
          </Diagram>
          <div className="plate-side">
            <h3 className="plate-h3">{info ? info.name : "Parts of the heart"}</h3>
            <p className="plate-p">{info ? info.text : "Valves are one-way doors. Each chamber's exit has one, so blood can only move forward: body, right atrium, right ventricle, lungs, left atrium, left ventricle, body."}</p>
            <ol className="key-list">
              {KEY.map((k, i) => (
                <li key={k.id}>
                  <button type="button" aria-pressed={sel === k.id} onClick={() => setSel(sel === k.id ? null : k.id)} onPointerEnter={() => setHover(k.id)} onPointerLeave={() => setHover(null)} onFocus={() => setHover(k.id)} onBlur={() => setHover(null)}>
                    <span className="kl-n">{pad(i + 1)}</span>
                    <span>{k.name}</span>
                  </button>
                </li>
              ))}
            </ol>
            <div className="plate-inplace">
              <p className="cell-k">Where it sits</p>
              <Figure sys="cardiovascular" box={[-130, 220, 260, 210]} sex={sex} compact height={[200, 200]} title="The heart in the chest, between the lungs, tilted to the left" partClass={(id) => (id === "heart" ? "is-sel" : "is-dim")} />
              <p className="plate-note">Behind the breastbone, between the lungs, with its tip pointing down and to the left.</p>
            </div>
          </div>
        </div>
        <Numbers
          items={[
            { k: "Weight", v: "250–350 g", note: "About the size of a fist; larger in men.", src: ["openstaxHeart"] },
            { k: "Pumped at rest", v: "~5 L a min", note: "About 70 mL a beat at about 75 beats a minute.", src: ["openstaxCardiac"] },
            { k: "Resting rate", v: "60–100", note: "Beats a minute in adults. Fitter hearts beat slower.", src: ["ahaHeartRate"] },
            { k: "Beats a day", v: "~100,000", note: "70 a minute × 60 × 24 = 100,800." },
          ]}
        />
      </Section>

      <Section tone="alt" label="Blood flow" title={<>One drop, <em>two circuits</em></>} lead="Follow a drop of blood through the heart. It passes through twice on each trip around the body: once to go to the lungs, once to go to everything else.">
        <div className="plate-grid journey">
          <div className="journey-fig hx-frame">
            <svg className="dg dg-heart" viewBox="0 0 640 580" role="img" aria-label={`Blood flow, step ${at + 1}: ${FLOW[at].title}`}>
              <HeartDrawing hl={flowHl} flow={FLOW[at]} />
            </svg>
          </div>
          <Stepper steps={FLOW} at={at} onAt={setAt} label="Steps of blood through the heart" playable />
        </div>
      </Section>

      <Section label="The beat" title={<>The heart's own <em>wiring</em></>} lead="Every beat starts with an electrical signal made inside the heart itself; nerves and hormones only speed it up or slow it down. An ECG picks up that signal from the skin.">
        <div className="plate-grid">
          <Diagram
            title="Conduction"
            tools={
              <div className="df-tools">
                <Seg label="Show" value={phase} options={PHASES.map(([k, n]) => [k, n] as [Phase, string])} onChange={(v) => (setPlaying(false), setPhase(v))} />
                <button type="button" className="ghost small" aria-pressed={playing} onClick={() => setPlaying(!playing)}>
                  {playing ? "Pause" : "Play"}
                </button>
              </div>
            }
            caption={<Ecg phase={phase} />}
          >
            <svg className="dg dg-heart" viewBox="0 0 640 580" role="img" aria-label={`The conduction system, during the ${ph[1]}: ${ph[2]}`}>
              <HeartDrawing hl={new Set()} conduction={phase} />
            </svg>
          </Diagram>
          <div className="plate-side">
            <p className="st-k">{ph[1]}</p>
            <h3 className="plate-h3">{ph[2]}</h3>
            <p className="plate-p">{ph[3]}</p>
            <p className="plate-note">
              The heart is wired so the atria always finish before the ventricles start, and both sides beat together. Descriptions follow {S(["openstaxAP"])}
            </p>
          </div>
        </div>
      </Section>

      <Section tone="alt" label="Your heart" title={<>What your data <em>says</em></>} lead="Two numbers worth knowing: your resting pulse and your blood pressure. Both are easy to measure at home.">
        <div className="plate-grid plate-grid-even">
          <div className="panel quiet">
            <p className="cell-k">Blood pressure, last 12 months</p>
            {bpPoints.length ? (
              <>
                <BpMap points={bpPoints} />
                <p className="plate-note">
                  Latest {lastBp.sys}/{lastBp.dia} on {fmtShort(lastBp.date)}: {cat?.label.toLowerCase()}. {S(["aha2025"])}
                </p>
              </>
            ) : (
              <p className="muted plate-empty">
                Add a blood pressure reading on the{" "}
                <a className="link" href={href("/body")}>
                  Body page
                </a>{" "}
                to see where it falls.
              </p>
            )}
          </div>
          <div className="plate-side">
            <div className="panel quiet beats">
              <p className="cell-k">Your heart today</p>
              <p className="num">{fmtNum(Math.round(perDay / 1000))},000</p>
              <p className="plate-p">
                beats in a day at {pulse ? `your resting pulse of ${fmtNum(pulse.value)}` : "a typical 70"} a minute, about {fmtNum(Math.round((perDay * 365) / 1e6))} million a year.
                {!pulse && " Log your resting pulse on the Body page to use your own."}
              </p>
            </div>
            <YourPart items={mine} empty="Log your resting pulse, blood pressure and active minutes to see them here." />
          </div>
        </div>
      </Section>

      <Section label="Look after it" title={<>Small habits, <em>big returns</em></>}>
        <ol className="steps care-steps">
          <li>
            <span>
              <b>Move most days.</b> Aim for 150–300 minutes of moderate activity a week, such as brisk walking, plus muscle strengthening on two days. {S(["who2020"])}
            </span>
          </li>
          <li>
            <span>
              <b>Know your blood pressure.</b> Below 120/80 is normal; from 130/80 it counts as high. High blood pressure rarely causes symptoms, so measure it. {S(["aha2025"])}
            </span>
          </li>
          <li>
            <span>
              <b>Sleep 7 hours or more</b> on a regular basis. {S(["aasm2015"])}
            </span>
          </li>
          <li>
            <span>
              <b>Act fast on warning signs.</b> Chest pain, pressure or tightness, pain spreading to the arm, jaw or back, sudden breathlessness or fainting: call emergency services.
            </span>
          </li>
        </ol>
      </Section>
    </PlateShell>
  );
}
