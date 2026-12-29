import { useMemo, useState } from "react";
import { ageFrom, fib4, recentLab } from "../../lib/anatomy";
import { fmtShort, today } from "../../lib/dates";
import { classifyLab, fmtLabValue, marker } from "../../lib/labs";
import { useDatum } from "../../lib/store";
import { Mark, Sources } from "../../ui/kit";
import { href } from "../../ui/router";
import Figure from "../Figure";
import { alcohol, lab, waist, type MineCtx } from "../personal";
import { Diagram, Numbers, PlateShell, Section, Seg, YourPart, useDrawnSex } from "../shared";

/* ───────── Drawing: the liver from the front (plate units, y down) ───────── */

const OUTLINE =
  "M62 200C52 128 112 50 214 40C268 34 318 44 352 52C410 64 470 70 530 98C566 114 594 134 588 148C582 160 560 162 534 166C480 172 420 196 372 224C362 230 356 236 346 244C330 256 300 262 282 270C250 286 226 312 196 330C160 350 112 344 88 314C70 290 64 250 62 200Z";

// Boundaries used to cut the segments: hepatic veins fan from the vena cava, the portal plane runs across.
const SEGMENTS: Array<{ id: string; label: string; at: [number, number]; poly: string; name: string; text: string }> = [
  { id: "7", label: "VII", at: [128, 118], poly: "-50,-60 318,-60 318,-30 199.6,175 -50,175", name: "Segment VII", text: "Right posterior section, upper part. It sits high under the diaphragm, at the back of the right lobe." },
  { id: "8", label: "VIII", at: [254, 146], poly: "318,-30 199.6,175 283.2,175", name: "Segment VIII", text: "Right anterior section, upper part, between the right and middle hepatic veins, under the diaphragm." },
  { id: "4a", label: "IVa", at: [332, 152], poly: "318,-60 429,-60 365.4,175 283.2,175 318,-30", name: "Segment IVa", text: "Left medial section, upper part, between the gallbladder line and the falciform ligament." },
  { id: "2", label: "II", at: [476, 112], poly: "429,-60 700,-60 700,118 372.1,150", name: "Segment II", text: "Left lateral section, upper part: the thin left tip of the liver, above the stomach." },
  { id: "3", label: "III", at: [440, 178], poly: "372.1,150 700,118 700,500 277.1,500", name: "Segment III", text: "Left lateral section, lower part, beside the falciform ligament." },
  { id: "4b", label: "IVb", at: [316, 220], poly: "283.2,175 365.4,175 277.1,500 228.1,500", name: "Segment IVb", text: "Left medial section, lower part. This is the quadrate lobe of classic anatomy, next to the gallbladder." },
  { id: "5", label: "V", at: [226, 236], poly: "199.6,175 283.2,175 228.1,500 11.8,500", name: "Segment V", text: "Right anterior section, lower part. The gallbladder lies under it and segment IVb." },
  { id: "6", label: "VI", at: [112, 252], poly: "-50,175 199.6,175 11.8,500 -50,500", name: "Segment VI", text: "Right posterior section, lower part, against the right kidney behind." },
];

const CAUDATE = { id: "1", label: "I", at: [316, 84] as [number, number], name: "Segment I (caudate lobe)", text: "Sits at the back, wrapped around the vena cava, so it is hidden in a front view. Its small veins drain straight into the vena cava." };

const LOBES: Array<{ id: string; name: string; text: string; poly: string; at: [number, number] }> = [
  { id: "right", name: "Right lobe", text: "The bigger lobe on the surface, to the right of the falciform ligament. It holds segments V to VIII and part of IV in the surgical map.", poly: "-50,-60 429,-60 277.1,500 -50,500", at: [190, 170] },
  { id: "left", name: "Left lobe", text: "The thinner lobe that reaches across over the stomach. On the surface it ends at the falciform ligament.", poly: "429,-60 700,-60 700,500 277.1,500", at: [468, 140] },
];

type View = "lobes" | "segments" | "vessels";

