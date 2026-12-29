import { useMemo, useState } from "react";
import { today } from "../../lib/dates";
import { useDatum } from "../../lib/store";
import { Sources } from "../../ui/kit";
import { href } from "../../ui/router";
import { pathPoints, type Pt } from "../geom";
import { activity, steps, type MineCtx } from "../personal";
import { Diagram, Numbers, pad, PlateShell, Section, Seg, Tags, useCycle, useReducedMotion, YourPart } from "../shared";

const S = (ids: string[]) => <Sources ids={ids} compact />;

/* ───────── Drawing: the lungs from the front, viewer's left is the body's right ───────── */

const LUNG_R =
  "M228 96C196 100 168 140 152 200C136 262 126 340 120 410C116 450 124 478 146 488C176 470 196 456 220 456C246 456 268 462 282 470C290 420 288 380 292 340C280 320 278 300 290 284C296 250 290 200 284 160C276 120 256 96 228 96Z";
const LUNG_L =
  "M412 96C444 100 472 140 488 200C504 262 514 340 520 410C524 450 516 478 494 486C474 474 460 462 440 462C410 462 388 466 372 472C376 452 386 440 398 430C380 410 362 380 360 350C358 320 362 300 352 284C346 250 350 200 356 160C364 120 384 96 412 96Z";
// Follows the bases of the lungs; the right dome sits a little higher, over the liver.
const DIAPHRAGM = "M84 520C104 510 124 502 146 494C172 484 196 465 220 465C248 465 270 472 290 482C302 488 312 490 320 490C330 490 344 486 360 481C380 476 410 471 440 471C466 471 482 480 496 490C516 502 536 510 556 520";

const LOBE_POLY: Record<string, string> = {
  rul: "0,0 320,0 320,284 288,286 140,298 0,300",
  rml: "140,298 288,286 320,284 320,560 240,560 222,462 190,420 160,360",
  rll: "0,300 140,298 160,360 190,420 222,462 240,560 0,560",
  lul: "320,0 640,0 640,268 502,268 470,340 440,410 422,468 410,560 320,560",
  lll: "640,268 502,268 470,340 440,410 422,468 410,560 640,560",
};
const FISSURES = ["M140 298C190 292 240 288 288 286", "M136 300C150 340 186 410 222 462", "M502 268C484 320 450 400 422 468"];

interface Branch {
  d: string;
  w: number;
}

function inside(p: Pt, poly: Pt[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

function edgeDistance(p: Pt, poly: Pt[]): number {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % poly.length];
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(p[0] - ax - t * dx, p[1] - ay - t * dy));
  }
  return best;
}

/**
 * A space-filling airway tree. Each airway splits in two, the way real bronchi do about 23 times;
 * here every split divides the patch of lung it serves into two fans of equal size, which spreads
 * the branches evenly, as the real tree does.
 */
function fill(out: Branch[], tips: Pt[], from: Pt, pts: Pt[], w: number) {
  if (pts.length <= 2) {
    for (const p of pts) {
      out.push({ d: `M${from[0].toFixed(1)} ${from[1].toFixed(1)}L${p[0].toFixed(1)} ${p[1].toFixed(1)}`, w: Math.max(1, w) });
      tips.push(p);
    }
    return;
  }
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
  const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  const base = Math.atan2(cy - from[1], cx - from[0]);
  const ang = (p: Pt) => {
    let a = Math.atan2(p[1] - from[1], p[0] - from[0]) - base;
    while (a > Math.PI) a -= 2 * Math.PI;
    while (a < -Math.PI) a += 2 * Math.PI;
    return a;
  };
  const sorted = [...pts].sort((a, b) => ang(a) - ang(b));
  const half = Math.ceil(sorted.length / 2);
  for (const group of [sorted.slice(0, half), sorted.slice(half)]) {
    const gx = group.reduce((a, p) => a + p[0], 0) / group.length;
    const gy = group.reduce((a, p) => a + p[1], 0) / group.length;
    const mid: Pt = [from[0] + (gx - from[0]) * 0.55, from[1] + (gy - from[1]) * 0.55];
    out.push({ d: `M${from[0].toFixed(1)} ${from[1].toFixed(1)}L${mid[0].toFixed(1)} ${mid[1].toFixed(1)}`, w });
    fill(out, tips, mid, group, w * 0.74);
  }
}

