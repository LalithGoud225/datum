import { useState } from "react";
import { bmi, bmiCategory, bpCategory, forecastDate, healthyWeightRange, latest, milestoneKg, weightSeries, weightTrend, whtrCategory } from "../lib/body";
import { addDays, addMonths, fmtLong, fmtShort, isISODate, today } from "../lib/dates";
import { latestRx } from "../lib/eyes";
import { classifyLab, convertToCanonical, fmtLabValue, latestLabs, marker, MARKERS } from "../lib/labs";
import { parseLabText } from "../lib/labParse";
import { addLabs, addMeasure, deleteLab, deleteMeasure, deleteRx, getApiKey, saveRx, useDatum, useMeta } from "../lib/store";
import { SYSTEMS } from "../lib/systems";
import type { EyeRx, EyeSide, LabResult, MeasureKind } from "../lib/types";
import { fmtLength, fmtNum, fmtWeight, fromLengthInput, fromWeightInput, lengthUnit, signed, weightUnit, weightValue } from "../lib/units";
import { RangeBar, TimeChart } from "../ui/charts";
import { Check, Label, Loading, Mark, NumberField, readFileAsBase64, toast } from "../ui/kit";
import { href } from "../ui/router";
import { RxGrid } from "./Calibrate";

const KINDS: Array<[MeasureKind, string]> = [
  ["weight", "Weight"],
  ["waist", "Waist"],
  ["bp", "Blood pressure"],
  ["rhr", "Resting pulse"],
  ["bodyFat", "Body fat"],
];

export default function Body() {
  const state = useDatum();
  const p = state.profile;
  const asOf = today();
  const w = latest(state, "weight");
  const waist = latest(state, "waist");
  const bp = latest(state, "bp");
  const rhr = latest(state, "rhr");
  const trend = weightTrend(state, asOf);
  const b = w && p?.heightCm ? bmi(trend?.current ?? w.value, p.heightCm) : null;
  const whtr = waist && p?.heightCm ? waist.value / p.heightCm : null;
  const goal = trend ? milestoneKg(trend.current) : null;
  const eta = trend && goal ? forecastDate(trend, goal, asOf) : null;
  const ws = weightSeries(state);
  const start = ws.length ? (ws[0].date > addDays(asOf, -89) ? ws[0].date : addDays(asOf, -89)) : addDays(asOf, -27);
  const refs: Array<{ value: number; label: string }> = [];
  if (goal) refs.push({ value: weightValue(goal, p), label: "5% milestone" });
  if (p?.heightCm) refs.push({ value: weightValue(healthyWeightRange(p.heightCm, p.bmiScale)[1], p), label: "Healthy BMI top" });

  return (
    <>
      <section className="band compact" aria-labelledby="body-title">
        <div className="inner">
          <Label>Body</Label>
          <h1 id="body-title">
            Measure the <em>frame</em>.
          </h1>
          <p className="lead">Weigh in a few mornings a week, measure your waist once a month, and add lab results when you get them. Every week with a measurement issues a new revision of your drawing.</p>
          <div className="cells four body-cells" style={{ marginTop: "var(--space-4)" }}>
            <div>
              <span className="cell-k">Weight trend</span>
              <span className="num plain">
                {trend ? fmtNum(weightValue(trend.current, p), 1) : "—"}
                {trend && <span className="unit-s">{weightUnit(p)}</span>}
              </span>
              <small>
                {trend?.slopePerWeek !== null && trend?.slopePerWeek !== undefined ? `${signed(weightValue(trend.slopePerWeek, p), 1)} ${weightUnit(p)} a week over 4 weeks` : w ? "Weigh in 4 times to see a trend." : "No weigh-ins yet."}
              </small>
            </div>
            <div>
              <span className="cell-k">BMI</span>
              <span className={`num ${b !== null && bmiCategory(b, p?.bmiScale).level !== "ok" ? "attn" : "plain"}`}>{b !== null ? fmtNum(b, 1) : "—"}</span>
              <small>{b !== null ? bmiCategory(b, p?.bmiScale).label : "Needs height and weight."}</small>
            </div>
            <div>
              <span className="cell-k">Waist ÷ height</span>
              <span className={`num ${whtr !== null && whtrCategory(whtr).level !== "ok" ? "attn" : "plain"}`}>{whtr !== null ? fmtNum(whtr, 2) : "—"}</span>
              <small>{whtr !== null ? `${whtrCategory(whtr).label}. Keep it under 0.5.` : "Measure your waist to see this."}</small>
            </div>
            <div>
              <span className="cell-k">Blood pressure</span>
              <span className={`num ${bp && bpCategory(bp.value, bp.value2 ?? 0).level !== "ok" ? "attn" : "plain"}`}>{bp ? `${bp.value}/${bp.value2}` : "—"}</span>
              <small>
                {bp ? `${bpCategory(bp.value, bp.value2 ?? 0).label}, ${fmtShort(bp.date)}` : "No reading yet."}
                {rhr ? ` · pulse ${rhr.value}` : ""}
              </small>
            </div>
          </div>
        </div>
      </section>

      <section className="band tight alt" aria-labelledby="add-title">
        <div className="inner">
          <Label as="h2" id="add-title">
            Add a measurement
          </Label>
          <MeasureForm />
        </div>
      </section>

      <section className="band" aria-labelledby="weight-title">
        <div className="inner">
          <Label>Weight</Label>
          <h2 id="weight-title" className="smaller">
            {trend && goal ? (
              <>
                First milestone: <em>{fmtWeight(goal, p)}</em>.
              </>
            ) : (
              <>
                The trend matters, not the <em>day</em>.
              </>
            )}
          </h2>
          <p className="lead">
            {trend && goal
              ? eta
                ? `At the current trend you'd reach it around ${fmtLong(eta)}. Losing 5% of body weight is where measurable health benefits start.`
                : "Losing 5% of body weight is where measurable health benefits start. A steady 0.25–0.5 kg a week is sustainable."
              : "Daily weight swings by a kilogram or more with water and food. The trend line smooths that out."}
          </p>
          {ws.length > 0 ? (
            <TimeChart
              title="Weight"
              points={ws.map((x) => ({ date: x.date, value: weightValue(x.raw, p) }))}
              trend={ws.map((x) => ({ date: x.date, value: weightValue(x.trend, p) }))}
              pointsLabel="Weigh-ins"
              trendLabel="Trend"
              start={start}
              end={asOf}
              format={(v) => fmtNum(v, 1)}
              refs={refs}
              maxGap={14}
              height={260}
            />
          ) : (
            <p className="muted">No weigh-ins yet.</p>
          )}
          <MeasureHistory />
        </div>
      </section>

      <LabsSection />
      <RxSection key={latestRx(state)?.id ?? "none"} />
    </>
  );
}