function LiverDrawing({ view, sel, onSel }: { view: View; sel: string | null; onSel: (id: string | null) => void }) {
  const regions = view === "segments" ? SEGMENTS : view === "lobes" ? LOBES.map((l) => ({ ...l, label: "" })) : [];
  return (
    <svg className="dg dg-liver" viewBox="0 -40 640 420" role="img" aria-labelledby="lv-t lv-d">
      <title id="lv-t">The liver seen from the front</title>
      <desc id="lv-d">
        {view === "segments"
          ? "The liver divided into Couinaud segments: VII and VI on the far right of the body, VIII and V beside them, IVa and IVb in the middle, II and III in the left lobe. Segment I sits behind, around the vena cava."
          : view === "lobes"
            ? "The right and left lobes, divided on the surface by the falciform ligament, with the gallbladder under the right lobe."
            : "Blood arrives through the portal vein and hepatic artery from below and leaves through three hepatic veins into the vena cava at the top. Bile drains down through the hepatic ducts to the gallbladder and bile duct."}
      </desc>
      <defs>
        <clipPath id="lv-clip">
          <path d={OUTLINE} />
        </clipPath>
      </defs>
      {/* vena cava behind */}
      <path className="dg-behind" d="M298 -40V120M334 -40V120" />
      <path className="dg-out" d={OUTLINE} />
      <g clipPath="url(#lv-clip)">
        {regions.map((r) => (
          <polygon
            key={r.id}
            points={r.poly}
            className={`dg-region${sel === r.id ? " is-sel" : ""}`}
            onClick={() => onSel(sel === r.id ? null : r.id)}
          />
        ))}
        {view === "segments" && (
          <g className="dg-bound" aria-hidden="true">
            <path d="M318 -30L110 330" />
            <path d="M318 -30L262 300" />
            <path d="M402 40L345 250" />
            <path d="M0 175H366" />
            <path d="M372 150L600 128" />
          </g>
        )}
      </g>
      {/* surface landmarks */}
      <path className="dg-lig" d="M400 44C392 110 372 180 346 244" />
      <path className="dg-lig dg-teres" d="M346 244C342 262 338 280 336 300" />
      {/* gallbladder: fundus shows below the edge, the rest lies behind */}
      <path className={`dg-gb${view === "vessels" ? " is-on" : ""}`} d="M246 268C238 290 248 314 264 314C282 314 292 292 284 266" />
      <path className="dg-behind" d="M246 268C250 246 262 232 272 226M284 266C286 248 282 236 278 228" />
      {view === "segments" && (
        <g>
          <ellipse className={`dg-region dg-caudate${sel === "1" ? " is-sel" : ""}`} cx={316} cy={84} rx={26} ry={34} onClick={() => onSel(sel === "1" ? null : "1")} />
          {[...SEGMENTS, CAUDATE].map((s) => (
            <text key={s.id} className={`dg-num${sel === s.id ? " is-sel" : ""}`} x={s.at[0]} y={s.at[1]} textAnchor="middle" dominantBaseline="middle" onClick={() => onSel(sel === s.id ? null : s.id)}>
              {s.label}
            </text>
          ))}
        </g>
      )}
      {view === "lobes" && (
        <g>
          {LOBES.map((l) => (
            <text key={l.id} className={`dg-name${sel === l.id ? " is-sel" : ""}`} x={l.at[0]} y={l.at[1]} textAnchor="middle" onClick={() => onSel(sel === l.id ? null : l.id)}>
              {l.name.toUpperCase()}
            </text>
          ))}
          <text className="dg-lab" x={414} y={36} textAnchor="start">
            FALCIFORM LIGAMENT
          </text>
          <text className="dg-lab" x={300} y={336} textAnchor="end">
            GALLBLADDER
          </text>
          <text className="dg-lab" x={346} y={318} textAnchor="start">
            ROUND LIGAMENT
          </text>
        </g>
      )}
      {view === "vessels" && <Vessels />}
      {view !== "vessels" && (
        <text className="dg-lab" x={344} y={-26} textAnchor="start">
          VENA CAVA (BEHIND)
        </text>
      )}
    </svg>
  );
}