function lungTargets(d: string, step: number, offset: number): Pt[] {
  const poly = pathPoints(d);
  const out: Pt[] = [];
  for (let y = 100; y < 490; y += step)
    for (let x = 100; x < 540; x += step) {
      const p: Pt = [x + ((Math.round(y / step) % 2) * step) / 2 + offset, y];
      if (inside(p, poly) && edgeDistance(p, poly) > 9) out.push(p);
    }
  return out;
}

function buildTree() {
  const main: Branch[] = [
    { d: "M320 192L282 246", w: 16 },
    { d: "M320 192L374 244", w: 14 },
  ];
  const twigs: Branch[] = [];
  const tips: Pt[] = [];
  fill(twigs, tips, [282, 246], lungTargets(LUNG_R, 25, 0), 9);
  fill(twigs, tips, [374, 244], lungTargets(LUNG_L, 25, 4), 9);
  return { main, lobar: [] as Branch[], twigs, tips };
}

type LungId = "larynx" | "trachea" | "bronchi" | "bronchioles" | "rul" | "rml" | "rll" | "lul" | "lll" | "notch" | "pleura" | "diaphragm";

const KEY: Array<{ id: LungId; name: string; text: string; tag: Pt; at: Pt }> = [
  { id: "larynx", name: "Larynx", text: "The voice box at the top of the windpipe. It holds the vocal folds, and it closes off the airway when you swallow.", tag: [262, 30], at: [308, 34] },
  { id: "trachea", name: "Trachea", text: "The windpipe, held open by C-shaped rings of cartilage. Its lining sweeps mucus and trapped dust up toward the throat.", tag: [378, 120], at: [334, 120] },
  { id: "bronchi", name: "Main bronchi", text: "The two branches of the windpipe, one to each lung. The right one is wider and steeper, so inhaled objects more often end up in the right lung.", tag: [326, 262], at: [300, 222] },
  { id: "bronchioles", name: "Bronchioles", text: "The narrowest airways, about 1 mm across, ending in clusters of air sacs. Their walls are smooth muscle, which tightens in asthma.", tag: [96, 226], at: [176, 240] },
  { id: "rul", name: "Right upper lobe", text: "The right lung has three lobes. The upper one fills the top of the chest, up above the collarbone.", tag: [200, 72], at: [214, 112] },
  { id: "rml", name: "Right middle lobe", text: "A wedge at the front of the right lung, between the horizontal and oblique fissures. The left lung has no middle lobe.", tag: [96, 352], at: [200, 360] },
  { id: "rll", name: "Right lower lobe", text: "The largest part of the right lung, mostly at the back. From the front only its edge shows, along the side and base.", tag: [96, 440], at: [140, 430] },
  { id: "lul", name: "Left upper lobe", text: "Includes the lingula, a tongue-shaped strip that matches the right middle lobe.", tag: [440, 72], at: [426, 112] },
  { id: "lll", name: "Left lower lobe", text: "The lower, back part of the left lung, below the oblique fissure.", tag: [548, 440], at: [496, 430] },
  { id: "notch", name: "Cardiac notch", text: "A dip in the left lung that makes room for the heart, which is why the left lung is the smaller of the two.", tag: [548, 352], at: [372, 400] },
  { id: "pleura", name: "Pleura", text: "Two thin layers around each lung with a film of fluid between them, so the lungs glide against the chest wall as you breathe.", tag: [548, 236], at: [512, 236] },
  { id: "diaphragm", name: "Diaphragm", text: "A dome of muscle under the lungs and the main muscle of breathing. The right side sits higher, above the liver.", tag: [560, 536], at: [520, 503] },
];
const KEY_BY_ID = new Map(KEY.map((k) => [k.id, k]));

