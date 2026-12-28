import { useState } from "react";
import { bmi, bmiCategory } from "../lib/body";
import { addMonths, today } from "../lib/dates";
import { DEFAULT_TARGETS } from "../lib/defaults";
import { sphericalEquivalent } from "../lib/eyes";
import { addMeasure, replan, saveRx, setProfile, setTargets, useDatum } from "../lib/store";
import type { EyeRx, EyeSide, GoalId, Profile, Targets } from "../lib/types";
import { cmToFtIn, fmtNum, fromLengthInput, fromWeightInput, ftInToCm, lengthUnit, weightUnit } from "../lib/units";
import { Check, Label, NumberField } from "../ui/kit";
import { navigate } from "../ui/router";

const GOALS: Array<[GoalId, string, string]> = [
  ["focus", "Focus and study", "Learning"],
  ["sleep", "Sleep better", "Sleep"],
  ["energy", "More energy", "Sleep, Mood"],
  ["stress", "Less stress", "Mood"],
  ["weight", "Lose weight", "Metabolism"],
  ["strength", "Get stronger", "Movement"],
  ["eyes", "Eye comfort", "Eyes"],
  ["heart", "Heart health", "Heart"],
];

const STEPS = ["Body", "Eyes", "Goals", "Targets"];

interface Draft {
  profile: Profile;
  weight?: number;
  waist?: number;
  wearsRx: boolean;
  rx: Omit<Partial<EyeRx>, "od" | "os"> & { od: Partial<EyeSide>; os: Partial<EyeSide> };
  targets: Targets;
}

