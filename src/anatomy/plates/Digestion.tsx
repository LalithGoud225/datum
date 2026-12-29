import { useMemo, useState, type ReactNode } from "react";
import { today } from "../../lib/dates";
import { useDatum } from "../../lib/store";
import { Sources } from "../../ui/kit";
import { href } from "../../ui/router";
import Figure, { type FigureLabel } from "../Figure";
import { GUT_ROUTE } from "../figure";
import { smooth, type Pt } from "../geom";
import { partLabel } from "../parts";
import { alcohol, veg, water, type MineCtx } from "../personal";
import { Diagram, PlateShell, Section, Stepper, YourPart, useDrawnSex, type Step } from "../shared";

interface Stop extends Step {
  parts: string[];
  at: Pt;
}

const S = (ids: string[]) => <Sources ids={ids} compact />;

const STOPS: Stop[] = [
  {
    key: "mouth",
    name: "Mouth",
    title: "Mouth: chew and wet",
    parts: ["mouth", "salivary"],
    at: [0, 152],
    body: (
      <p>
        Teeth cut and grind the food while the tongue mixes it with saliva. Saliva softens it and starts digesting starch with the enzyme amylase. The tongue then rolls each mouthful into a soft ball, the bolus, and pushes it back to be
        swallowed.
      </p>
    ),
    meta: [
      ["Time", "Seconds to a minute"],
      ["Breaks down", "Starch, with salivary amylase"],
      ["Absorbs", "Almost nothing"],
    ],
  },
  {
    key: "swallow",
    name: "Oesophagus",
    title: "Swallowing: a one-way trip",
    parts: ["pharynx", "esophagus"],
    at: [8, 352],
    body: (
      <p>
        Swallowing starts on purpose and finishes by reflex. The soft palate seals off the nose, the epiglottis folds over the windpipe, and waves of muscle, called peristalsis, carry the bolus down the oesophagus. A ring of muscle at the
        bottom opens to let it into the stomach, then closes against the acid.
      </p>
    ),
    meta: [
      ["Time", "A few seconds"],
      ["Breaks down", "Nothing new"],
      ["Absorbs", "Nothing"],
    ],
  },
  {
    key: "stomach",
    name: "Stomach",
    title: "Stomach: acid and churning",
    parts: ["stomach"],
    at: [82, 470],
    body: (
      <p>
        The stomach stretches to hold the meal, then churns it with hydrochloric acid and the enzyme pepsin, which starts on protein. The acid also kills most germs, and a thick layer of mucus stops the stomach digesting itself. What
        leaves is a soupy liquid called chyme, let into the intestine a little at a time through the pyloric valve.
      </p>
    ),
    meta: [
      ["Time", <>2–5 hours {S(["lee2014"])}</>],
      ["Acidity", <>pH 1.5–2.5 {S(["openstaxBioDigestion"])}</>],
      ["Holds", <>Up to about 4 litres {S(["openstaxStomach"])}</>],
      ["Breaks down", "Protein, with pepsin"],
      ["Absorbs", "A little water, alcohol and some medicines"],
    ],
  },
  {
    key: "duodenum",
    name: "Duodenum",
    title: "Duodenum: the helpers join in",
    parts: ["duodenum", "gallbladder", "bileDucts", "pancreas"],
    at: [-62, 515],
    body: (
      <p>
        The first stretch of small intestine, about 25 cm long, is where the liver and pancreas pour in their juices. Bicarbonate from the pancreas neutralises the acid. Bile from the liver, stored in the gallbladder, breaks fat into tiny
        droplets. Pancreatic enzymes then work on all three foods: amylase on starch, trypsin on protein, lipase on fat. {S(["openstaxLiver"])}
      </p>
    ),
    meta: [
      ["Breaks down", "Starch, protein and fat"],
      ["Absorbs", "Most of the iron and much of the calcium"],
    ],
  },
  {
    key: "absorb",
    name: "Small intestine",
    title: "Jejunum and ileum: absorption",
    parts: ["smallIntestine"],
    at: [16, 604],
    body: (
      <p>
        Enzymes on the intestine's lining finish the job: sugars down to glucose, fructose and galactose, proteins to amino acids. Folds, finger-like villi and microscopic microvilli give an enormous surface to absorb through. Sugars and
        amino acids enter tiny blood vessels and go to the liver in the portal vein. Fats are repacked into particles called chylomicrons and enter the lymph instead. The last part, the ileum, takes back bile salts and vitamin B12.
      </p>
    ),
    meta: [
      ["Time", <>2–6 hours {S(["lee2014"])}</>],
      ["Surface", <>About 30 m² {S(["helander2014"])}</>],
      ["Fluid passing through", <>About 8–9 litres a day {S(["kiela2016"])}</>],
    ],
  },
  {
    key: "liver",
    name: "Liver",
    title: "Liver: the first stop for nutrients",
    parts: ["liver", "portalVein"],
    at: [-92, 430],
    body: (
      <>
        <p>
          Blood leaving the gut goes to the liver before anywhere else. The liver takes what it needs: it stores glucose as glycogen, builds proteins from amino acids, and clears toxins and drugs before the blood goes on to the heart. Fats
          skip this step; they travel in the lymph and join the blood near the heart.
        </p>
        <p>
          <a className="link" href={href("/anatomy/liver")}>
            Plate 02: the liver
          </a>
        </p>
      </>
    ),
    meta: [["Share of the liver's blood from the gut", <>About 75% {S(["statpearlsLiver"])}</>]],
  },
  {
    key: "colon",
    name: "Large intestine",
    title: "Colon: water and bacteria",
    parts: ["colon", "appendix"],
    at: [118, 560],
    body: (
      <p>
        What reaches the colon is mostly fibre, water and bacteria. The colon slowly absorbs most of the remaining water and salts, so the contents firm up. Its bacteria ferment fibre we cannot digest into short-chain fatty acids, which
        feed the colon's lining, and make some vitamin K.
      </p>
    ),
    meta: [
      ["Time", <>10–59 hours {S(["lee2014"])}</>],
      ["Water", <>About 1.5 litres in, 0.1 litre out a day {S(["kiela2016"])}</>],
      ["Bacteria", <>About 38 trillion in the body, most of them here {S(["sender2016"])}</>],
    ],
  },
  {
    key: "rectum",
    name: "Rectum",
    title: "Rectum: storage and exit",
    parts: ["rectum"],
    at: [0, 716],
    body: (
      <p>
        Stool collects in the rectum until it stretches enough to send the urge to go. The inner ring of muscle relaxes by reflex; the outer ring is under your control, so you can wait for a suitable moment.
      </p>
    ),
    meta: [["Mouth to here", <>10–73 hours in healthy adults {S(["lee2014"])}</>]],
  },
];