function LungDrawing({ view, focus, onPick }: { view: "lobes" | "airways"; focus: LungId | null; onPick: (id: LungId) => void }) {
  const tree = useMemo(buildTree, []);
  const hl = (id: LungId) => (focus === id ? " is-hl" : "");
  return (
    <svg className="dg dg-lungs" viewBox="0 0 640 560" role="img" aria-labelledby="ln-t ln-d">
      <title id="ln-t">The lungs and airways from the front, with 12 numbered parts</title>
      <desc id="ln-d">The windpipe runs down from the voice box and splits into two main bronchi, which branch again and again inside the lungs. The right lung, on the left of the drawing, has three lobes; the left lung has two and a notch for the heart. The dome-shaped diaphragm lies underneath.</desc>
      <defs>
        <clipPath id="ln-clip">
          <path d={LUNG_R} />
          <path d={LUNG_L} />
        </clipPath>
      </defs>
      <g className={`ln is-${view}`}>
        <ellipse className="ln-heart" cx={376} cy={418} rx={70} ry={58} transform="rotate(-24 376 418)" />
        <path className={`ln-pleura${hl("pleura")}`} d={LUNG_R} transform="translate(320 291) scale(1.035) translate(-320 -291)" onClick={() => onPick("pleura")} />
        <path className={`ln-pleura${hl("pleura")}`} d={LUNG_L} transform="translate(320 291) scale(1.035) translate(-320 -291)" onClick={() => onPick("pleura")} />
        <g clipPath="url(#ln-clip)">
          {(Object.keys(LOBE_POLY) as LungId[]).map((id) => (
            <polygon key={id} className={`ln-lobe lb-${id}${hl(id)}`} points={LOBE_POLY[id]} onClick={() => onPick(id)} />
          ))}
          <g className="ln-fiss">
            {FISSURES.map((d) => (
              <path key={d} d={d} />
            ))}
          </g>
          <g className={`ln-twigs${hl("bronchioles")}`}>
            {tree.twigs.map((b, i) => (
              <path key={i} d={b.d} style={{ strokeWidth: b.w }} />
            ))}
          </g>
          <g className="ln-tips">
            {tree.tips.map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r={2.6} />
            ))}
          </g>
        </g>
        <path className="ln-out" d={LUNG_R} />
        <path className="ln-out" d={LUNG_L} />
        <path className={`ln-notch${hl("notch")}`} d="M398 430C380 410 362 380 360 350C358 320 362 300 352 284" />
        {/* airway tubes: drawn hollow, outline then lumen */}
        {(["o", "i"] as const).map((k) => (
          <g key={k} className={`ln-air ln-air-${k}`}>
            <path className={hl("trachea")} d="M320 40V194" style={{ strokeWidth: k === "o" ? 38 : 30 }} />
            {tree.main.map((b) => (
              <path key={b.d} className={hl("bronchi")} d={b.d} style={{ strokeWidth: k === "o" ? b.w + 6 : b.w }} />
            ))}
            {tree.lobar.map((b) => (
              <path key={b.d} className={hl("bronchi")} d={b.d} style={{ strokeWidth: k === "o" ? b.w + 4 : b.w }} />
            ))}
          </g>
        ))}
        <g className="ln-rings">
          {Array.from({ length: 9 }, (_, i) => (
            <path key={i} d={`M306 ${62 + i * 15}H334`} />
          ))}
        </g>
        <path className={`ln-larynx${hl("larynx")}`} d="M300 18H340L344 50C336 58 304 58 296 50Z" onClick={() => onPick("larynx")} />
        <path className={`ln-dia${hl("diaphragm")}`} d={DIAPHRAGM} onClick={() => onPick("diaphragm")} />
        <g className="ln-hit">
          <path d="M320 40V194" style={{ strokeWidth: 40 }} onClick={() => onPick("trachea")} />
          <path d="M320 192L282 246M320 192L374 244" style={{ strokeWidth: 22 }} onClick={() => onPick("bronchi")} />
        </g>
      </g>
      <Tags items={KEY} sel={focus} onPick={onPick} />
    </svg>
  );
}

/* ───────── Breathing ───────── */

type BreathPhase = "in" | "out";
const BREATH_ORDER: readonly BreathPhase[] = ["in", "out"];

