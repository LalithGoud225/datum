import { EVIDENCE } from "../lib/evidence";
import { Label } from "../ui/kit";
import { href } from "../ui/router";

const GROUPS: Array<[string, string[]]> = [
  ["Sleep", ["aasm2015", "windred2024", "tasali2022", "pilcher1996", "rasch2013", "akerstedt2006"]],
  ["Movement and mood", ["who2020", "paluch2022", "noetel2024", "kredlow2015", "chang2012", "goyal2014", "shields2016"]],
  ["Learning", ["dunlosky2013", "biwer2023"]],
  ["Eyes", ["aoa2023", "aao2020", "talens2023", "openstaxEye", "eyerounds", "neiDetach"]],
  ["Heart", ["aha2025", "ahaHeartRate", "ncep2002"]],
  ["Metabolism", ["whoBmi", "who2004", "nice2025", "ashwell2012", "ada", "cdcWeight", "efsa2010", "whoDiet", "iom2011", "endo2024"]],
  ["Anatomy", ["openstaxAP", "openstaxSkeleton", "openstaxHeart", "openstaxCardiac", "ochs2004", "mosteller1987", "leong2015", "chang2015"]],
  ["Liver and digestion", ["openstaxLiver", "openstaxStomach", "openstaxBioDigestion", "statpearlsLiver", "michalopoulos2021", "younossi2023", "chalasani2018", "kwo2017", "sterling2006", "rinella2023", "lee2014", "helander2014", "kiela2016", "sender2016", "who2023fibre"]],
  ["Lungs", ["openstaxBreathing", "openstaxGasExchange", "whoTobacco"]],
  ["Kidneys", ["openstaxKidney", "openstaxUrine", "kdigo2024"]],
  ["Brain", ["openstaxCNS", "openstaxNervous", "openstaxSignal", "azevedo2009", "strokeFast"]],
];

export default function Evidence() {
  const all = EVIDENCE as Record<string, { short: string; title: string; source: string; url: string; claim: string }>;
  const listed = new Set(GROUPS.flatMap(([, ids]) => ids));
  const rest = Object.keys(all).filter((k) => !listed.has(k));
  const groups = rest.length ? [...GROUPS, ["Other", rest] as [string, string[]]] : GROUPS;

  return (
    <>
      <section className="band compact" aria-labelledby="ev-title">
        <div className="inner narrow">
          <Label>Evidence</Label>
          <h1 id="ev-title">
            Every tolerance has a <em>source</em>.
          </h1>
          <p className="lead">Datum's targets, bands and suggestions come from published guidelines and research. Claims are paraphrased conservatively; follow each link for the original.</p>
        </div>
      </section>

      <section className="band alt" aria-labelledby="how-title">
        <div className="inner narrow">
          <Label>How the scores work</Label>
          <h2 id="how-title" className="smaller">
            Simple rules, shown in the open.
          </h2>
          <ol className="steps method">
            <li>
              <span>
                <strong>Drivers.</strong> Each system has a few drivers, like hours slept or blood pressure. Each driver scores 0–100 against its tolerance, from the guideline below.
              </span>
            </li>
            <li>
              <span>
                <strong>Systems.</strong> A system's score is the weighted mean of drivers that have a reading. 75 or more is in tolerance, 55–74 is drifting, under 55 is out of tolerance. With too few readings it stays uncalibrated.
              </span>
            </li>
            <li>
              <span>
                <strong>Links.</strong> Research says, for example, that sleep affects mood. Datum checks your own last 90 days: with at least 14 paired days, a correlation of 0.3 or more in the expected direction, and p under 0.05, the link is marked as seen in your data. This shows a pattern, not proof of cause.
              </span>
            </li>
            <li>
              <span>
                <strong>Leverage.</strong> Each week the plan starts where one change helps the most: systems that feed several struggling systems rank higher, and symptoms explained by an upstream cause rank lower.
              </span>
            </li>
            <li>
              <span>
                <strong>Experiments.</strong> A 14-day experiment is compared with the 14 days before using Welch's t-test. A change counts as clear when p is under 0.1 and the effect size is at least 0.4. Fourteen days is short, so treat a result as a hint, not a verdict.
              </span>
            </li>
          </ol>
        </div>
      </section>

      <section className="band paper" aria-labelledby="src-title">
        <div className="inner">
          <Label>Sources</Label>
          <h2 id="src-title" className="smaller">
            {Object.keys(all).length} sources.
          </h2>
          {groups.map(([name, ids]) => (
            <div key={name} className="sheet-scroll ev-group">
              <table className="sheet ev-table">
                <caption>{name}</caption>
                <thead>
                  <tr>
                    <th scope="col">Source</th>
                    <th scope="col">What Datum uses</th>
                  </tr>
                </thead>
                <tbody>
                  {ids
                    .filter((id) => all[id])
                    .map((id) => (
                      <tr key={id} id={`ev-${id}`}>
                        <td className="wrap ev-src">
                          <a className="link" href={all[id].url} target="_blank" rel="noreferrer">
                            {all[id].title}
                          </a>
                          <span className="ref block">{all[id].source}</span>
                        </td>
                        <td className="wrap">{all[id].claim}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      </section>

      <section className="band" aria-labelledby="limits-title">
        <div className="inner narrow">
          <Label>Limits</Label>
          <h2 id="limits-title" className="smaller">
            What Datum is <em>not</em>.
          </h2>
          <p className="lead">Datum is a self-tracking and study tool for general wellness. It does not diagnose, treat or prevent any condition, and it is not a substitute for a clinician. A result flagged for a clinician means "worth asking about", not "something is wrong".</p>
          <p className="key">If you are thinking about harming yourself, call or text 988 in the US, or find a local line at findahelpline.com. In an emergency, call your local emergency number.</p>
          <p style={{ marginTop: "var(--space-4)" }}>
            <a className="ghost" href={href("/")}>
              Back to the drawing
            </a>
          </p>
        </div>
      </section>
    </>
  );
}