const PORTAL_TREE = [
  "M300 248C280 240 250 232 222 228",
  "M300 248C322 238 350 226 378 208",
  "M222 228C228 200 236 170 244 130C248 110 252 96 258 84",
  "M228 206C236 224 242 244 246 262",
  "M222 228C196 226 168 226 146 228",
  "M162 227C150 200 136 170 120 140C112 124 108 112 104 100",
  "M146 228C128 240 110 256 96 276",
  "M378 208C410 176 444 148 480 126C500 114 520 110 540 112",
  "M392 194C420 192 450 184 486 170",
  "M378 208C370 180 360 150 352 120",
];
const HEPATIC_VEINS = [
  "M316 44C290 76 250 120 214 160C186 192 160 222 132 262",
  "M214 160C190 150 160 140 128 140",
  "M318 44C314 100 300 160 290 214C286 236 282 250 278 262",
  "M320 44C350 64 390 80 430 92C470 104 510 116 548 132",
  "M430 92C444 82 458 74 474 70",
];
const ARTERY = ["M306 254C280 244 252 238 226 236", "M306 254C330 246 356 232 382 214", "M226 236C232 206 240 176 248 136"];
const BILE = ["M292 252C272 236 246 224 220 218", "M296 250C318 230 346 214 372 196", "M220 218C224 190 230 160 238 124"];

function Vessels() {
  return (
    <g aria-hidden="true">
      <g clipPath="url(#lv-clip)">
        {/* veins are drawn hollow: a bright edge around a dark core */}
        {["dg-vein", "dg-vein-core"].map((k) => (
          <g key={k} className={k}>
            {HEPATIC_VEINS.map((d) => (
              <path key={d} d={d} />
            ))}
          </g>
        ))}
        {["dg-portal", "dg-portal-core"].map((k) => (
          <g key={k} className={k}>
            {PORTAL_TREE.map((d) => (
              <path key={d} d={d} />
            ))}
          </g>
        ))}
        <g className="dg-artery">
          {ARTERY.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        <g className="dg-bile">
          {BILE.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
      </g>
      <path className="dg-vein-trunk" d="M317 46V-40" />
      <path className="dg-vein-trunk-core" d="M317 46V-40" />
      <path className="dg-portal-trunk" d="M300 252V380" />
      <path className="dg-portal-trunk-core" d="M300 252V380" />
      {/* the bile duct runs on the body's right of the portal vein, the artery on its left */}
      <path className="dg-artery-trunk" d="M316 380C316 330 314 290 306 256" />
      <path className="dg-bile-trunk" d="M284 380C284 340 286 300 292 256M268 236C274 254 280 270 285 292" />
      <text className="dg-lab" x={330} y={-22}>
        VENA CAVA, TO THE HEART
      </text>
      <text className="dg-lab" x={278} y={350} textAnchor="end">
        BILE DUCT
      </text>
      <text className="dg-lab" x={326} y={348}>
        HEPATIC ARTERY
      </text>
      <text className="dg-lab" x={326} y={372}>
        PORTAL VEIN
      </text>
    </g>
  );
}

const VIEW_TEXT: Record<View, { title: string; body: string }> = {
  lobes: {
    title: "Two lobes on the surface",
    body: "From the front, a fold of tissue called the falciform ligament divides a big right lobe from a smaller left one. Underneath sit two small extra lobes, the caudate and the quadrate, and the gallbladder.",
  },
  segments: {
    title: "Eight segments inside",
    body: "Surgeons divide the liver by its plumbing, not its surface. Each of the eight Couinaud segments has its own branch of the portal vein, hepatic artery and bile duct, so one can be removed and the rest keeps working. The true right and left halves split along a line from the gallbladder to the vena cava, not along the falciform ligament.",
  },
  vessels: {
    title: "Blood in, bile out",
    body: "Blood comes in at the bottom, through the portal vein from the gut and the hepatic artery from the aorta, and spreads through the liver. It leaves at the top through three hepatic veins into the vena cava. Bile travels the other way, down through the hepatic ducts to the gallbladder and the duodenum.",
  },
};

/* ───────── Drawing: one lobule ───────── */

const HEX = (r: number, cx = 200, cy = 180) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
  });