function Chest({ phase }: { phase: BreathPhase }) {
  const ins = phase === "in";
  return (
    <svg className={`dg dg-chest is-${phase}`} viewBox="0 0 640 570" role="img" aria-label={ins ? "Breathing in: the diaphragm flattens, the ribs lift and the lungs fill" : "Breathing out: the diaphragm domes up, the ribs drop and the lungs empty"}>
      <g className="ch-ribs">
        {Array.from({ length: 7 }, (_, i) => {
          const y = 150 + i * 44;
          return (
            <g key={i} className="ch-rib" style={{ transformOrigin: `320px ${y - 30}px` }}>
              <path d={`M318 ${y - 30}C250 ${y - 34} 150 ${y - 16} 112 ${y + 30}`} />
              <path d={`M322 ${y - 30}C390 ${y - 34} 490 ${y - 16} 528 ${y + 30}`} />
            </g>
          );
        })}
      </g>
      <path className="ch-spine" d="M320 110V470" />
      <g className="ch-lungs">
        <path d={LUNG_R} />
        <path d={LUNG_L} />
      </g>
      <path className="ch-trachea" d="M320 10V194M320 192L282 246M320 192L374 244" />
      <path className="ch-dia" d={DIAPHRAGM} />
      <g className="ch-air">
        <path d={ins ? "M264 30V100" : "M264 100V30"} markerEnd="url(#ch-arrow)" />
        <path d={ins ? "M376 30V100" : "M376 100V30"} markerEnd="url(#ch-arrow)" />
      </g>
      <g className="ch-dia-arrow">
        <path d={ins ? "M220 404V438" : "M220 438V404"} markerEnd="url(#ch-arrow2)" />
        <path d={ins ? "M440 410V444" : "M440 444V410"} markerEnd="url(#ch-arrow2)" />
      </g>
      <defs>
        <marker id="ch-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="12" markerHeight="12" orient="auto">
          <path d="M0 0L10 5L0 10z" className="ch-head" />
        </marker>
        <marker id="ch-arrow2" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="12" markerHeight="12" orient="auto">
          <path d="M0 0L10 5L0 10z" className="ch-head2" />
        </marker>
      </defs>
      <text className="ch-k" x={320} y={560} textAnchor="middle">
        {ins ? "DIAPHRAGM CONTRACTS AND FLATTENS" : "DIAPHRAGM RELAXES AND DOMES UP"}
      </text>
    </svg>
  );
}

const BREATH_TEXT: Record<BreathPhase, [string, string]> = {
  in: [
    "Breathing in",
    "The diaphragm contracts and flattens, pulling the floor of the chest down, while the muscles between the ribs lift the ribs up and out. The chest gets bigger, so the pressure inside the lungs falls below the air outside, and air flows in.",
  ],
  out: [
    "Breathing out",
    "At rest, breathing out needs no effort: the diaphragm and rib muscles relax, the stretchy lungs spring back, the pressure inside rises above the air outside, and air flows out. During exercise, the belly and rib muscles push it out faster.",
  ],
};

/* ───────── Gas exchange ───────── */