const PORTAL_ROUTE: Pt[] = [
  [20, 600],
  [-4, 560],
  [-24, 520],
  [-40, 486],
  [-66, 452],
  [-92, 430],
];

function nearest(p: Pt): number {
  let best = 0;
  let bd = Infinity;
  GUT_ROUTE.forEach((q, i) => {
    const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2;
    if (d < bd) {
      bd = d;
      best = i;
    }
  });
  return best;
}

function Journey({ at }: { at: number }) {
  const stop = STOPS[at];
  const liverStop = stop.key === "liver";
  const end = liverStop ? nearest(STOPS[4].at) : nearest(stop.at);
  const route = smooth(GUT_ROUTE.slice(0, end + 1), false);
  return (
    <g className="gut" aria-hidden="true">
      <path className="gut-route" d={route} />
      {liverStop && <path className="gut-portal" d={smooth(PORTAL_ROUTE, false)} />}
      <g className="gut-bolus" style={{ transform: `translate(${stop.at[0]}px, ${stop.at[1]}px)` }}>
        <circle r={13} className="gb-halo" />
        <circle r={6.5} className="gb-dot" />
      </g>
    </g>
  );
}

/* ───────── The tract, unrolled ───────── */

const STATIONS: Array<{ key: string; name: string; x: number; time?: string; stop: number }> = [
  { key: "mouth", name: "Mouth", x: 70, time: "seconds", stop: 0 },
  { key: "eso", name: "Oesophagus", x: 200, time: "seconds", stop: 1 },
  { key: "stomach", name: "Stomach", x: 340, time: "2–5 h", stop: 2 },
  { key: "duo", name: "Duodenum", x: 480, stop: 3 },
  { key: "jej", name: "Jejunum", x: 610, time: "2–6 h", stop: 4 },
  { key: "ile", name: "Ileum", x: 730, stop: 4 },
  { key: "colon", name: "Colon", x: 900, time: "10–59 h", stop: 6 },
  { key: "rect", name: "Rectum", x: 1040, stop: 7 },
];