export default function Calibrate() {
  const state = useDatum();
  const [step, setStep] = useState(0);
  const [d, setD] = useState<Draft>(() => ({
    profile: state.profile ?? { bmiScale: "who", units: "metric", goals: [], createdAt: Date.now() },
    wearsRx: state.rx.length > 0,
    rx: state.rx.length ? { ...state.rx[state.rx.length - 1] } : { od: {}, os: {} },
    targets: { ...state.targets },
  }));
  const p = d.profile;
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const setP = (patch: Partial<Profile>) => setD((x) => ({ ...x, profile: { ...x.profile, ...patch } }));
  const setRx = (patch: Partial<Draft["rx"]>) => setD((x) => ({ ...x, rx: { ...x.rx, ...patch } }));
  const setSide = (side: "od" | "os", patch: Partial<EyeSide>) => setD((x) => ({ ...x, rx: { ...x.rx, [side]: { ...x.rx[side], ...patch } } }));
  const ftIn = p.heightCm ? cmToFtIn(p.heightCm) : undefined;
  const heightOk = !!p.heightCm && p.heightCm >= 100 && p.heightCm <= 250;
  const rxOk = !d.wearsRx || (d.rx.examDate && d.rx.od.sph !== undefined && d.rx.os.sph !== undefined);

  const finish = () => {
    const asOf = today();
    setProfile({ ...p, createdAt: p.createdAt || Date.now() });
    setTargets(d.targets);
    if (d.weight) addMeasure({ date: asOf, kind: "weight", value: fromWeightInput(d.weight, p) });
    if (d.waist) addMeasure({ date: asOf, kind: "waist", value: fromLengthInput(d.waist, p) });
    if (d.wearsRx && d.rx.examDate && d.rx.od.sph !== undefined && d.rx.os.sph !== undefined) {
      saveRx({
        id: d.rx.id,
        examDate: d.rx.examDate,
        expiryDate: d.rx.expiryDate,
        od: d.rx.od as EyeSide,
        os: d.rx.os as EyeSide,
        pdRight: d.rx.pdRight,
        pdLeft: d.rx.pdLeft,
        pdTotal: d.rx.pdTotal,
        provider: d.rx.provider,
        notes: d.rx.notes,
        drivingRestriction: d.rx.drivingRestriction,
      });
    }
    replan();
    navigate("/");
  };

  const b = p.heightCm && d.weight ? bmi(fromWeightInput(d.weight, p), p.heightCm) : null;

  return (
    <section className="band compact" aria-labelledby="cal-title">
      <div className="inner narrow">
        <Label>Calibration · {String(step + 1).padStart(2, "0")} of 04</Label>
        <h1 id="cal-title" className="cal-title">
          {step === 0 && (
            <>
              Start with the <em>frame</em>.
            </>
          )}
          {step === 1 && (
            <>
              Your <em>eyes</em>.
            </>
          )}
          {step === 2 && (
            <>
              What should <em>improve</em>?
            </>
          )}
          {step === 3 && (
            <>
              Set your <em>tolerances</em>.
            </>
          )}
        </h1>
        <ol className="steps cal-steps" aria-label="Calibration steps">
          {STEPS.map((s, i) => (
            <li key={s} aria-current={i === step ? "step" : undefined}>
              <span>
                <strong>{s}</strong>
                {i < step ? <span className="muted"> · done</span> : null}
              </span>
            </li>
          ))}
        </ol>

        {step === 0 && (
          <div className="cal-body">
            <p className="lead">Height and weight set the proportions of your drawing and your BMI. Everything except height is optional.</p>
            <div className="chips" role="group" aria-label="Units">
              <button type="button" className="chip" aria-pressed={p.units === "metric"} onClick={() => setP({ units: "metric" })}>
                Metric
              </button>
              <button type="button" className="chip" aria-pressed={p.units === "imperial"} onClick={() => setP({ units: "imperial" })}>
                US units
              </button>
            </div>
            <div className="fields">
              {p.units === "metric" ? (
                <NumberField label="Height" unit="cm" value={p.heightCm ? Math.round(p.heightCm * 10) / 10 : undefined} onChange={(v) => setP({ heightCm: v })} min={100} max={250} step={0.5} />
              ) : (
                <div className="field-pair">
                  <NumberField label="Height, feet" unit="ft" value={ftIn?.ft} onChange={(v) => setP({ heightCm: v !== undefined ? ftInToCm(v, ftIn?.in ?? 0) : undefined })} min={3} max={8} />
                  <NumberField label="Inches" unit="in" value={ftIn?.in} onChange={(v) => setP({ heightCm: ftInToCm(ftIn?.ft ?? 5, v ?? 0) })} min={0} max={11} />
                </div>
              )}
              <NumberField label="Weight today" unit={weightUnit(p)} value={d.weight} onChange={(v) => set({ weight: v })} min={p.units === "metric" ? 25 : 55} max={p.units === "metric" ? 350 : 770} step={0.1} />
              <NumberField
                label="Waist"
                unit={lengthUnit(p)}
                value={d.waist}
                onChange={(v) => set({ waist: v })}
                min={p.units === "metric" ? 40 : 16}
                max={p.units === "metric" ? 250 : 100}
                step={0.5}
                hint="Midway between your lowest rib and hip bone, breathing out."
              />
              <label className="field">
                <span>Name</span>
                <input value={p.name ?? ""} onChange={(e) => setP({ name: e.target.value || undefined })} autoComplete="given-name" maxLength={40} />
                <small>Shown in the drawing's title block.</small>
              </label>
              <NumberField label="Birth year" value={p.birthYear} onChange={(v) => setP({ birthYear: v })} min={1920} max={new Date().getFullYear() - 10} hint="For age-based guidelines." />
              <label className="field">
                <span>Sex</span>
                <select value={p.sex ?? ""} onChange={(e) => setP({ sex: (e.target.value || undefined) as Profile["sex"] })}>
                  <option value="">Prefer not to say</option>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                </select>
                <small>Only used for lab ranges.</small>
              </label>
              <label className="field">
                <span>BMI scale</span>
                <select value={p.bmiScale} onChange={(e) => setP({ bmiScale: e.target.value as Profile["bmiScale"] })}>
                  <option value="who">WHO standard</option>
                  <option value="asian">WHO Asian action points</option>
                </select>
                <small>The WHO suggests lower cut-offs (23 and 27.5) for Asian populations.</small>
              </label>
            </div>
            {b !== null && (
              <p className="cal-note">
                BMI <b>{fmtNum(b, 1)}</b>, {bmiCategory(b, p.bmiScale).label.toLowerCase()}. BMI is a rough screen; your waist tells the drawing more.
              </p>
            )}
          </div>
        )}

        {step === 1 && (
          <div className="cal-body">
            <p className="lead">With your prescription in, Datum tracks your annual exam and expiry, and reads the numbers for you.</p>
            <div className="chips" role="group" aria-label="Glasses or contacts">
              <button type="button" className="chip" aria-pressed={d.wearsRx} onClick={() => set({ wearsRx: true })}>
                I wear glasses or contacts
              </button>
              <button type="button" className="chip" aria-pressed={!d.wearsRx} onClick={() => set({ wearsRx: false })}>
                I don't
              </button>
            </div>
            {d.wearsRx && (
              <>
                <div className="fields">
                  <label className="field">
                    <span>Exam date</span>
                    <input type="date" value={d.rx.examDate ?? ""} max={today()} onChange={(e) => setRx({ examDate: e.target.value || undefined, expiryDate: d.rx.expiryDate ?? (e.target.value ? addMonths(e.target.value, 24) : undefined) })} />
                  </label>
                  <label className="field">
                    <span>Expiry date</span>
                    <input type="date" value={d.rx.expiryDate ?? ""} onChange={(e) => setRx({ expiryDate: e.target.value || undefined })} />
                  </label>
                </div>
                <RxGrid rx={d.rx} setSide={setSide} />
                <div className="fields">
                  <NumberField label="PD right" unit="mm" value={d.rx.pdRight} onChange={(v) => setRx({ pdRight: v })} min={20} max={45} step={0.5} />
                  <NumberField label="PD left" unit="mm" value={d.rx.pdLeft} onChange={(v) => setRx({ pdLeft: v })} min={20} max={45} step={0.5} />
                  <label className="field">
                    <span>Provider (optional)</span>
                    <input value={d.rx.provider ?? ""} onChange={(e) => setRx({ provider: e.target.value || undefined })} maxLength={80} />
                  </label>
                  <label className="field">
                    <span>Notes from the exam</span>
                    <input value={d.rx.notes ?? ""} onChange={(e) => setRx({ notes: e.target.value || undefined })} placeholder="e.g. computer glasses, or a near add for screens" maxLength={300} />
                  </label>
                </div>
                <Check label="My driving licence requires corrective lenses" checked={!!d.rx.drivingRestriction} onChange={(v) => setRx({ drivingRestriction: v })} />
                {d.rx.od.sph !== undefined && d.rx.os.sph !== undefined && (
                  <p className="cal-note">
                    Spherical equivalent: right <b>{fmtNum(sphericalEquivalent(d.rx.od as EyeSide), 2)}</b>, left <b>{fmtNum(sphericalEquivalent(d.rx.os as EyeSide), 2)}</b> dioptres.
                  </p>
                )}
              </>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="cal-body">
            <p className="lead">Pick up to three. Your plan gives these systems extra weight when two changes would help about equally.</p>
            <div className="goal-grid" role="group" aria-label="Goals">
              {GOALS.map(([id, label, sys]) => {
                const on = p.goals.includes(id);
                const full = !on && p.goals.length >= 3;
                return (
                  <button
                    key={id}
                    type="button"
                    className="goal"
                    aria-pressed={on}
                    disabled={full}
                    onClick={() => setP({ goals: on ? p.goals.filter((g) => g !== id) : [...p.goals, id] })}
                  >
                    <b>{label}</b>
                    <span>{sys}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="cal-body">
            <p className="lead">These are the tolerances your drawing is held to. The defaults follow the guidelines; change them any time in Settings.</p>
            <div className="fields">
              <NumberField label="Sleep" unit="h" value={d.targets.sleepHours} onChange={(v) => set({ targets: { ...d.targets, sleepHours: v ?? DEFAULT_TARGETS.sleepHours } })} min={6} max={10} step={0.25} hint="7 hours is the floor for adults." />
              <NumberField label="Study a day" unit="min" value={d.targets.studyMinutes} onChange={(v) => set({ targets: { ...d.targets, studyMinutes: v ?? DEFAULT_TARGETS.studyMinutes } })} min={10} max={600} step={5} />
              <NumberField label="Steps a day" value={d.targets.steps} onChange={(v) => set({ targets: { ...d.targets, steps: v ?? DEFAULT_TARGETS.steps } })} min={2000} max={30000} step={500} hint="Benefits level off around 8,000–10,000 under 60." />
              <NumberField label="Active minutes a week" unit="min" value={d.targets.activeMinutesWeek} onChange={(v) => set({ targets: { ...d.targets, activeMinutesWeek: v ?? DEFAULT_TARGETS.activeMinutesWeek } })} min={30} max={1000} step={10} hint="The WHO floor is 150." />
              <NumberField label="Water a day" unit="L" value={d.targets.waterL} onChange={(v) => set({ targets: { ...d.targets, waterL: v ?? DEFAULT_TARGETS.waterL } })} min={0.5} max={6} step={0.1} />
              <NumberField label="Eye breaks a day" value={d.targets.eyeBreaks} onChange={(v) => set({ targets: { ...d.targets, eyeBreaks: v ?? DEFAULT_TARGETS.eyeBreaks } })} min={0} max={40} />
              <NumberField label="Screen time cap" unit="h" value={d.targets.screenHoursMax} onChange={(v) => set({ targets: { ...d.targets, screenHoursMax: v ?? DEFAULT_TARGETS.screenHoursMax } })} min={1} max={18} step={0.5} />
              <NumberField label="Strength days a week" value={d.targets.strengthDays} onChange={(v) => set({ targets: { ...d.targets, strengthDays: v ?? DEFAULT_TARGETS.strengthDays } })} min={0} max={7} />
            </div>
          </div>
        )}

        <div className="cal-nav">
          {step > 0 ? (
            <button type="button" className="ghost" onClick={() => setStep(step - 1)}>
              Back
            </button>
          ) : (
            <span />
          )}
          {step < 3 ? (
            <button type="button" className="btn" disabled={(step === 0 && !heightOk) || (step === 1 && !rxOk)} onClick={() => setStep(step + 1)}>
              Next
            </button>
          ) : (
            <button type="button" className="btn" onClick={finish}>
              Issue Rev A
            </button>
          )}
        </div>
        {step === 0 && !heightOk && <p className="muted small cal-hint">Enter your height to continue.</p>}
        {step === 1 && !rxOk && <p className="muted small cal-hint">Add the exam date and both spheres, or choose "I don't".</p>}
      </div>
    </section>
  );
}

export function RxGrid({ rx, setSide }: { rx: { od: Partial<EyeSide>; os: Partial<EyeSide> }; setSide: (side: "od" | "os", patch: Partial<EyeSide>) => void }) {
  return (
    <div className="rx-grid" role="group" aria-label="Prescription">
      <span />
      <span className="rx-h">SPH</span>
      <span className="rx-h">CYL</span>
      <span className="rx-h">AXIS</span>
      <span className="rx-h">ADD</span>
      {(["od", "os"] as const).map((side) => (
        <div className="rx-row" key={side}>
          <span className="rx-eye">
            {side.toUpperCase()}
            <small>{side === "od" ? "right" : "left"}</small>
          </span>
          <NumberField srLabel label={`${side === "od" ? "Right" : "Left"} eye sphere`} value={rx[side].sph} onChange={(v) => setSide(side, { sph: v })} min={-30} max={30} step={0.25} />
          <NumberField srLabel label={`${side === "od" ? "Right" : "Left"} eye cylinder`} value={rx[side].cyl} onChange={(v) => setSide(side, { cyl: v })} min={-15} max={15} step={0.25} />
          <NumberField srLabel label={`${side === "od" ? "Right" : "Left"} eye axis`} unit="°" value={rx[side].axis} onChange={(v) => setSide(side, { axis: v })} min={0} max={180} />
          <NumberField srLabel label={`${side === "od" ? "Right" : "Left"} eye add`} value={rx[side].add} onChange={(v) => setSide(side, { add: v })} min={0} max={5} step={0.25} />
        </div>
      ))}
    </div>
  );
}