function Alveolus() {
  const sacs: Array<[number, number, number]> = [
    [150, 130, 38],
    [206, 104, 34],
    [214, 172, 40],
    [152, 206, 36],
    [100, 172, 30],
    [262, 140, 30],
    [196, 238, 30],
  ];
  return (
    <div className="alv">
      <svg className="dg" viewBox="0 0 320 320" role="img" aria-labelledby="al-t1 al-d1">
        <title id="al-t1">A cluster of air sacs</title>
        <desc id="al-d1">A cluster of air sacs at the end of a bronchiole, wrapped in capillaries. Blood in the capillaries turns from oxygen-poor to oxygen-rich as it passes the sacs.</desc>
        <path className="al-bronchiole" d="M20 300C60 270 90 250 120 226" />
        <g className="al-sacs">
          {sacs.map(([x, y, r]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r={r} />
          ))}
        </g>
        <g className="al-cap">
          <path className="is-poor" d="M60 120C100 90 140 70 180 66" />
          <path className="is-poor" d="M70 230C90 250 120 262 150 262" />
          <path className="is-mid" d="M180 66C220 60 260 80 280 110" />
          <path className="is-mid" d="M150 262C190 270 230 262 250 230" />
          <path className="is-rich" d="M280 110C300 150 290 200 250 230" />
          <path className="is-mid" d="M120 150C150 160 190 150 230 140" />
        </g>
        <text className="al-k" x={60} y={300}>
          BRONCHIOLE
        </text>
        <text className="al-k" x={100} y={30}>
          AIR SACS (ALVEOLI)
        </text>
      </svg>
      <svg className="dg" viewBox="300 0 340 320" role="img" aria-labelledby="al-t2 al-d2">
        <title id="al-t2">Close-up of the wall between air and blood</title>
        <desc id="al-d2">Oxygen crosses the thin wall from the air in the sac into a red blood cell; carbon dioxide crosses from the blood into the air.</desc>
        <path className="al-zoom" d="M300 120L380 40M300 200L380 290" />
        <rect className="al-box" x={380} y={20} width={240} height={280} />
        <rect className="al-air" x={381} y={21} width={238} height={110} />
        <rect className="al-wall" x={381} y={131} width={238} height={20} />
        <rect className="al-blood" x={381} y={151} width={238} height={148} />
        <ellipse className="al-rbc" cx={500} cy={230} rx={52} ry={24} />
        <text className="al-k" x={396} y={48}>
          AIR IN THE SAC
        </text>
        <text className="al-k" x={396} y={146} style={{ fontSize: 11 }}>
          THIN WALL
        </text>
        <text className="al-k" x={396} y={286}>
          BLOOD IN A CAPILLARY
        </text>
        <path className="al-o2" d="M450 70V206" markerEnd="url(#al-a1)" />
        <path className="al-co2" d="M560 216V82" markerEnd="url(#al-a2)" />
        <text className="al-o2t" x={440} y={96} textAnchor="end">
          O₂
        </text>
        <text className="al-co2t" x={572} y={110}>
          CO₂
        </text>
        <defs>
          <marker id="al-a1" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="13" markerHeight="13" orient="auto">
            <path d="M0 0L10 5L0 10z" className="al-h1" />
          </marker>
          <marker id="al-a2" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="13" markerHeight="13" orient="auto">
            <path d="M0 0L10 5L0 10z" className="al-h2" />
          </marker>
        </defs>
      </svg>
    </div>
  );
}

/* ───────── Plate ───────── */