function TractMap({ at }: { at: number }) {
  const Y = 170;
  return (
    <svg className="dg dg-tract" viewBox="0 0 1110 330" role="img" aria-labelledby="tm-t tm-d">
      <title id="tm-t">The digestive tract unrolled</title>
      <desc id="tm-d">
        A line from mouth to rectum. Saliva joins at the mouth; acid and pepsin in the stomach; bile and pancreatic juice in the duodenum. Sugars and amino acids leave the small intestine for the portal vein and liver; fats leave for the lymph; the colon takes back water and salts.
      </desc>
      <defs>
        <marker id="tm-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="11" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" className="tm-arrowhead" />
        </marker>
        <marker id="tm-arrow-on" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="13" markerHeight="13" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" className="tm-arrowhead is-on" />
        </marker>
      </defs>
      {/* inputs */}
      <g className="tm-in">
        <path d="M70 66V150" markerEnd="url(#tm-arrow)" />
        <path d="M340 66V150" markerEnd="url(#tm-arrow)" />
        <path d="M452 66C452 116 474 124 478 150" markerEnd="url(#tm-arrow)" />
        <path d="M590 66C590 120 494 118 484 150" markerEnd="url(#tm-arrow)" />
      </g>
      <text className="tm-k" x={70} y={34} textAnchor="middle">SALIVA</text>
      <text className="tm-s" x={70} y={54} textAnchor="middle">amylase</text>
      <text className="tm-k" x={340} y={34} textAnchor="middle">GASTRIC JUICE</text>
      <text className="tm-s" x={340} y={54} textAnchor="middle">acid, pepsin</text>
      <text className="tm-k" x={452} y={34} textAnchor="middle">BILE</text>
      <text className="tm-s" x={452} y={54} textAnchor="middle">from the liver</text>
      <text className="tm-k" x={600} y={34} textAnchor="middle">PANCREATIC JUICE</text>
      <text className="tm-s" x={600} y={54} textAnchor="middle">enzymes, bicarbonate</text>
      {/* the tube */}
      <path className="tm-line" d={`M70 ${Y}H1040`} />
      <path className="tm-line-big" d={`M820 ${Y}H1040`} />
      {/* outputs */}
      <path className={`tm-done`} d={`M70 ${Y}H${STATIONS.filter((s) => s.stop <= at).reduce((m, s) => Math.max(m, s.x), 70)}`} />
      <g className="tm-out">
        <path d={`M658 ${Y + 18}V262`} markerEnd={at === 5 ? "url(#tm-arrow-on)" : "url(#tm-arrow)"} className={at === 5 ? "is-on" : undefined} />
        <path d={`M688 ${Y + 18}V262`} markerEnd="url(#tm-arrow)" className="tm-fat" />
        <path d={`M970 ${Y + 18}V262`} markerEnd="url(#tm-arrow)" />
      </g>
      <text className="tm-k" x={660} y={288} textAnchor="end">SUGARS, AMINO ACIDS</text>
      <text className="tm-s" x={660} y={308} textAnchor="end">portal vein → liver</text>
      <text className="tm-k" x={688} y={288}>FATS</text>
      <text className="tm-s" x={688} y={308}>lymph → blood</text>
      <text className="tm-k" x={970} y={288} textAnchor="middle">WATER, SALTS</text>
      <text className="tm-s" x={970} y={308} textAnchor="middle">back to the blood</text>
      {STATIONS.map((s) => {
        const on = s.stop === at;
        return (
          <g key={s.key} className={`tm-st${on ? " is-on" : ""}${s.stop < at ? " is-past" : ""}`}>
            <circle cx={s.x} cy={Y} r={on ? 12 : 9} />
            <text x={s.x} y={Y + 38} textAnchor="middle" className="tm-name">
              {s.name.toUpperCase()}
            </text>
            {s.time && (
              <text x={s.x} y={Y + 58} textAnchor="middle" className="tm-s">
                {s.time}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/* ───────── Charts ───────── */

const TRANSIT: Array<{ k: string; lo: number; hi: number }> = [
  { k: "Stomach", lo: 2, hi: 5 },
  { k: "Small intestine", lo: 2, hi: 6 },
  { k: "Colon", lo: 10, hi: 59 },
  { k: "Mouth to anus", lo: 10, hi: 73 },
];

function TransitChart() {
  const max = 96;
  const pct = (v: number) => `${(v / max) * 100}%`;
  return (
    <div className="rchart">
      <div className="rc-rows" role="table" aria-label="Normal transit times in healthy adults, in hours">
        <div role="row" className="sr-only">
          <span role="columnheader">Section</span>
          <span role="columnheader">Range</span>
        </div>
        {TRANSIT.map((t) => (
          <div key={t.k} className={`rc-row${t.k === "Mouth to anus" ? " rc-total" : ""}`} role="row">
            <span className="rc-k" role="rowheader">
              {t.k}
            </span>
            <span className="rc-track" role="cell" aria-label={`${t.lo} to ${t.hi} hours`}>
              <i className="rc-bar" style={{ left: pct(t.lo), width: pct(t.hi - t.lo) }} title={`${t.k}: ${t.lo}–${t.hi} hours`} />
              <b className="rc-v" style={{ left: `calc(${pct(t.hi)} + 8px)` }}>
                {t.lo}–{t.hi} h
              </b>
            </span>
          </div>
        ))}
      </div>
      <div className="rc-axis" aria-hidden="true">
        <span />
        <span className="rc-ticks">
          {[0, 24, 48, 72, 96].map((h) => (
            <i key={h} style={{ left: pct(h) }}>
              {h / 24}
            </i>
          ))}
        </span>
      </div>
      <p className="rc-unit" aria-hidden="true">
        Days
      </p>
    </div>
  );
}

function WaterFunnel() {
  const rows: Array<[string, number, string, string]> = [
    ["Enters the small intestine", 8.5, "8–9 L", "Food and drink plus about 7 litres of saliva, gastric juice, bile and pancreatic and intestinal juice"],
    ["Reaches the colon", 1.5, "~1.5 L", "The small intestine has taken back the rest"],
    ["Leaves in stool", 0.1, "~0.1 L", "The colon has taken back almost all of it"],
  ];
  return (
    <div className="funnel" role="list">
      {rows.map(([k, v, label, note]) => (
        <div key={k} className="fn-row" role="listitem">
          <span className="fn-k">{k}</span>
          <span className="fn-track">
            <i style={{ width: `${Math.max(0.6, (v / 8.5) * 100)}%` }} />
          </span>
          <span className="fn-v">{label}</span>
          <span className="fn-n">{note}</span>
        </div>
      ))}
    </div>
  );
}

const NUTRIENTS: Array<[string, ReactNode, string, string, string]> = [
  ["Carbohydrate", "Mouth (salivary amylase)", "Small intestine: pancreatic amylase, then enzymes on the lining", "Glucose, fructose, galactose", "Blood → portal vein → liver"],
  ["Protein", "Stomach (pepsin)", "Small intestine: trypsin and others, then enzymes on the lining", "Amino acids and very small peptides", "Blood → portal vein → liver"],
  ["Fat", "Small intestine (bile, lipase)", "Small intestine", "Fatty acids and monoglycerides, repacked as chylomicrons", "Lymph → thoracic duct → blood near the heart"],
  ["Fibre", "Not digested by us", "Colon: bacteria ferment it", "Short-chain fatty acids", "Feeds the colon's lining; some reaches the blood"],
  ["Vitamin B12", "Stomach frees it from food", "Ileum, with intrinsic factor made by the stomach", "B12", "Blood"],
  ["Water", "–", "Mostly the small intestine, the rest in the colon", "Water", "Blood"],
];

export default function Digestion() {
  const state = useDatum();
  const asOf = today();
  const [sex] = useDrawnSex();
  const [at, setAt] = useState(0);
  const stop = STOPS[at];
  const c: MineCtx = { state, asOf };
  const mine = [veg(c), water(c), alcohol(c)].filter((x): x is NonNullable<typeof x> => !!x);
  const labels: FigureLabel[] = useMemo(() => stop.parts.map((id) => ({ id, n: at + 1, text: partLabel(id) })), [stop, at]);

  return (
    <PlateShell
      id="digestion"
      title={
        <>
          From bite to <em>blood</em>
        </>
      }
      lead={
        <>
          Digestion breaks food into molecules small enough to cross the gut wall: sugars, amino acids, fatty acids. Follow one meal through the tract, stop by stop, from the first chew to the last of the water being taken back. The whole
          trip takes 10 to 73 hours. {S(["lee2014"])}
        </>
      }
    >
      <Section label="The journey" title={<>Eight stops, <em>one tube</em></>} lead="Step through, or press play. The amber line is the route so far.">
        <div className="plate-grid journey">
          <div className="journey-fig">
            <Figure
              sys="digestive"
              box={[-150, 118, 300, 640]}
              sex={sex}
              labels={labels}
              title={`The digestive tract, at stop ${at + 1}: ${stop.name}`}
              height={[600, 720]}
              overlay={<Journey at={at} />}
              partClass={(id) => (stop.parts.includes(id) ? "is-path" : "is-dim")}
            />
          </div>
          <Stepper steps={STOPS} at={at} onAt={setAt} label="Stops on the journey" playable />
        </div>
      </Section>

      <Section tone="alt" label="Map" title={<>The tract, <em>unrolled</em></>} lead="Straightened out, the gut is one long tube. Juices join from above; nutrients leave below. The amber line follows the stop you are on in the journey above.">
        <Diagram title="Mouth to rectum, about 5 metres of gut" caption={<>Not to scale. Gut length and surface {S(["helander2014"])}; transit times {S(["lee2014"])}.</>}>
          <TractMap at={at} />
        </Diagram>
      </Section>

      <Section tone="paper" label="Nutrients" title={<>Where each nutrient <em>goes</em></>} lead="Carbohydrate, protein and fat are each taken apart by different enzymes in different places, and fat takes a different road into the body.">
        <div className="sheet-scroll">
          <table className="sheet ev-table nutrient-table">
            <caption>From food to bloodstream</caption>
            <thead>
              <tr>
                <th scope="col">Nutrient</th>
                <th scope="col">Digestion starts</th>
                <th scope="col">Finished in</th>
                <th scope="col">Absorbed as</th>
                <th scope="col">Route into the body</th>
              </tr>
            </thead>
            <tbody>
              {NUTRIENTS.map(([n, a, b, cc, d]) => (
                <tr key={n}>
                  <td>{n}</td>
                  <td className="wrap" data-k="Starts">{a}</td>
                  <td className="wrap" data-k="Finished in">{b}</td>
                  <td className="wrap" data-k="Absorbed as">{cc}</td>
                  <td className="wrap" data-k="Route">{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section label="Timing" title={<>How long <em>each part</em> takes</>} lead="Most of the time is spent in the colon, taking back water. These are normal ranges in healthy adults, measured with a swallowed capsule that records where it is.">
        <div className="plate-grid plate-grid-even">
          <div className="panel quiet">
            <p className="cell-k">Transit time in healthy adults</p>
            <TransitChart />
            <p className="plate-note">{S(["lee2014"])}</p>
          </div>
          <div className="panel quiet">
            <p className="cell-k">Fluid through the gut, a day</p>
            <WaterFunnel />
            <p className="plate-note">{S(["kiela2016"])}</p>
          </div>
        </div>
      </Section>

      <Section tone="alt" label="Your digestion" title={<>What feeds <em>your gut</em></>} lead="Fibre is what your colon's bacteria live on; water keeps things moving; the liver handles any alcohol.">
        <div className="plate-grid plate-grid-even">
          <YourPart
            items={mine}
            empty={
              <>
                Log fruit and veg, water and drinks in your{" "}
                <a className="link" href={href("/log")}>
                  daily check-in
                </a>{" "}
                to see them here.
              </>
            }
          />
          <ol className="steps care-steps">
            <li>
              <span>
                <b>Eat at least 25 g of fibre a day</b>, from vegetables, fruit, beans, lentils and whole grains. {S(["who2023fibre"])}
              </span>
            </li>
            <li>
              <span>
                <b>Drink enough.</b> Most adults need about 2 to 2.5 litres of water a day from food and drink combined. {S(["efsa2010"])}
              </span>
            </li>
            <li>
              <span>
                <b>See a doctor</b> about blood in your stool, black stool, trouble swallowing, losing weight without trying, or a change in your bowel habits that lasts more than a few weeks.
              </span>
            </li>
          </ol>
        </div>
      </Section>
    </PlateShell>
  );
}