function MeasureForm() {
  const state = useDatum();
  const p = state.profile;
  const [kind, setKind] = useState<MeasureKind>("weight");
  const [date, setDate] = useState(today());
  const [v1, setV1] = useState<number | undefined>();
  const [v2, setV2] = useState<number | undefined>();
  const metric = p?.units !== "imperial";
  const ok = v1 !== undefined && (kind !== "bp" || v2 !== undefined) && isISODate(date);
  const submit = () => {
    if (!ok) return;
    const value = kind === "weight" ? fromWeightInput(v1!, p) : kind === "waist" ? fromLengthInput(v1!, p) : v1!;
    if (kind === "bp" && v2! >= v1!) {
      toast("The top number (systolic) should be higher than the bottom number.", "error");
      return;
    }
    addMeasure({ date, kind, value, value2: kind === "bp" ? v2 : undefined });
    if (kind === "bp") {
      const c = bpCategory(v1!, v2!);
      toast(c.urgent ? "Above 180/120: if you also have chest pain, shortness of breath or vision changes, call emergency services. Otherwise rest 5 minutes and measure again." : `Saved: ${v1}/${v2}, ${c.label.toLowerCase()}.`, c.urgent ? "error" : "info");
    } else toast("Measurement saved.");
    setV1(undefined);
    setV2(undefined);
  };
  return (
    <form
      className="measure-form"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="chips" role="group" aria-label="Measurement">
        {KINDS.map(([k, l]) => (
          <button key={k} type="button" className="chip" aria-pressed={kind === k} onClick={() => (setKind(k), setV1(undefined), setV2(undefined))}>
            {l}
          </button>
        ))}
      </div>
      <div className="fields">
        <label className="field">
          <span>Date</span>
          <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value || today())} />
        </label>
        {kind === "weight" && <NumberField label="Weight" unit={weightUnit(p)} value={v1} onChange={setV1} min={metric ? 25 : 55} max={metric ? 350 : 770} step={0.1} hint="Morning, after the bathroom, before breakfast." />}
        {kind === "waist" && <NumberField label="Waist" unit={lengthUnit(p)} value={v1} onChange={setV1} min={metric ? 40 : 16} max={metric ? 250 : 100} step={0.5} hint="Midway between lowest rib and hip bone, breathing out." />}
        {kind === "bp" && (
          <>
            <NumberField label="Systolic (top)" unit="mm Hg" value={v1} onChange={setV1} min={60} max={260} />
            <NumberField label="Diastolic (bottom)" unit="mm Hg" value={v2} onChange={setV2} min={30} max={160} hint="Seated, after 5 minutes of rest, arm at heart level." />
          </>
        )}
        {kind === "rhr" && <NumberField label="Resting pulse" unit="bpm" value={v1} onChange={setV1} min={30} max={140} hint="Before getting out of bed, or after 5 quiet minutes." />}
        {kind === "bodyFat" && <NumberField label="Body fat" unit="%" value={v1} onChange={setV1} min={3} max={70} step={0.1} />}
      </div>
      <button type="submit" className="btn" disabled={!ok}>
        Add {KINDS.find((k) => k[0] === kind)![1].toLowerCase()}
      </button>
    </form>
  );
}

