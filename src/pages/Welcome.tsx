import { today } from "../lib/dates";
import { enterDemo } from "../lib/store";
import { SYSTEM_IDS } from "../lib/types";
import { Label, Sources } from "../ui/kit";
import { href, navigate } from "../ui/router";
import Twin from "../twin/Twin";

const SPEC: Array<[string, string, string, string[]]> = [
  ["Learning", "Study minutes, study days, focus", "Spaced practice and self-testing; planned breaks", ["dunlosky2013", "biwer2023"]],
  ["Mood", "Mood, stress, energy", "Exercise as a treatment for low mood", ["noetel2024"]],
  ["Sleep", "Hours, bedtime regularity, quality", "7 hours or more; regular timing", ["aasm2015", "windred2024"]],
  ["Eyes", "Prescription dates, annual exam, eye breaks, strain", "Yearly exams for adults; the 20-20-20 rule", ["aoa2023", "aao2020"]],
  ["Heart", "Blood pressure, resting pulse, cardio, lipids", "2025 blood pressure guideline; 150 active minutes", ["aha2025", "who2020"]],
  ["Metabolism", "Weight trend, BMI, waist-to-height, blood sugar", "Waist under half your height; BMI bands", ["nice2025", "whoBmi"]],
  ["Movement", "Steps, active minutes, strength", "Steps and mortality; strength twice a week", ["paluch2022", "who2020"]],
];

export default function Welcome() {
  const asOf = today();
  return (
    <>
      <section className="hero" aria-labelledby="welcome-title">
        <div className="hero-art">
          <Twin
            systems={SYSTEM_IDS.map((id) => ({ id, status: "unknown", score: null, delta: null }))}
            title={{ subject: "Uncalibrated", rev: "—", date: asOf }}
            label="An uncalibrated contour drawing of a body, with seven systems labelled: Learning, Mood, Sleep, Eyes, Heart, Metabolism and Movement."
          />
        </div>
        <div className="hero-text">
          <p className="label">Datum · body and mind</p>
          <h1 id="welcome-title">
            The living <em>blueprint</em> of your body and mind.
          </h1>
          <p className="lead">
            <strong>Datum</strong> turns a 60-second daily check-in, your measurements and your lab results into one engineering drawing of you: seven systems, each in or out of tolerance, and the one change that helps the most.
          </p>
          <div className="actions">
            <a className="btn" href={href("/calibrate")}>
              Calibrate my drawing
            </a>
            <button type="button" className="textbtn" onClick={() => (enterDemo(), navigate("/"))}>
              See a demo first
            </button>
          </div>
          <p className="muted small">No account. No server. Your data stays in this browser.</p>
        </div>
      </section>

      <section className="band alt" aria-labelledby="how-title">
        <div className="inner">
          <Label>How it works</Label>
          <h2 id="how-title">
            Measure. See the pattern. Change <em>one</em> thing.
          </h2>
          <p className="lead">Most trackers show you numbers. Datum shows how they connect, then picks the change with the most leverage and checks whether it worked for you.</p>
          <div className="cells three" style={{ marginBlock: "var(--space-4)" }}>
            <div>
              <span className="num">60 s</span>A daily check-in
              <small>Sleep, mood, study, steps. Skip anything you don't know.</small>
            </div>
            <div>
              <span className="num">7</span>Systems on one drawing
              <small>Scored 0–100 against published guidelines.</small>
            </div>
            <div>
              <span className="num">1</span>Lever a week
              <small>The change that helps the most systems.</small>
            </div>
          </div>
          <p className="key">Fix the cause, not the symptom: if short sleep is dragging your mood and focus down, the plan starts with sleep.</p>
          <ol className="steps" style={{ marginTop: "var(--space-5)" }}>
            <li aria-current="step">
              <span>
                <strong>Calibrate.</strong> Height, weight, your glasses prescription if you have one, and what you want to improve. Two minutes.
              </span>
            </li>
            <li>
              <span>
                <strong>Check in daily.</strong> A one-minute log, plus a study timer that reminds you to rest your eyes.
              </span>
            </li>
            <li>
              <span>
                <strong>Follow the lever.</strong> Three habits a week, chosen for leverage, each with the evidence behind it.
              </span>
            </li>
            <li>
              <span>
                <strong>Revise.</strong> A weekly review, a new drawing revision, and experiments that test what works for you.
              </span>
            </li>
          </ol>
        </div>
      </section>

      <section className="band paper" aria-labelledby="spec-title">
        <div className="inner">
          <Label>Specification</Label>
          <h2 id="spec-title" className="smaller">
            Seven systems, each held to a published <em>standard</em>.
          </h2>
          <div className="sheet-scroll">
            <table className="sheet">
              <caption>What Datum tracks</caption>
              <thead>
                <tr>
                  <th scope="col">System</th>
                  <th scope="col">Tracks</th>
                  <th scope="col">Tolerance from</th>
                </tr>
              </thead>
              <tbody>
                {SPEC.map(([name, tracks, standard, ids]) => (
                  <tr key={name}>
                    <td>{name}</td>
                    <td className="wrap">{tracks}</td>
                    <td className="wrap spec-src">
                      <span>{standard}</span>
                      <Sources ids={ids} compact />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small" style={{ marginTop: "var(--space-3)" }}>
            Every claim links to its source. <a className="link" href={href("/evidence")}>Read the evidence</a>.
          </p>
        </div>
      </section>

      <section className="band" aria-labelledby="private-title">
        <div className="inner">
          <Label>Private by design</Label>
          <h2 id="private-title">
            Your data stays <em>yours</em>.
          </h2>
          <div className="cells three" style={{ marginBlock: "var(--space-4)" }}>
            <div>
              <span className="num">0</span>Servers
              <small>Everything is stored in this browser.</small>
            </div>
            <div>
              <span className="num">0</span>Accounts
              <small>Nothing to sign up for, nothing to leak.</small>
            </div>
            <div>
              <span className="num">1</span>File to back up
              <small>Export everything as JSON, any time.</small>
            </div>
          </div>
          <p className="lead">
            Moving to a new device uses a private link: your data rides in the part of the address after the #, which browsers never send to any server. Optional Claude features, like reading a lab report photo, use your own API key and talk straight to Anthropic.
          </p>
          <p className="actions" style={{ marginTop: "var(--space-4)" }}>
            <a className="ghost" href={href("/calibrate")}>
              Start calibration
            </a>
            <a className="ghost" href={href("/import")}>
              I have a link or a backup
            </a>
          </p>
        </div>
      </section>
    </>
  );
}