export default function Lungs() {
  const state = useDatum();
  const asOf = today();
  const [view, setView] = useState<"lobes" | "airways">("lobes");
  const [sel, setSel] = useState<LungId | null>(null);
  const [hover, setHover] = useState<LungId | null>(null);
  const [phase, setPhase] = useState<BreathPhase>("in");
  const [playing, setPlaying] = useState(false);
  const reduced = useReducedMotion();
  useCycle(playing, phase, BREATH_ORDER, setPhase, reduced ? 4000 : 2600);
  const focus = hover ?? sel;
  const info = sel ? KEY_BY_ID.get(sel) : undefined;
  const c: MineCtx = { state, asOf };
  const mine = [activity(c), steps(c)].filter((x): x is NonNullable<typeof x> => !!x);
  const pick = (id: LungId) => setSel(sel === id ? null : id);

  return (
    <PlateShell
      id="lungs"
      title={
        <>
          The lungs, <em>where air meets blood</em>
        </>
      }
      lead={
        <>
          Two spongy organs that bring the air you breathe within a hair's breadth of your blood. Oxygen crosses into it; carbon dioxide crosses out. The airways branch again and again to reach about 480 million tiny air sacs. {S(["ochs2004", "openstaxGasExchange"])}
        </>
      }
    >
      <Section label="Structure" title={<>A tree, <em>upside down</em></>} lead="The windpipe is the trunk, the bronchi are the branches and the air sacs are the leaves.">
        <div className="plate-grid">
          <Diagram
            title="Front view"
            tools={
              <Seg
                label="Show"
                value={view}
                options={[
                  ["lobes", "Lobes"],
                  ["airways", "Airways"],
                ]}
                onChange={setView}
              />
            }
            caption="The right lung, on the left of the drawing, has three lobes; the left has two. Tap a part or a number."
          >
            <LungDrawing view={view} focus={focus} onPick={pick} />
          </Diagram>
          <div className="plate-side">
            <h3 className="plate-h3">{info ? info.name : "Parts of the airway"}</h3>
            <p className="plate-p">{info ? info.text : "Air passes the nose or mouth, the throat and the voice box, then runs down the windpipe and into ever narrower branches until it reaches the air sacs."}</p>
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
          </div>
        </div>
        <Numbers
          items={[
            { k: "Air sacs", v: "~480 million", note: "Range 274–790 million; more in larger lungs.", src: ["ochs2004"] },
            { k: "A quiet breath", v: "~500 mL", note: "About 400 mL in women.", src: ["openstaxBreathing"] },
            { k: "Lobes", v: "3 + 2", note: "Three on the right, two on the left, to leave room for the heart." },
            { k: "Main muscle", v: "Diaphragm", note: "Helped by the muscles between the ribs.", src: ["openstaxBreathing"] },
          ]}
        />
      </Section>

      <Section tone="alt" label="Breathing" title={<>How a breath <em>happens</em></>} lead="Lungs have no muscle of their own to pull air in. The chest around them changes size, and air follows the pressure.">
        <div className="plate-grid">
          <Diagram
            title="Chest, front view"
            tools={
              <div className="df-tools">
                <Seg
                  label="Show"
                  value={phase}
                  options={[
                    ["in", "In"],
                    ["out", "Out"],
                  ]}
                  onChange={(v) => (setPlaying(false), setPhase(v))}
                />
                <button type="button" className="ghost small" aria-pressed={playing} onClick={() => setPlaying(!playing)}>
                  {playing ? "Pause" : "Breathe"}
                </button>
              </div>
            }
          >
            <Chest phase={phase} />
          </Diagram>
          <div className="plate-side">
            <p className="st-k">{phase === "in" ? "Inhale" : "Exhale"}</p>
            <h3 className="plate-h3">{BREATH_TEXT[phase][0]}</h3>
            <p className="plate-p">
              {BREATH_TEXT[phase][1]} {S(["openstaxBreathing"])}
            </p>
            <p className="plate-note">You can override the rhythm on purpose, but you cannot hold your breath for long: rising carbon dioxide in the blood soon forces the next breath.</p>
          </div>
        </div>
      </Section>

      <Section label="Gas exchange" title={<>The swap, by <em>simple diffusion</em></>} lead="Each air sac is wrapped in a mesh of capillaries. The wall between air and blood is extremely thin, so gases simply drift across it, no pumping needed.">
        <Diagram title="Air sacs, and a close-up of their wall" caption={<>Oxygen moves from the air, where there is more of it, into the blood; carbon dioxide moves the other way, for the same reason. {S(["openstaxGasExchange"])}</>} className="df-wide">
          <Alveolus />
        </Diagram>
      </Section>

      <Section tone="alt" label="Your lungs" title={<>Keep them <em>working</em></>} lead="Datum does not measure lung function; a breathing test at a clinic, called spirometry, does. What you can track is the exercise that keeps the whole system fit.">
        <div className="plate-grid plate-grid-even">
          <YourPart items={mine} empty={<>Log active minutes or steps in your <a className="link" href={href("/log")}>daily check-in</a> to see them here.</>} />
          <ol className="steps care-steps">
            <li>
              <span>
                <b>Don't smoke, and avoid other people's smoke.</b> There is no safe level of second-hand smoke. {S(["whoTobacco"])}
              </span>
            </li>
            <li>
              <span>
                <b>Get your heart and lungs working</b> for 150–300 minutes a week. {S(["who2020"])}
              </span>
            </li>
            <li>
              <span>
                <b>See a doctor</b> about a cough lasting more than three weeks, coughing up blood, or getting breathless more easily than you used to. Call emergency services for sudden, severe breathlessness.
              </span>
            </li>
          </ol>
        </div>
      </Section>
    </PlateShell>
  );
}