function MeasureHistory() {
  const state = useDatum();
  const p = state.profile;
  const [open, setOpen] = useState(false);
  const all = [...state.measures].sort((a, b) => (a.date < b.date ? 1 : -1));
  if (!all.length) return null;
  const show = open ? all : all.slice(0, 6);
  const fmt = (m: (typeof all)[number]) =>
    m.kind === "weight" ? fmtWeight(m.value, p) : m.kind === "waist" ? fmtLength(m.value, p) : m.kind === "bp" ? `${m.value}/${m.value2} mm Hg` : m.kind === "rhr" ? `${m.value} bpm` : `${m.value}%`;
  return (
    <div className="history">
      <p className="cell-k">History</p>
      <div className="sheet-scroll">
        <table className="sheet dark-sheet">
          <caption className="sr-only">Measurement history</caption>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Measure</th>
              <th scope="col">Value</th>
              <th scope="col">
                <span className="sr-only">Delete</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {show.map((m) => (
              <tr key={m.id}>
                <td className="ref">{fmtLong(m.date)}</td>
                <td>{KINDS.find((k) => k[0] === m.kind)?.[1]}</td>
                <td className="ref">{fmt(m)}</td>
                <td className="num-col">
                  <button type="button" className="textbtn" onClick={() => deleteMeasure(m.id)} aria-label={`Delete ${KINDS.find((k) => k[0] === m.kind)?.[1]} from ${fmtLong(m.date)}`}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {all.length > 6 && (
        <button type="button" className="textbtn" onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? "Show fewer" : `Show all ${all.length}`}
        </button>
      )}
    </div>
  );
}

/* ───────────────────────── labs ───────────────────────── */

interface Draft {
  key: string;
  marker: string;
  value: number;
  unit: string;
  refLow?: number;
  refHigh?: number;
  note?: string;
  include: boolean;
}

function LabsSection() {
  const state = useDatum();
  const meta = useMeta();
  const [mode, setMode] = useState<"paste" | "photo" | "manual">("paste");
  const [text, setText] = useState("");
  const [date, setDate] = useState(today());
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const latestMap = latestLabs(state);
  const rows = MARKERS.filter((m) => latestMap.has(m.key)).map((m) => ({ def: m, r: latestMap.get(m.key)! }));
  const history = [...state.labs].sort((a, b) => (a.date < b.date ? 1 : -1));

  const readText = () => {
    const res = parseLabText(text);
    setDrafts(res.results.map((r, i) => ({ key: `p${i}`, marker: r.marker, value: r.value, unit: r.unit, refLow: r.refLow, refHigh: r.refHigh, note: r.guessedUnit ? "unit guessed" : undefined, include: true })));
    setSkipped(res.skipped.slice(0, 12));
    if (res.date) setDate(res.date);
    if (!res.results.length) setErr("No known markers found. Check the text, or add results by hand.");
    else setErr(null);
  };

  const readFile = async (file: File) => {
    setErr(null);
    if (file.size > 20 * 1024 * 1024) {
      setErr("That file is over 20 MB. Try a smaller photo or a PDF.");
      return;
    }
    const key = await getApiKey();
    if (!key) {
      setErr("Add your Anthropic API key in Settings to read photos and PDFs.");
      return;
    }
    setBusy(true);
    try {
      const { extractLabs } = await import("../lib/ai/claude");
      const mediaType = file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/jpeg");
      const out = await extractLabs(key, { file: { base64: await readFileAsBase64(file), mediaType } }, state.settings.aiModel);
      const ds: Draft[] = [];
      out.results.forEach((r, i) => {
        const def = marker(r.marker);
        if (!def) return;
        const v = convertToCanonical(def, r.value, r.unit);
        const lo = r.refLow !== null ? convertToCanonical(def, r.refLow, r.unit) : null;
        const hi = r.refHigh !== null ? convertToCanonical(def, r.refHigh, r.unit) : null;
        if (v === null) {
          ds.push({ key: `a${i}`, marker: def.key, value: r.value, unit: r.unit, note: `unknown unit "${r.unit}", check it`, include: false });
          return;
        }
        ds.push({ key: `a${i}`, marker: def.key, value: Number(v.toFixed(def.dp + 1)), unit: def.unit, refLow: lo ?? undefined, refHigh: hi ?? undefined, note: r.unit !== def.unit ? `converted from ${r.value} ${r.unit}` : undefined, include: true });
      });
      setDrafts(ds);
      setSkipped(out.other.map((o) => `${o.name} ${o.value} ${o.unit}`).slice(0, 12));
      if (out.collectedOn && isISODate(out.collectedOn)) setDate(out.collectedOn);
      if (!ds.length) setErr("Claude found no known markers in that file.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't read that file.");
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    if (!drafts) return;
    const keep = drafts.filter((d) => d.include);
    addLabs(keep.map((d) => ({ date, marker: d.marker, value: d.value, unit: d.unit, refLow: d.refLow, refHigh: d.refHigh, source: mode })));
    toast(`${keep.length} result${keep.length === 1 ? "" : "s"} saved.`);
    setDrafts(null);
    setText("");
    setSkipped([]);
  };

  return (
    <section className="band paper" id="labs" aria-labelledby="labs-title">
      <div className="inner">
        <Label>Labs</Label>
        <h2 id="labs-title" className="smaller">
          {rows.length ? (
            <>
              {rows.length} markers on <em>file</em>.
            </>
          ) : (
            <>
              Add your <em>lab results</em>.
            </>
          )}
        </h2>
        <p className="sys-atlas">
          <span className="cell-k">Where these come from</span>
          <a className="link" href={href("/anatomy/liver")}>
            The liver
          </a>
          <a className="link" href={href("/anatomy/kidney")}>
            The kidneys
          </a>
          <a className="link" href={href("/anatomy/heart")}>
            The heart
          </a>
        </p>
        {rows.length > 0 && (
          <div className="sheet-scroll">
            <table className="sheet labs-sheet">
              <caption>Latest result for each marker</caption>
              <thead>
                <tr>
                  <th scope="col">Marker</th>
                  <th scope="col" className="hide-s">System</th>
                  <th scope="col" className="hide-s">Date</th>
                  <th scope="col">Value</th>
                  <th scope="col" className="hide-s">Against the band</th>
                  <th scope="col">Reading</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ def, r }) => {
                  const v = classifyLab(r, state.profile);
                  return (
                    <tr key={def.key}>
                      <td>{def.name}</td>
                      <td className="ref hide-s">{SYSTEMS[def.system].name}</td>
                      <td className="ref hide-s">{fmtLong(r.date)}</td>
                      <td className="ref">
                        {fmtLabValue(r)} {def.unit}
                      </td>
                      <td className="hide-s">
                        <RangeBar value={r.value} lo={v.range[0]} hi={v.range[1]} level={v.level} label={`${def.name} ${fmtLabValue(r)}; ${v.label}`} />
                      </td>
                      <td>
                        <span className="status">
                          <Mark status={v.level} />
                          {v.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="lab-add">
          <p className="cell-k">Add results</p>
          <div className="chips" role="group" aria-label="How to add">
            <button type="button" className="chip" aria-pressed={mode === "paste"} onClick={() => (setMode("paste"), setDrafts(null), setErr(null))}>
              Paste text
            </button>
            <button type="button" className="chip" aria-pressed={mode === "photo"} onClick={() => (setMode("photo"), setDrafts(null), setErr(null))}>
              Photo or PDF
            </button>
            <button type="button" className="chip" aria-pressed={mode === "manual"} onClick={() => (setMode("manual"), setDrafts([]), setErr(null))}>
              By hand
            </button>
          </div>
          {mode === "paste" && !drafts && (
            <div className="paste">
              <label className="field">
                <span>Text of the report</span>
                <textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Copy the results from your patient portal, e.g.\nLDL Cholesterol   134   mg/dL   0 - 99\nHemoglobin A1c    5.5   %       4.8 - 5.6"} />
                <small>Read on this device. Nothing is sent anywhere.</small>
              </label>
              <button type="button" className="ghost" disabled={!text.trim()} onClick={readText}>
                Read the results
              </button>
            </div>
          )}
          {mode === "photo" && !drafts && (
            <div className="paste">
              <p className="muted small">
                Claude reads the photo or PDF with your own API key{meta.hasKey ? "" : " (add one in Settings first)"}. The file goes straight to Anthropic and is not stored by Datum.
              </p>
              {busy ? (
                <Loading>Reading the report</Loading>
              ) : (
                <label className="field file">
                  <span>Choose a photo or PDF</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,application/pdf" disabled={!meta.hasKey} onChange={(e) => e.target.files?.[0] && void readFile(e.target.files[0])} />
                </label>
              )}
              {!meta.hasKey && (
                <a className="link" href={href("/settings#ai")}>
                  Add an API key
                </a>
              )}
            </div>
          )}
          {err && (
            <p className="err-text" role="alert">
              {err}
            </p>
          )}
          {drafts && (
            <LabReview drafts={drafts} setDrafts={setDrafts} date={date} setDate={setDate} onSave={save} onCancel={() => (setDrafts(mode === "manual" ? [] : null), setErr(null))} manual={mode === "manual"} skipped={skipped} />
          )}
        </div>

        {history.length > 0 && (
          <details className="lab-history">
            <summary className="textbtn">All {history.length} results</summary>
            <div className="sheet-scroll">
              <table className="sheet">
                <caption className="sr-only">All lab results</caption>
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Marker</th>
                    <th scope="col">Value</th>
                    <th scope="col">
                      <span className="sr-only">Delete</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((r: LabResult) => (
                    <tr key={r.id}>
                      <td className="ref">{fmtLong(r.date)}</td>
                      <td>{marker(r.marker)?.name ?? r.marker}</td>
                      <td className="ref">
                        {fmtLabValue(r)} {r.unit}
                      </td>
                      <td className="num-col">
                        <button type="button" className="textbtn" onClick={() => deleteLab(r.id)} aria-label={`Delete ${marker(r.marker)?.name ?? r.marker} from ${fmtLong(r.date)}`}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
        <p className="muted small" style={{ marginTop: "var(--space-3)" }}>
          Results are stored in standard US units (mg/dL, ng/mL) and converted from mmol/L, nmol/L and mmol/mol when needed. Bands follow published guidelines.
        </p>
      </div>
    </section>
  );
}

function LabReview({
  drafts,
  setDrafts,
  date,
  setDate,
  onSave,
  onCancel,
  manual,
  skipped,
}: {
  drafts: Draft[];
  setDrafts: (d: Draft[]) => void;
  date: string;
  setDate: (d: string) => void;
  onSave: () => void;
  onCancel: () => void;
  manual: boolean;
  skipped: string[];
}) {
  const [mk, setMk] = useState(MARKERS[0].key);
  const [val, setVal] = useState<number | undefined>();
  const def = marker(mk)!;
  const n = drafts.filter((d) => d.include).length;
  return (
    <div className="lab-review">
      <div className="fields">
        <label className="field">
          <span>Collected on</span>
          <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value || today())} />
        </label>
      </div>
      {manual && (
        <div className="fields manual-row">
          <label className="field">
            <span>Marker</span>
            <select value={mk} onChange={(e) => setMk(e.target.value)}>
              {MARKERS.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <NumberField label="Value" unit={def.unit} value={val} onChange={setVal} min={0} max={100000} step={0.1} />
          <button
            type="button"
            className="ghost"
            disabled={val === undefined}
            onClick={() => {
              setDrafts([...drafts, { key: `m${Date.now()}`, marker: mk, value: val!, unit: def.unit, include: true }]);
              setVal(undefined);
            }}
          >
            Add row
          </button>
        </div>
      )}
      {drafts.length > 0 && (
        <div className="sheet-scroll">
          <table className="sheet">
            <caption>Check before saving</caption>
            <thead>
              <tr>
                <th scope="col">Save</th>
                <th scope="col">Marker</th>
                <th scope="col">Value</th>
                <th scope="col">Report range</th>
                <th scope="col">Note</th>
              </tr>
            </thead>
            <tbody>
              {drafts.map((d, i) => (
                <tr key={d.key}>
                  <td>
                    <input type="checkbox" checked={d.include} aria-label={`Save ${marker(d.marker)?.name}`} onChange={(e) => setDrafts(drafts.map((x, j) => (j === i ? { ...x, include: e.target.checked } : x)))} />
                  </td>
                  <td>{marker(d.marker)?.name}</td>
                  <td className="ref">
                    {fmtLabValue(d)} {d.unit}
                  </td>
                  <td className="ref">{d.refLow !== undefined || d.refHigh !== undefined ? `${d.refLow !== undefined ? fmtLabValue({ marker: d.marker, value: d.refLow }) : "…"}–${d.refHigh !== undefined ? fmtLabValue({ marker: d.marker, value: d.refHigh }) : "…"}` : "—"}</td>
                  <td className="wrap muted">{d.note ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {skipped.length > 0 && (
        <details>
          <summary className="textbtn">Lines not read ({skipped.length})</summary>
          <ul className="skipped mono small">
            {skipped.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </details>
      )}
      <div className="actions">
        <button type="button" className="ghost" disabled={!n} onClick={onSave}>
          Save {n} result{n === 1 ? "" : "s"}
        </button>
        <button type="button" className="textbtn" onClick={onCancel}>
          {manual ? "Clear" : "Start over"}
        </button>
      </div>
    </div>
  );
}

/* ───────────────────────── prescription ───────────────────────── */

type RxDraft = Omit<Partial<EyeRx>, "od" | "os"> & { od: Partial<EyeSide>; os: Partial<EyeSide> };

function RxSection() {
  const state = useDatum();
  const current = latestRx(state);
  const [editing, setEditing] = useState(false);
  const [d, setD] = useState<RxDraft>(() => (current ? { ...current } : { od: {}, os: {} }));
  const setSide = (side: "od" | "os", patch: Partial<EyeSide>) => setD((x) => ({ ...x, [side]: { ...x[side], ...patch } }));
  const ok = !!d.examDate && d.od.sph !== undefined && d.os.sph !== undefined;
  const all = [...state.rx].sort((a, b) => (a.examDate < b.examDate ? 1 : -1));
  return (
    <section className="band" id="rx" aria-labelledby="rx-title">
      <div className="inner">
        <Label>Eyes</Label>
        <h2 id="rx-title" className="smaller">
          {current ? (
            <>
              Prescription from <em>{fmtLong(current.examDate)}</em>.
            </>
          ) : (
            <>
              Add your glasses <em>prescription</em>.
            </>
          )}
        </h2>
        {!editing && current && (
          <p className="rx-line mono">
            OD {fmtNum(current.od.sph, 2)}
            {current.od.cyl ? ` / ${fmtNum(current.od.cyl, 2)} × ${current.od.axis ?? 0}°` : ""} · OS {fmtNum(current.os.sph, 2)}
            {current.os.cyl ? ` / ${fmtNum(current.os.cyl, 2)} × ${current.os.axis ?? 0}°` : ""}
            {current.pdRight && current.pdLeft ? ` · PD ${current.pdRight}/${current.pdLeft}` : current.pdTotal ? ` · PD ${current.pdTotal}` : ""}
          </p>
        )}
        {!editing && current && (
          <p className="sys-atlas">
            <span className="cell-k">What the numbers mean</span>
            <a className="link" href={href("/anatomy/eye")}>
              The eye
            </a>
          </p>
        )}
        {!editing && (
          <p className="actions">
            <button
              type="button"
              className="ghost"
              onClick={() => {
                setD(current ? { ...current } : { od: {}, os: {} });
                setEditing(true);
              }}
            >
              {current ? "Edit this prescription" : "Add a prescription"}
            </button>
            {current && (
              <button
                type="button"
                className="ghost"
                onClick={() => {
                  setD({ od: { ...current.od }, os: { ...current.os }, provider: current.provider, drivingRestriction: current.drivingRestriction, pdRight: current.pdRight, pdLeft: current.pdLeft, pdTotal: current.pdTotal });
                  setEditing(true);
                }}
              >
                Add a newer one
              </button>
            )}
            <a className="textbtn" href={href("/system/eyes")}>
              Read the prescription →
            </a>
          </p>
        )}
        {editing && (
          <form
            className="rx-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!ok) return;
              saveRx({
                id: d.id,
                examDate: d.examDate!,
                expiryDate: d.expiryDate || addMonths(d.examDate!, 24),
                od: d.od as EyeSide,
                os: d.os as EyeSide,
                pdRight: d.pdRight,
                pdLeft: d.pdLeft,
                pdTotal: d.pdTotal,
                provider: d.provider,
                notes: d.notes,
                drivingRestriction: d.drivingRestriction,
              });
              toast("Prescription saved.");
              setEditing(false);
            }}
          >
            <div className="fields">
              <label className="field">
                <span>Exam date</span>
                <input type="date" required value={d.examDate ?? ""} max={today()} onChange={(e) => setD({ ...d, examDate: e.target.value || undefined })} />
              </label>
              <label className="field">
                <span>Expiry date</span>
                <input type="date" value={d.expiryDate ?? ""} onChange={(e) => setD({ ...d, expiryDate: e.target.value || undefined })} />
                <small>Often two years after the exam. Left blank, Datum assumes two years.</small>
              </label>
            </div>
            <RxGrid rx={d} setSide={setSide} />
            <div className="fields">
              <NumberField label="PD right" unit="mm" value={d.pdRight} onChange={(v) => setD({ ...d, pdRight: v })} min={20} max={45} step={0.5} />
              <NumberField label="PD left" unit="mm" value={d.pdLeft} onChange={(v) => setD({ ...d, pdLeft: v })} min={20} max={45} step={0.5} />
              <label className="field">
                <span>Provider</span>
                <input value={d.provider ?? ""} onChange={(e) => setD({ ...d, provider: e.target.value || undefined })} maxLength={80} />
              </label>
              <label className="field">
                <span>Notes from the exam</span>
                <input value={d.notes ?? ""} onChange={(e) => setD({ ...d, notes: e.target.value || undefined })} maxLength={300} />
              </label>
            </div>
            <Check label="My driving licence requires corrective lenses" checked={!!d.drivingRestriction} onChange={(v) => setD({ ...d, drivingRestriction: v })} />
            <div className="actions">
              <button type="submit" className="ghost" disabled={!ok}>
                Save prescription
              </button>
              <button type="button" className="textbtn" onClick={() => setEditing(false)}>
                Cancel
              </button>
            </div>
          </form>
        )}
        {all.length > 1 && (
          <div className="sheet-scroll" style={{ marginTop: "var(--space-4)" }}>
            <table className="sheet dark-sheet">
              <caption className="sr-only">Prescription history</caption>
              <thead>
                <tr>
                  <th scope="col">Exam</th>
                  <th scope="col">OD sphere</th>
                  <th scope="col">OS sphere</th>
                  <th scope="col">
                    <span className="sr-only">Delete</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {all.map((r) => (
                  <tr key={r.id}>
                    <td className="ref">{fmtLong(r.examDate)}</td>
                    <td className="ref">{fmtNum(r.od.sph, 2)}</td>
                    <td className="ref">{fmtNum(r.os.sph, 2)}</td>
                    <td className="num-col">
                      <button type="button" className="textbtn" onClick={() => confirm("Delete this prescription?") && deleteRx(r.id)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