function Lobule({ flow, zones }: { flow: "blood" | "bile"; zones: boolean }) {
  const corners = HEX(150);
  const spokes = useMemo(() => {
    const out: string[] = [];
    for (let i = 0; i < 24; i++) {
      const a = (Math.PI * 2 * i) / 24 - Math.PI / 2;
      const r1 = 22;
      const r2 = 150 * (Math.cos(Math.PI / 6) / Math.cos(((a + Math.PI / 2) % (Math.PI / 3)) - Math.PI / 6));
      const wob = (i % 2 ? 6 : -6) * 0.6;
      const x1 = 200 + r1 * Math.cos(a);
      const y1 = 180 + r1 * Math.sin(a);
      const x2 = 200 + (r2 - 14) * Math.cos(a);
      const y2 = 180 + (r2 - 14) * Math.sin(a);
      const mx = (x1 + x2) / 2 + wob * Math.cos(a + Math.PI / 2);
      const my = (y1 + y2) / 2 + wob * Math.sin(a + Math.PI / 2);
      out.push(flow === "blood" ? `M${x2.toFixed(1)} ${y2.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}` : `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`);
    }
    return out;
  }, [flow]);
  const pts = (r: number) => HEX(r).map((p) => p.join(",")).join(" ");
  return (
    <svg className="dg dg-lobule" viewBox="-30 0 470 360" role="img" aria-labelledby="lb-t lb-d">
      <title id="lb-t">A liver lobule</title>
      <desc id="lb-d">
        {flow === "blood"
          ? "A six-sided lobule. At each corner a portal triad brings in blood; it flows inward through channels between plates of liver cells to the central vein in the middle."
          : "A six-sided lobule. Bile made by the liver cells flows outward in tiny channels to the bile ductules at the six corners."}
      </desc>
      {zones && (
        <g className="dg-zones" aria-hidden="true">
          <polygon points={pts(150)} className="z1" />
          <polygon points={pts(100)} className="z2" />
          <polygon points={pts(52)} className="z3" />
        </g>
      )}
      <polygon points={pts(150)} className="dg-hex" />
      <g className="dg-cords" aria-hidden="true">
        {spokes.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      <g className={`dg-flow is-${flow}`} aria-hidden="true">
        {spokes.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      <circle cx={200} cy={180} r={14} className="dg-cv" />
      {corners.map(([x, y], i) => (
        <g key={i} className="dg-triad" transform={`translate(${x} ${y})`}>
          <circle r={9} className="tv" cx={-4} cy={1} />
          <circle r={4.5} className="ta" cx={8} cy={-6} />
          <circle r={4.5} className="tb" cx={8} cy={7} />
        </g>
      ))}
      <path className="dg-leader" d="M336 98L356 70H366" />
      <text className="dg-lab" x={370} y={74}>
        PORTAL
      </text>
      <text className="dg-lab" x={370} y={92}>
        TRIAD
      </text>
      <path className="dg-leader" d="M214 180H252L268 206H286" />
      <text className="dg-lab" x={290} y={210}>
        CENTRAL VEIN
      </text>
    </svg>
  );
}

/* ───────── Drawing: two blood supplies ───────── */

function Supply() {
  return (
    <svg className="dg dg-supply" viewBox="0 0 760 262" role="img" aria-labelledby="su-t su-d">
      <title id="su-t">The liver's two blood supplies</title>
      <desc id="su-d">About three quarters of the liver's blood arrives through the portal vein from the gut, spleen and pancreas; about a quarter through the hepatic artery from the aorta. All of it leaves through the hepatic veins to the vena cava and the heart.</desc>
      <path className="su-flow su-portal" d="M190 72C262 72 262 104 330 104" style={{ strokeWidth: 30 }} />
      <path className="su-flow su-artery" d="M190 192C262 192 262 156 330 156" style={{ strokeWidth: 10 }} />
      <path className="su-flow su-out" d="M480 130H600" style={{ strokeWidth: 40 }} />
      <g className="su-box">
        <rect x={10} y={40} width={180} height={64} />
        <rect x={10} y={160} width={180} height={64} />
        <rect x={330} y={66} width={150} height={128} className="su-liver" />
        <rect x={600} y={98} width={150} height={64} />
      </g>
      <text className="su-t" x={26} y={68}>GUT, SPLEEN,</text>
      <text className="su-t" x={26} y={90}>PANCREAS</text>
      <text className="su-t" x={26} y={198}>AORTA</text>
      <text className="su-k" x={260} y={30} textAnchor="middle">PORTAL VEIN</text>
      <text className="su-t" x={260} y={48} textAnchor="middle">~75%</text>
      <text className="su-k" x={260} y={230} textAnchor="middle">HEPATIC ARTERY</text>
      <text className="su-t" x={260} y={248} textAnchor="middle">~25%</text>
      <text className="su-big" x={405} y={126} textAnchor="middle">LIVER</text>
      <text className="su-t" x={405} y={150} textAnchor="middle">SINUSOIDS</text>
      <text className="su-k" x={540} y={76} textAnchor="middle">HEPATIC</text>
      <text className="su-k" x={540} y={94} textAnchor="middle">VEINS</text>
      <text className="su-t" x={614} y={126}>VENA CAVA</text>
      <text className="su-t" x={614} y={148}>TO HEART</text>
    </svg>
  );
}

/* ───────── Your liver ───────── */

function Fib4Gauge({ value }: { value: number }) {
  const max = 4;
  const pct = (v: number) => `${(Math.min(v, max) / max) * 100}%`;
  return (
    <div className="gauge" role="img" aria-label={`FIB-4 ${value.toFixed(2)} on a scale from 0 to 4: below 1.3 is low, 1.3 to 2.67 is in between, above 2.67 is high`}>
      <div className="gauge-k" aria-hidden="true">
        <span style={{ width: pct(1.3) }}>Low</span>
        <span style={{ width: `calc(${pct(2.67)} - ${pct(1.3)})` }}>In between</span>
        <span>High</span>
      </div>
      <div className="gauge-bar" aria-hidden="true">
        <i className="g-low" style={{ width: pct(1.3) }} />
        <i className="g-mid" style={{ width: `calc(${pct(2.67)} - ${pct(1.3)})` }} />
        <i className="g-high" />
        <b className="g-mark" style={{ left: pct(value) }} />
      </div>
      <div className="gauge-t" aria-hidden="true">
        {[0, 1.3, 2.67, 4].map((t) => (
          <span key={t} style={{ left: pct(t) }}>
            {t === 4 ? "4+" : t}
          </span>
        ))}
      </div>
    </div>
  );
}

const PANEL: Array<{ key: string; what: string; high: string }> = [
  { key: "alt", what: "An enzyme inside liver cells.", high: "Liver cells under strain: fatty liver, alcohol, viral hepatitis, some medicines. Hard exercise can raise it for a few days." },
  { key: "ast", what: "An enzyme in liver, muscle and heart.", high: "The same causes as ALT, plus muscle injury. AST well above ALT can point to alcohol or scarring." },
  { key: "alp", what: "An enzyme from the bile ducts and bone.", high: "Blocked or inflamed bile ducts, or fast bone turnover, as in growing teenagers or a healing fracture." },
  { key: "ggt", what: "An enzyme from the bile ducts.", high: "Alcohol, fatty liver, bile duct problems, some medicines. It shows whether a high ALP comes from the liver." },
  { key: "bili", what: "The yellow pigment from old red cells, cleared into bile.", high: "Bile not draining, the liver not clearing it, or red cells breaking down faster. A mild rise on its own is often Gilbert's syndrome, which is harmless." },
  { key: "albumin", what: "The main protein the liver makes for the blood.", high: "Low, not high, is the concern: long-term liver disease, protein lost through the kidneys, or poor nutrition." },
  { key: "platelets", what: "Clotting cells from the bone marrow.", high: "Low can be a late sign of scarring, as blood backs up into the spleen and platelets pool there." },
];

export default function Liver() {
  const state = useDatum();
  const asOf = today();
  const [sex] = useDrawnSex();
  const [view, setView] = useState<View>("segments");
  const [sel, setSel] = useState<string | null>(null);
  const [flow, setFlow] = useState<"blood" | "bile">("blood");
  const [zones, setZones] = useState(true);
  const c: MineCtx = { state, asOf };

  const selInfo =
    view === "segments" ? [...SEGMENTS, CAUDATE].find((s) => s.id === sel) : view === "lobes" ? LOBES.find((l) => l.id === sel) : undefined;

  const age = ageFrom(state.profile, asOf);
  const ast = recentLab(state, "ast", asOf);
  const alt = recentLab(state, "alt", asOf);
  const plt = recentLab(state, "platelets", asOf);
  const f4 = age && ast && alt && plt ? fib4(age, ast.value, alt.value, plt.value) : null;
  const mine = [alcohol(c), waist(c), lab(c, "alt"), lab(c, "ast"), lab(c, "ggt")].filter((x): x is NonNullable<typeof x> => !!x);
  const missing = [!age && "your birth year (in Settings)", !ast && "AST", !alt && "ALT", !plt && "platelets"].filter(Boolean) as string[];

  return (
    <PlateShell
      id="liver"
      title={
        <>
          The liver, <em>the body's chemical plant</em>
        </>
      }
      lead={
        <>
          Your largest gland, about 1.5 kg, tucked under the right ribs. It gets blood from two directions, makes bile, builds blood proteins, stores fuel and vitamins, and clears drugs, alcohol and waste. It is also the only solid organ that can grow back.{" "}
          <Sources ids={["openstaxLiver", "michalopoulos2021"]} compact />
        </>
      }
    >
      <Section label="Structure" title={<>Lobes on the outside, <em>segments</em> inside</>}>
        <div className="plate-grid">
          <Diagram
            title="Front view"
            tools={
              <Seg
                label="Show"
                value={view}
                options={[
                  ["lobes", "Lobes"],
                  ["segments", "Segments"],
                  ["vessels", "Vessels"],
                ]}
                onChange={(v) => (setView(v), setSel(null))}
              />
            }
            caption={
              view === "vessels" ? (
                <span className="dg-legend">
                  <span><i className="lg-portal" /> Portal vein, from the gut</span>
                  <span><i className="lg-artery" /> Hepatic artery</span>
                  <span><i className="lg-vein" /> Hepatic veins, out</span>
                  <span><i className="lg-bile" /> Bile ducts</span>
                </span>
              ) : view === "segments" ? (
                "Tap a segment. Roman numerals follow the Couinaud system surgeons use; the dashed oval is segment I, hidden behind."
              ) : (
                "Tap a lobe. Dashed lines are behind the liver."
              )
            }
          >
            <LiverDrawing view={view} sel={sel} onSel={setSel} />
          </Diagram>
          <div className="plate-side">
            <h3 className="plate-h3">{selInfo ? selInfo.name : VIEW_TEXT[view].title}</h3>
            <p className="plate-p">{selInfo ? selInfo.text : VIEW_TEXT[view].body}</p>
            {selInfo && (
              <button type="button" className="textbtn" onClick={() => setSel(null)}>
                Back to the overview
              </button>
            )}
            <div className="plate-inplace">
              <p className="cell-k">Where it sits</p>
              <Figure
                sys="digestive"
                box={[-182, 318, 360, 250]}
                sex={sex}
                compact
                height={[210, 210]}
                title="The liver in place, under the right ribs, above the stomach and right kidney"
                partClass={(id) => (id === "liver" ? "is-sel" : id === "gallbladder" || id === "bileDucts" ? undefined : "is-dim")}
              />
              <p className="plate-note">Under the diaphragm and the right ribs, above the stomach and right kidney, with the gallbladder tucked underneath.</p>
            </div>
          </div>
        </div>
        <Numbers
          items={[
            { k: "Weight", v: "~1.5 kg", note: "The largest gland in the body.", src: ["openstaxLiver"] },
            { k: "Bile made", v: "~1 L a day", note: "Most bile salts are recycled back from the gut.", src: ["openstaxLiver"] },
            { k: "Blood from the gut", v: "~75%", note: "The rest, oxygen-rich, through the hepatic artery.", src: ["statpearlsLiver"] },
            { k: "Regrowth", v: "Yes", note: "The only solid organ that restores its size after part is removed.", src: ["michalopoulos2021"] },
          ]}
        />
      </Section>

      <Section
        tone="alt"
        label="Inside"
        title={
          <>
            A million <em>lobules</em>
          </>
        }
        lead="Under a microscope the liver is built from tiny six-sided units. Blood flows in from the corners, past plates of liver cells, to a vein in the middle. Bile flows the opposite way, out to the corners."
      >
        <div className="plate-grid">
          <Diagram
            title="One lobule, about 1 mm across"
            tools={
              <>
                <Seg
                  label="Flow"
                  value={flow}
                  options={[
                    ["blood", "Blood in"],
                    ["bile", "Bile out"],
                  ]}
                  onChange={setFlow}
                />
              </>
            }
            caption={
              <span className="dg-legend">
                <span><i className="lg-portal" /> Portal venule</span>
                <span><i className="lg-artery" /> Arteriole</span>
                <span><i className="lg-bile" /> Bile ductule</span>
                <span><i className="lg-cv" /> Central vein</span>
              </span>
            }
          >
            <Lobule flow={flow} zones={zones} />
          </Diagram>
          <div className="plate-side">
            <h3 className="plate-h3">{flow === "blood" ? "Blood: corners to centre" : "Bile: centre to corners"}</h3>
            <p className="plate-p">
              {flow === "blood"
                ? "At each corner a portal triad carries a branch of the portal vein, a branch of the hepatic artery and a bile ductule. Blood from the first two mixes and seeps inward through leaky channels called sinusoids, so every liver cell can take nutrients and toxins out of it. It drains into the central vein, which joins the hepatic veins."
                : "Each liver cell pours bile into tiny channels between neighbouring cells. These run outward, against the blood, to the bile ductules at the corners, which join into the hepatic ducts and carry bile to the gallbladder and gut."}
            </p>
            <label className="check plate-check">
              <input type="checkbox" checked={zones} onChange={(e) => setZones(e.target.checked)} /> Show the three zones
            </label>
            <ol className="zone-list">
              <li>
                <i className="zsw z1" aria-hidden="true" />
                <b>Zone 1</b>, by the corners, gets the most oxygen and does most of the energy-hungry work, such as making glucose.
              </li>
              <li>
                <i className="zsw z2" aria-hidden="true" />
                <b>Zone 2</b> sits between.
              </li>
              <li>
                <i className="zsw z3" aria-hidden="true" />
                <b>Zone 3</b>, by the central vein, gets the least oxygen and does most of the drug and alcohol processing, so it is often the first to be damaged by them.
              </li>
            </ol>
          </div>
        </div>
      </Section>

      <Section label="Blood supply" title={<>Two ways <em>in</em>, one way out</>} lead="Most organs get blood from an artery. The liver also gets all the blood leaving the gut, so it sees what you absorbed before the rest of the body does.">
        <Diagram title="Where the liver's blood comes from" caption={<>Share of blood flow, from StatPearls. <Sources ids={["statpearlsLiver"]} compact /></>} className="df-wide">
          <Supply />
        </Diagram>
      </Section>

      <Section tone="paper" label="Jobs" title={<>What the liver <em>does</em></>} lead="Hundreds of jobs; these are the big ones.">
        <div className="cells three jobs">
          {[
            ["Makes bile", "About a litre a day. Bile salts break fat into droplets small enough for enzymes to digest, and most are recycled.", ["openstaxLiver"]],
            ["Keeps blood sugar steady", "Stores glucose as glycogen after a meal and releases it between meals. When stores run low it can make new glucose."],
            ["Builds blood proteins", "Albumin, which holds water in the blood, and most of the factors that make blood clot."],
            ["Handles fat", "Makes cholesterol and packs fats into the lipoproteins, LDL and HDL, measured on a lipid test."],
            ["Clears drugs and waste", "Breaks down alcohol, medicines and used hormones, and turns ammonia from protein into urea for the kidneys to remove."],
            ["Recycles red cells", "Clears bilirubin from old red cells into bile. When that fails, skin and eyes turn yellow: jaundice."],
            ["Stores", "Glycogen, iron, copper and vitamins A, D and B12."],
            ["Guards the gate", "Immune cells lining its channels catch bacteria that cross from the gut into the portal blood."],
            ["Grows back", "After injury or surgery the remaining liver regrows to its former size.", ["michalopoulos2021"]],
          ].map(([t, d, s]) => (
            <div key={t as string}>
              <h3>{t as string}</h3>
              <p>
                {d as string} {s ? <Sources ids={s as string[]} compact /> : null}
              </p>
            </div>
          ))}
        </div>
      </Section>

      <Section
        label="Your liver"
        title={
          <>
            What your data <em>says</em>
          </>
        }
        lead="A liver usually gives no symptoms until it is badly damaged, so blood tests and simple scores are how problems are found early."
        id="yours"
      >
        <div className="plate-grid plate-grid-even">
          <div className="panel quiet fib4">
            <p className="cell-k">FIB-4 scarring score</p>
            {f4 ? (
              <>
                <p className="num">{f4.value.toFixed(2)}</p>
                <p className="status">
                  <Mark status={f4.level} />
                  {f4.label}
                </p>
                <Fib4Gauge value={f4.value} />
                <p className="plate-note">
                  From your age ({age}), AST {fmtLabValue(ast!)}, ALT {fmtLabValue(alt!)} and platelets {fmtLabValue(plt!)}. Below 1.3 (2.0 if you are 65 or over) makes advanced scarring unlikely; between 1.3 and 2.67 usually leads to a
                  liver stiffness scan. <Sources ids={["sterling2006", "rinella2023"]} compact />
                </p>
              </>
            ) : (
              <p className="plate-empty muted">
                FIB-4 needs your age, AST, ALT and platelets from one blood test. Missing: {missing.join(", ")}.{" "}
                <a className="link" href={href("/body#labs")}>
                  Add lab results
                </a>
                .
              </p>
            )}
          </div>
          <div>
            <YourPart
              items={mine}
              empty={
                <>
                  Log drinks in your check-ins and add your waist and liver tests on the{" "}
                  <a className="link" href={href("/body")}>
                    Body page
                  </a>{" "}
                  to see them here.
                </>
              }
            />
          </div>
        </div>
      </Section>

      <Section tone="paper" label="Liver panel" title={<>Reading a <em>liver test</em></>} lead="The usual liver panel measures enzymes that leak from stressed cells, and products the liver makes or clears. One value a little out of range is common and often means nothing; patterns and trends matter.">
        <div className="sheet-scroll">
          <table className="sheet ev-table panel-table">
            <caption>Liver panel · what each result means</caption>
            <thead>
              <tr>
                <th scope="col">Test</th>
                <th scope="col">What it is</th>
                <th scope="col">Out of range can mean</th>
                <th scope="col">Your latest</th>
              </tr>
            </thead>
            <tbody>
              {PANEL.map((row) => {
                const def = marker(row.key)!;
                const r = recentLab(state, row.key, asOf, 3650);
                const v = r ? classifyLab(r, state.profile) : null;
                return (
                  <tr key={row.key}>
                    <td>{def.name}</td>
                    <td className="wrap" data-k="What it is">{row.what}</td>
                    <td className="wrap" data-k="Out of range can mean">{row.high}</td>
                    <td className="pt-plate" data-k="Your latest">
                      {r && v ? (
                        <span className="status">
                          <Mark status={v.level} />
                          {fmtLabValue(r)} {def.unit} · {fmtShort(r.date)}
                        </span>
                      ) : (
                        <span className="muted">None yet</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="plate-note">
          Healthy ALT limits are lower than many labs print: about 29–33 U/L for men and 19–25 for women. <Sources ids={["kwo2017"]} compact />
        </p>
      </Section>

      <Section
        label="Look after it"
        title={
          <>
            Fatty liver is <em>common</em> and reversible
          </>
        }
        lead={
          <>
            About 30% of adults worldwide have extra fat in the liver, usually without knowing it. It tracks waist size, blood sugar and triglycerides, and it is the main reason liver tests drift up. <Sources ids={["younossi2023"]} compact />
          </>
        }
      >
        <ol className="steps care-steps">
          <li>
            <span>
              <b>Lose a little if you carry extra.</b> Losing 3–5% of body weight reduces liver fat; 7–10% improves inflammation and even scarring. <Sources ids={["chalasani2018"]} compact />
            </span>
          </li>
          <li>
            <span>
              <b>Move most days.</b> Exercise alone can reduce liver fat, even before the scales move. <Sources ids={["chalasani2018", "who2020"]} compact />
            </span>
          </li>
          <li>
            <span>
              <b>Keep alcohol low.</b> The liver breaks down almost all of it, and zone 3 cells take the strain. Less is better.
            </span>
          </li>
          <li>
            <span>
              <b>Take medicines as directed.</b> Painkillers such as paracetamol (acetaminophen) are safe at the labelled dose and harmful above it; the same goes for many supplements.
            </span>
          </li>
          <li>
            <span>
              <b>Check, don't guess.</b> A yearly blood test with ALT, AST and platelets lets you track FIB-4 here.
            </span>
          </li>
        </ol>
      </Section>
    </PlateShell>
  );
}
