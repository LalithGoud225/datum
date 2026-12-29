import { useState } from "react";
import { farPointCm, meridians } from "../../lib/anatomy";
import { fmtLong, today } from "../../lib/dates";
import { astigmatismLabel, axisOrientation, axisText, diopter, latestRx, noteAdd, refractionLabel, rxStatus, sphericalEquivalent } from "../../lib/eyes";
import { useDatum } from "../../lib/store";
import type { EyeRx, EyeSide } from "../../lib/types";
import { AxisDial } from "../../ui/charts";
import { Sources } from "../../ui/kit";
import { href } from "../../ui/router";
import { smooth, type Pt } from "../geom";
import { eyeBreaks, farPoints, screens, type MineCtx } from "../personal";
import { Diagram, Numbers, PlateShell, Section, Seg, Tags, YourPart, pad } from "../shared";

const S = (ids: string[]) => <Sources ids={ids} compact />;

/* ───────── Structure: a right eye cut across, seen from above, front to the left ───────── */

const EC: Pt = [340, 210];
const polar = (deg: number, r: number): Pt => [EC[0] + r * Math.cos((deg * Math.PI) / 180), EC[1] + r * Math.sin((deg * Math.PI) / 180)];
const arc = (r: number, from: number, to: number) => {
  const a = polar(from, r);
  const b = polar(to, r);
  return `M${a[0].toFixed(1)} ${a[1].toFixed(1)}A${r} ${r} 0 ${Math.abs(to - from) > 180 ? 1 : 0} 1 ${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
};

/* The sclera (r 150 round the centre) meets the cornea (r 98 round x 260) at the limbus. */
const SCLERA = "M219.4 120.8A150 150 0 1 1 219.4 299.2";
const CORNEA = "M219.4 120.8A98 98 0 0 0 219.4 299.2";
const AQUEOUS = "M219.4 120.8A98 98 0 0 0 219.4 299.2L224 294L224 126Z";
/* The optic disc sits 16 degrees to the nose side of the fovea; the nerve leaves through a gap in the inner coats. */
const DISC_DEG = 16;
const CHOROID = [arc(143, -126, DISC_DEG - 4), arc(143, DISC_DEG + 4, 126)];
const RETINA = [arc(137, -124, DISC_DEG - 3), arc(137, DISC_DEG + 3, 124)];
const FOVEA = arc(137, -5, 5);
const DISC = polar(DISC_DEG, 137);
const NERVE = `M${DISC[0].toFixed(1)} ${DISC[1].toFixed(1)}C510 259 560 270 640 280`;
const LENS = "M247 156C268 156 271 190 271 210C271 230 268 264 247 264C226 264 223 230 223 210C223 190 226 156 247 156Z";
/* The ciliary body: a wedge on the inside of the wall, from the iris root back to where the choroid begins. */
const CILIARY = "M225 121.7A145 145 0 0 1 258.9 89.8C254 104 252 122 246 136C242 142 234 140 228 134C224 130 223 126 225 121.7Z";
const CILIARY_B = "M225 298.3A145 145 0 0 0 258.9 330.2C254 316 252 298 246 284C242 278 234 280 228 286C224 290 223 294 225 298.3Z";
const ZONULES = "M236 136L240 157M243 138L247 156M249 134L254 157M236 284L240 263M243 282L247 264M249 286L254 263";
const IRIS = "M221 128L223 186M221 292L223 234";

/* Two of the muscles that turn the eye: each wraps the globe from where it attaches, then runs back toward the apex of the eye socket. */
const APEX: Pt = [900, 270];
function tangentDeg(r: number, side: -1 | 1): number {
  const dx = APEX[0] - EC[0];
  const dy = APEX[1] - EC[1];
  return ((Math.atan2(dy, dx) + side * Math.acos(r / Math.hypot(dx, dy))) * 180) / Math.PI;
}
const towardApex = (p: Pt, x: number): Pt => [x, p[1] + ((x - p[0]) / (APEX[0] - p[0])) * (APEX[1] - p[1])];
const xy = (p: Pt) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
function rectus(side: -1 | 1): string {
  const ins = 115 * side;
  const to = tangentDeg(164, side);
  const ti = tangentDeg(148, side);
  const outer = [0, 1, 2, 3].map((i) => polar(ins + ((to - ins) * i) / 3, 157 + (7 * i) / 3));
  return `${smooth(outer, false)}L${xy(towardApex(polar(to, 164), 640))}L${xy(towardApex(polar(ti, 148), 640))}L${xy(polar(ti, 148))}A148 148 0 0 ${side < 0 ? 0 : 1} ${xy(polar(ins, 148))}Z`;
}
const MUSCLES = [rectus(-1), rectus(1)];
/* Rays from a distant point bend at the cornea's surface and meet at the fovea. */
const RAYS = [196, 210, 224].map((y) => {
  const bx = 260 - Math.sqrt(98 * 98 - (y - 210) ** 2);
  return `M40 ${y}L${bx.toFixed(1)} ${y}L${polar(0, 137)[0].toFixed(1)} 210`;
});

type EyeId = "cornea" | "aqueous" | "iris" | "pupil" | "lens" | "ciliary" | "vitreous" | "retina" | "fovea" | "disc" | "nerve" | "choroid" | "sclera";

const KEY: Array<{ id: EyeId; name: string; text: string; tag: Pt; at: Pt }> = [
  { id: "cornea", name: "Cornea", text: "The clear front window. Its curve does most of the focusing: about 43 of the eye's 60 or so dioptres.", tag: [66, 132], at: [168, 176] },
  { id: "aqueous", name: "Aqueous humour", text: "A watery fluid that fills the front of the eye, nourishes the cornea and lens and keeps the eye's shape.", tag: [66, 300], at: [194, 254] },
  { id: "iris", name: "Iris", text: "The coloured ring of muscle that widens or narrows the pupil to control how much light gets in.", tag: [120, 56], at: [222, 154] },
  { id: "pupil", name: "Pupil", text: "The hole in the iris. It shrinks in bright light and widens in the dark.", tag: [66, 250], at: [218, 228] },
  { id: "lens", name: "Lens", text: "Adds the fine focus, about 20 dioptres, and changes shape to focus on near things.", tag: [176, 404], at: [246, 250] },
  { id: "ciliary", name: "Ciliary muscle", text: "A ring of muscle that holds the lens on fine fibres. When it tightens, the fibres slacken and the lens rounds up to focus on near things.", tag: [226, 26], at: [244, 118] },
  { id: "vitreous", name: "Vitreous humour", text: "The clear gel that fills most of the eyeball. Floaters are the shadows of small clumps in it.", tag: [336, 26], at: [356, 150] },
  { id: "retina", name: "Retina", text: "The light-sensitive lining at the back of the eye. Its rods and cones turn light into nerve signals.", tag: [452, 28], at: polar(-52, 137) },
  { id: "fovea", name: "Fovea", text: "A small pit at the centre of the retina, packed with cones. It gives your sharpest vision, so your eyes turn to put whatever you look at on it.", tag: [580, 196], at: polar(0, 137) },
  { id: "disc", name: "Optic disc", text: "Where the optic nerve leaves the eye. It has no light sensors, so each eye has a blind spot that the brain fills in.", tag: [560, 360], at: DISC },
  { id: "nerve", name: "Optic nerve", text: "Carries the signals from the retina to the brain.", tag: [612, 236], at: [604, 276] },
  { id: "choroid", name: "Choroid", text: "A layer rich in blood vessels between the retina and the sclera; it feeds the outer retina.", tag: [486, 392], at: polar(36, 143) },
  { id: "sclera", name: "Sclera", text: "The tough white outer coat that gives the eye its shape. The muscles that move the eye attach to it.", tag: [290, 404], at: polar(128, 150) },
];
const KEY_BY_ID = new Map(KEY.map((k) => [k.id, k]));

function EyeDrawing({ focus, onPick }: { focus: EyeId | null; onPick: (id: EyeId) => void }) {
  const hl = (id: EyeId) => (focus === id ? " is-hl" : "");
  const pick = (id: EyeId) => ({ onClick: () => onPick(id) });
  return (
    <svg className="dg dg-eye" viewBox="0 0 640 420" role="img" aria-labelledby="ey-t ey-d">
      <title id="ey-t">An eye cut across, with 13 numbered parts</title>
      <desc id="ey-d">Light enters from the left through the clear cornea, crosses the watery aqueous humour, passes the pupil in the coloured iris, and is focused by the lens, which hangs from the ciliary muscle. It crosses the clear vitreous gel and lands on the retina, sharpest at the fovea. The optic nerve leaves the back of the eye at the optic disc. The choroid and the tough white sclera wrap the outside.</desc>
      {MUSCLES.map((d) => (
        <path key={d} className="ey-muscle" d={d} />
      ))}
      <path className="ey-sc-o" d={SCLERA} />
      <path className={`ey-nv-o${hl("nerve")}`} d={NERVE} />
      <path className={`ey-sclera${hl("sclera")}`} d={SCLERA} />
      <path className={`ey-nerve${hl("nerve")}`} d={NERVE} />
      <path className="ey-vessel is-v" d="M486 246C520 255 566 265 640 273" />
      <path className="ey-vessel is-a" d="M486 254C520 264 566 276 640 287" />
      <circle className={`ey-vit${hl("vitreous")}`} cx={EC[0]} cy={EC[1]} r={137} {...pick("vitreous")} />
      <path className={`ey-aq${hl("aqueous")}`} d={AQUEOUS} {...pick("aqueous")} />
      {CHOROID.map((d) => (
        <path key={d} className={`ey-choroid${hl("choroid")}`} d={d} />
      ))}
      {RETINA.map((d) => (
        <path key={d} className={`ey-retina${hl("retina")}`} d={d} />
      ))}
      <path className={`ey-fovea${hl("fovea")}`} d={FOVEA} />
      <circle className={`ey-disc${hl("disc")}`} cx={DISC[0]} cy={DISC[1]} r={6} />
      <path className={`ey-cornea${hl("cornea")}`} d={CORNEA} />
      <path className="ey-zon" d={ZONULES} />
      <path className={`ey-cil${hl("ciliary")}`} d={CILIARY} {...pick("ciliary")} />
      <path className={`ey-cil${hl("ciliary")}`} d={CILIARY_B} {...pick("ciliary")} />
      <path className={`ey-lens${hl("lens")}`} d={LENS} {...pick("lens")} />
      <path className={`ey-iris${hl("iris")}`} d={IRIS} />
      <path className={`ey-pupil${hl("pupil")}`} d="M223 190V230" />
      <g className="ey-rays">
        {RAYS.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <text className="ey-k" x={40} y={184}>
        LIGHT
      </text>
      <text className="ey-k" x={520} y={124} transform="rotate(22 520 124)">
        EYE MUSCLE
      </text>
      <g className="ey-hit">
        <path d={CORNEA} {...pick("cornea")} />
        <path d={SCLERA} {...pick("sclera")} />
        {CHOROID.map((d) => (
          <path key={d} d={d} style={{ strokeWidth: 8 }} {...pick("choroid")} />
        ))}
        {RETINA.map((d) => (
          <path key={d} d={d} style={{ strokeWidth: 8 }} {...pick("retina")} />
        ))}
        <path d={FOVEA} style={{ strokeWidth: 14 }} {...pick("fovea")} />
        <circle cx={DISC[0]} cy={DISC[1]} r={12} {...pick("disc")} />
        <path d={IRIS} style={{ strokeWidth: 12 }} {...pick("iris")} />
        <path d="M223 192V228" style={{ strokeWidth: 12 }} {...pick("pupil")} />
        <path d={NERVE} style={{ strokeWidth: 34 }} {...pick("nerve")} />
      </g>
      <Tags items={KEY} sel={focus} onPick={onPick} />
    </svg>
  );
}

/* ───────── Focusing ───────── */

type OMode = "normal" | "short" | "astig" | "fixed";

const OPT_TEXT: Record<OMode, [string, string]> = {
  normal: ["In focus", "The cornea and lens bend the light from a distant point so that it comes together again in a single point on the retina."],
  short: ["Short sight (myopia)", "The eye is a little too long for its focusing power, so light from far away comes together in front of the retina and has spread out again by the time it lands. Distant things blur; near things can still be sharp."],
  astig: ["Astigmatism", "The cornea is curved more steeply in one direction than the other, more like the back of a spoon than a ball. Light lined up one way focuses at a different depth from light lined up the other way, so a point smears into a streak."],
  fixed: ["Corrected", "A minus lens, thinner in the middle, spreads the light slightly before it reaches the eye, so the focus lands back on the retina. The SPH number on a prescription is the power of that lens, in dioptres."],
};

const FRONT = 190;
const RY = 124;

function Optics({ mode }: { mode: OMode }) {
  const long = mode === "short" || mode === "fixed";
  const back = long ? 500 : 470;
  const cx = (FRONT + back) / 2;
  const rx = (back - FRONT) / 2;
  /* The cornea joins the wall 70 above and below the axis and bulges 35 in front of it. */
  const lx = cx - rx * Math.sqrt(1 - (70 / RY) ** 2);
  const corneaX = (h: number) => {
    const t = (h + 70) / 140;
    return lx - 140 * t * (1 - t);
  };
  const wall = `M${lx.toFixed(1)} 80A${rx} ${RY} 0 1 1 ${lx.toFixed(1)} 220`;
  const ra = (50 * Math.PI) / 180;
  const retina = `M${(cx + rx * Math.cos(ra)).toFixed(1)} ${(150 - RY * Math.sin(ra)).toFixed(1)}A${rx} ${RY} 0 0 1 ${(cx + rx * Math.cos(ra)).toFixed(1)} ${(150 + RY * Math.sin(ra)).toFixed(1)}`;
  const hs = [-44, -22, 0, 22, 44];
  const rays = (fx: number, spread: number, cls: string) =>
    hs.map((h) => {
      const hc = h * spread;
      const bx = corneaX(hc);
      const start = mode === "fixed" ? `M0 ${150 + h}L96 ${150 + h}L${bx.toFixed(1)} ${150 + hc}` : `M0 ${150 + h}L${bx.toFixed(1)} ${150 + hc}`;
      const t = (back - bx) / (fx - bx);
      return <path key={`${cls}${h}`} className={cls} d={`${start}L${fx} 150L${back} ${(150 + hc * (1 - t)).toFixed(1)}`} />;
    });
  const set =
    mode === "normal"
      ? rays(back, 1, "op-ray")
      : mode === "short"
        ? rays(446, 1, "op-ray")
        : mode === "fixed"
          ? rays(back, 1.25, "op-ray")
          : [...rays(420, 1, "op-ray"), ...rays(back, 1, "op-ray is-2")];
  return (
    <svg className="dg dg-optics" viewBox="0 0 640 300" role="img" aria-label={`${OPT_TEXT[mode][0]}: ${OPT_TEXT[mode][1]}`}>
      <path className="op-eye" d={`${wall}Q${(lx - 70).toFixed(1)} 150 ${lx.toFixed(1)} 80Z`} />
      <path className="op-retina" d={retina} />
      <path className="op-cornea" d={`M${lx.toFixed(1)} 80Q${(lx - 70).toFixed(1)} 150 ${lx.toFixed(1)} 220`} />
      <path className="op-lens" d="M242 102C260 102 262 130 262 150C262 170 260 198 242 198C224 198 222 170 222 150C222 130 224 102 242 102Z" />
      {mode === "fixed" && <path className="op-glasses" d="M86 84C98 84 92 120 92 150C92 180 98 216 86 216H106C94 216 100 180 100 150C100 120 94 84 106 84Z" />}
      <g>{set}</g>
      {mode === "astig" && (
        <g className="op-legend">
          <path className="op-ray" d="M24 22H52" />
          <text x={60} y={26}>
            ONE WAY
          </text>
          <path className="op-ray is-2" d="M24 42H52" />
          <text x={60} y={46}>
            THE OTHER WAY
          </text>
        </g>
      )}
      <text className="op-k" x={cx + rx * Math.cos(ra) + 6} y={150 + RY * Math.sin(ra) + 22} textAnchor="middle">
        {long ? "RETINA, LONGER EYE" : "RETINA"}
      </text>
      {mode === "fixed" && (
        <text className="op-k" x={96} y={240} textAnchor="middle">
          GLASSES
        </text>
      )}
      <g transform="translate(582 156)">
        <text className="op-k" y={-56} dy="-1.25em" textAnchor="middle">
          A POINT
        </text>
        <text className="op-k" y={-56} textAnchor="middle">
          LOOKS LIKE
        </text>
        <rect className="op-box" x={-44} y={-48} width={88} height={96} rx={6} />
        {mode === "astig" ? <ellipse className="op-spot is-blur" rx={4} ry={26} /> : mode === "short" ? <circle className="op-spot is-blur" r={24} /> : <circle className="op-spot" r={4} />}
      </g>
    </svg>
  );
}

/* ───────── Your prescription: how far you see sharply without glasses ───────── */

const TICKS: Array<[number, string]> = [
  [10, "10 cm"],
  [25, "25 cm"],
  [50, "50 cm"],
  [100, "1 m"],
  [200, "2 m"],
  [500, "5 m"],
  [1000, "10 m"],
];

function sideRange(side: EyeSide): { near: number | null; far: number | null } {
  const [weak, strong] = meridians(side.sph, side.cyl ?? 0);
  return { near: farPointCm(strong), far: farPointCm(weak) };
}

const fmtCm = (cm: number) => (cm >= 100 ? `${(cm / 100).toFixed(1)} m` : `${Math.round(cm)} cm`);

function FarScale({ rx }: { rx: EyeRx }) {
  const W = 600;
  const L = 96;
  const R = 24;
  const x = (cm: number) => L + ((Math.log10(Math.min(Math.max(cm, 10), 1000)) - 1) / 2) * (W - L - R);
  const rows: Array<[string, EyeSide]> = [
    ["Right", rx.od],
    ["Left", rx.os],
  ];
  const label = (side: EyeSide) => {
    const r = sideRange(side);
    if (r.near === null) return "no short sight to blur the distance";
    if (r.far === null) return `sharp to ${fmtCm(r.near)}, lines in one direction sharp beyond`;
    if (Math.abs(r.near - r.far) > 1) return `sharp to ${fmtCm(r.near)}, lines in one direction sharp to ${fmtCm(r.far)}`;
    return `sharp to about ${fmtCm(r.far)}`;
  };
  return (
    <figure className="far">
      <svg className="far-chart" viewBox={`0 0 ${W} 150`} role="img" aria-label={`How far you see sharply without glasses. Right eye: ${label(rx.od)}. Left eye: ${label(rx.os)}.`}>
        <defs>
          <pattern id="far-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" className="far-hatch-bg" />
            <path d="M0 0V6" className="far-hatch-ln" />
          </pattern>
        </defs>
        {TICKS.map(([cm, t]) => (
          <g key={cm} className="far-tick">
            <path d={`M${x(cm)} 18V114`} />
            <text x={x(cm)} y={132} textAnchor="middle">
              {t}
            </text>
          </g>
        ))}
        {rows.map(([name, side], i) => {
          const y = 30 + i * 46;
          const r = sideRange(side);
          const near = r.near ?? 1000;
          const far = r.far ?? 1000;
          return (
            <g key={name}>
              <text className="far-name" x={0} y={y + 18}>
                {name.toUpperCase()}
              </text>
              <rect className="far-sharp" x={L} y={y} width={x(near) - L} height={26} rx={4}>
                <title>{`${name} eye: sharp to ${fmtCm(near)}`}</title>
              </rect>
              {far > near + 1 && (
                <rect className="far-part" x={x(near) + 2} y={y} width={x(far) - x(near) - 2} height={26}>
                  <title>{`${name} eye: lines in one direction sharp to ${fmtCm(far)}`}</title>
                </rect>
              )}
              {far < 1000 && (
                <rect className="far-blur" x={x(far) + 2} y={y} width={W - R - x(far) - 2} height={26}>
                  <title>{`${name} eye: blurred beyond ${fmtCm(far)}`}</title>
                </rect>
              )}
            </g>
          );
        })}
      </svg>
      <figcaption className="far-legend">
        <span>
          <i className="far-sw is-sharp" /> Sharp
        </span>
        <span>
          <i className="far-sw is-part" /> Sharp in one direction (astigmatism)
        </span>
        <span>
          <i className="far-sw is-blur" /> Blurred
        </span>
      </figcaption>
    </figure>
  );
}

function RxPanel({ rx, asOf }: { rx: EyeRx; asOf: string }) {
  const st = rxStatus(rx, asOf);
  const add = noteAdd(rx);
  const sides: Array<[string, string, EyeSide]> = [
    ["OD", "Right eye", rx.od],
    ["OS", "Left eye", rx.os],
  ];
  return (
    <div className="panel quiet ey-rxp">
      <p className="cell-k">Your prescription, tested {fmtLong(rx.examDate)}</p>
      <div className="ey-rx-eyes">
        {sides.map(([code, name, side]) => {
          const se = sphericalEquivalent(side);
          const orient = axisOrientation(side);
          return (
            <div key={code} className="ey-rx-eye">
              <p className="ey-rx-k">
                {code} <span className="muted">{name}</span>
              </p>
              <dl className="ey-rx-nums">
                <div>
                  <dt>SPH</dt>
                  <dd>{diopter(side.sph)}</dd>
                </div>
                <div>
                  <dt>CYL</dt>
                  <dd>{side.cyl ? diopter(side.cyl) : "—"}</dd>
                </div>
                <div>
                  <dt>AXIS</dt>
                  <dd>{side.cyl ? axisText(side.axis) : "—"}</dd>
                </div>
              </dl>
              <AxisDial axis={side.cyl ? side.axis : undefined} label={name} />
              <p className="plate-note">
                {refractionLabel(se)}
                {side.cyl ? `; ${astigmatismLabel(side.cyl).toLowerCase()} astigmatism${orient ? `, ${orient}` : ""}` : ""}.
              </p>
            </div>
          );
        })}
      </div>
      <FarScale rx={rx} />
      <ul className="ey-rx-notes">
        <li>
          <b>SPH</b> is the main lens power in dioptres: minus for short sight, plus for long sight. <b>CYL</b> adds power in one direction to correct astigmatism, and <b>AXIS</b> says which direction, in degrees. {S(["eyerounds"])}
        </li>
        <li>
          Sharp distance is 100 ÷ the lens power in centimetres, for the short-sighted; with astigmatism there are two, one for each direction.
        </li>
        {add && (
          <li>
            Your exam notes mention a <b>{add} add</b>: extra power for close work such as screens and reading.
          </li>
        )}
        <li>
          Next exam due <b>{fmtLong(st.examDue)}</b>
          {st.examOverdue ? ", which has passed." : "."} The prescription itself runs to {fmtLong(st.expiry)}. {S(["aoa2023"])}
        </li>
      </ul>
    </div>
  );
}

/* ───────── Plate ───────── */

export default function Eye() {
  const state = useDatum();
  const asOf = today();
  const [sel, setSel] = useState<EyeId | null>(null);
  const [hover, setHover] = useState<EyeId | null>(null);
  const [mode, setMode] = useState<OMode>("normal");
  const focus = hover ?? sel;
  const info = sel ? KEY_BY_ID.get(sel) : undefined;
  const pick = (id: EyeId) => setSel(sel === id ? null : id);
  const rx = latestRx(state);
  const c: MineCtx = { state, asOf };
  const mine = [...farPoints(c), eyeBreaks(c), screens(c)].filter((x): x is NonNullable<typeof x> => !!x);

  return (
    <PlateShell
      id="eye"
      title={
        <>
          The eye, <em>a living camera</em>
        </>
      }
      lead={
        <>
          The cornea and lens focus light on the retina, which turns it into signals for the brain. Most of the focusing is done by the cornea, before light even reaches the lens. {S(["openstaxEye", "eyerounds"])}
        </>
      }
    >
      <Section label="Structure" title={<>Window, lens, <em>screen</em></>} lead="Follow the light from the clear cornea at the front to the retina at the back, where the image forms.">
        <div className="plate-grid">
          <Diagram title="Cut across, from above" caption="A right eye seen from above, with the front on the left. Tap a part or a number.">
            <EyeDrawing focus={focus} onPick={pick} />
          </Diagram>
          <div className="plate-side">
            <h3 className="plate-h3">{info ? info.name : "Parts of the eye"}</h3>
            <p className="plate-p">{info ? info.text : "Light passes through four clear layers, the cornea, the aqueous humour, the lens and the vitreous, before it reaches the light-sensitive retina."}</p>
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
            { k: "Focusing power", v: "~60 D", note: "Dioptres, for the whole eye.", src: ["eyerounds"] },
            { k: "From the cornea", v: "~43 D", note: "About two-thirds of it.", src: ["eyerounds"] },
            { k: "From the lens", v: "~20 D", note: "And it can add more for near work.", src: ["eyerounds"] },
          ]}
        />
      </Section>

      <Section tone="alt" label="Focusing" title={<>Why things <em>blur</em></>} lead="A sharp image needs the light from each point to meet again in one point on the retina. Compare a normal eye with short sight and astigmatism, and see how glasses fix them.">
        <div className="plate-grid">
          <Diagram
            title="Light from a distant point"
            tools={
              <Seg
                label="Show"
                value={mode}
                options={[
                  ["normal", "Normal"],
                  ["short", "Short sight"],
                  ["astig", "Astigmatism"],
                  ["fixed", "Corrected"],
                ]}
                onChange={setMode}
              />
            }
            caption="The drawing exaggerates the differences so they are easy to see."
          >
            <Optics mode={mode} />
          </Diagram>
          <div className="plate-side">
            <h3 className="plate-h3">{OPT_TEXT[mode][0]}</h3>
            <p className="plate-p">
              {OPT_TEXT[mode][1]} {S(["eyerounds"])}
            </p>
          </div>
        </div>
      </Section>

      <Section label="Your eyes" title={<>Reading <em>your prescription</em></>} lead="What the numbers on your prescription mean, and how far you can see sharply without your glasses.">
        <div className="plate-grid plate-grid-even">
          {rx ? (
            <RxPanel rx={rx} asOf={asOf} />
          ) : (
            <div className="panel quiet">
              <p className="cell-k">Your prescription</p>
              <p className="muted plate-empty">
                Add your glasses prescription on the{" "}
                <a className="link" href={href("/body#rx")}>
                  Body page
                </a>{" "}
                to see what its numbers mean for your eyes.
              </p>
            </div>
          )}
          <YourPart items={mine} empty="Add a prescription, or log eye breaks and screen time, to see them here." />
        </div>
      </Section>

      <Section tone="alt" label="Look after them" title={<>Breaks, checks, <em>quick action</em></>}>
        <ol className="steps care-steps">
          <li>
            <span>
              <b>Every 20 minutes of screen work,</b> look at something 20 feet (6 m) away for 20 seconds, and keep the screen about an arm's length away. {S(["aao2020"])}
            </span>
          </li>
          <li>
            <span>
              <b>Keep the reminders on.</b> Reminders to take these breaks eased eye strain, but the benefit faded once they stopped. {S(["talens2023"])}
            </span>
          </li>
          <li>
            <span>
              <b>Have an eye exam every year</b> between 18 and 64. {S(["aoa2023"])}
            </span>
          </li>
          <li>
            <span>
              <b>See an eye doctor or go to the emergency room right away</b> for a sudden increase in floaters, flashes of light, or a shadow or curtain over part of your vision: these can mean a detached retina. {S(["neiDetach"])}
            </span>
          </li>
        </ol>
      </Section>
    </PlateShell>
  );
}
