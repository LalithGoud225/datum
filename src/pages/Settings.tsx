import { useEffect, useRef, useState } from "react";
import { today } from "../lib/dates";
import { DEFAULT_TARGETS } from "../lib/defaults";
import { cleanState, describeData, encodePayload, linkFor } from "../lib/portable";
import { enterDemo, exitDemo, flush, getApiKey, importMerge, replaceAll, replan, resetAll, setApiKey, setProfile, setSettings, setTargets, useDatum, useMeta } from "../lib/store";
import type { DatumState, GoalId, Profile, Targets } from "../lib/types";
import { cmToFtIn, ftInToCm } from "../lib/units";
import { Check, download, Label, Loading, NumberField, toast } from "../ui/kit";
import { navigate } from "../ui/router";

const GOALS: Array<[GoalId, string]> = [
  ["focus", "Focus and study"],
  ["sleep", "Sleep better"],
  ["energy", "More energy"],
  ["stress", "Less stress"],
  ["weight", "Lose weight"],
  ["strength", "Get stronger"],
  ["eyes", "Eye comfort"],
  ["heart", "Heart health"],
];

const MODELS = [
  ["claude-opus-5-5", "Claude Opus 5.5 (recommended)"],
  ["claude-sonnet-5-5", "Claude Sonnet 5.5 (faster, lower cost)"],
] as const;

const TARGET_FIELDS: Array<[keyof Targets, string, string | undefined, number, number, number]> = [
  ["sleepHours", "Sleep a night", "h", 6, 10, 0.25],
  ["studyMinutes", "Study a day", "min", 10, 600, 5],
  ["studyDays", "Study days a week", undefined, 1, 7, 1],
  ["steps", "Steps a day", undefined, 2000, 30000, 500],
  ["activeMinutesWeek", "Active minutes a week", "min", 30, 1000, 10],
  ["strengthDays", "Strength days a week", undefined, 0, 7, 1],
  ["waterL", "Water a day", "L", 0.5, 6, 0.1],
  ["veg", "Fruit and veg a day", "portions", 1, 15, 1],
  ["eyeBreaks", "Eye breaks a day", undefined, 0, 40, 1],
  ["screenHoursMax", "Screen time cap", "h", 1, 18, 0.5],
  ["meditationMinutes", "Meditation a day", "min", 0, 120, 5],
];

export default function Settings() {
  const state = useDatum();
  const meta = useMeta();
  const p: Profile = state.profile ?? { bmiScale: "who", units: "metric", goals: [], createdAt: Date.now() };
  const demo = meta.mode === "demo";
  const ftIn = p.heightCm ? cmToFtIn(p.heightCm) : undefined;

  return (
    <>
      <section className="band compact" aria-labelledby="set-title">
        <div className="inner narrow">
          <Label>Settings</Label>
          <h1 id="set-title">
            Your drawing, your <em>data</em>.
          </h1>
          <p className="lead">
            {demo ? "You're in the demo. Changes here last until you leave it." : meta.savedAt ? `Saved in this browser at ${new Date(meta.savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.` : "Everything is saved in this browser as you go."}
          </p>
        </div>
      </section>

      <div className="band tight settings">
        <div className="inner narrow">
          <section className="set-section" aria-labelledby="s-profile">
            <Label as="h2" id="s-profile">
              Profile
            </Label>
            <div className="fields">
              <label className="field">
                <span>Name</span>
                <input value={p.name ?? ""} onChange={(e) => setProfile({ name: e.target.value || undefined })} maxLength={40} />
              </label>
              <label className="field">
                <span>Units</span>
                <select value={p.units} onChange={(e) => setProfile({ units: e.target.value as Profile["units"] })}>
                  <option value="metric">Metric (kg, cm)</option>
                  <option value="imperial">US (lb, in)</option>
                </select>
              </label>
              {p.units === "metric" ? (
                <NumberField label="Height" unit="cm" value={p.heightCm ? Math.round(p.heightCm * 10) / 10 : undefined} onChange={(v) => v && setProfile({ heightCm: v })} min={100} max={250} step={0.5} />
              ) : (
                <div className="field-pair">
                  <NumberField label="Height, feet" unit="ft" value={ftIn?.ft} onChange={(v) => v !== undefined && setProfile({ heightCm: ftInToCm(v, ftIn?.in ?? 0) })} min={3} max={8} />
                  <NumberField label="Inches" unit="in" value={ftIn?.in} onChange={(v) => setProfile({ heightCm: ftInToCm(ftIn?.ft ?? 5, v ?? 0) })} min={0} max={11} />
                </div>
              )}
              <NumberField label="Birth year" value={p.birthYear} onChange={(v) => setProfile({ birthYear: v })} min={1920} max={new Date().getFullYear() - 10} />
              <label className="field">
                <span>Sex</span>
                <select value={p.sex ?? ""} onChange={(e) => setProfile({ sex: (e.target.value || undefined) as Profile["sex"] })}>
                  <option value="">Prefer not to say</option>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                </select>
                <small>Only used for lab ranges.</small>
              </label>
              <label className="field">
                <span>BMI scale</span>
                <select value={p.bmiScale} onChange={(e) => setProfile({ bmiScale: e.target.value as Profile["bmiScale"] })}>
                  <option value="who">WHO standard</option>
                  <option value="asian">WHO Asian action points</option>
                </select>
              </label>
            </div>
            <div className="field" role="group" aria-labelledby="s-goals">
              <span id="s-goals">Goals (up to three)</span>
              <div className="chips">
                {GOALS.map(([id, label]) => {
                  const on = p.goals.includes(id);
                  return (
                    <button key={id} type="button" className="chip" aria-pressed={on} disabled={!on && p.goals.length >= 3} onClick={() => setProfile({ goals: on ? p.goals.filter((g) => g !== id) : [...p.goals, id] })}>
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="set-section" aria-labelledby="s-targets">
            <Label as="h2" id="s-targets">
              Tolerances
            </Label>
            <div className="fields">
              {TARGET_FIELDS.map(([k, label, unit, min, max, step]) => (
                <NumberField key={k} label={label} unit={unit} value={state.targets[k]} onChange={(v) => v !== undefined && setTargets({ [k]: v })} min={min} max={max} step={step} />
              ))}
            </div>
            <p className="actions">
              <button type="button" className="ghost" onClick={() => (replan(), toast("This week's plan was rebuilt with the new targets."))}>
                Rebuild this week's plan
              </button>
              <button type="button" className="textbtn" onClick={() => setTargets(DEFAULT_TARGETS)}>
                Reset to guideline defaults
              </button>
            </p>
          </section>

          <section className="set-section" aria-labelledby="s-app">
            <Label as="h2" id="s-app">
              App
            </Label>
            <div className="fields">
              <label className="field">
                <span>Drawing view</span>
                <select value={state.settings.twinMode} onChange={(e) => setSettings({ twinMode: e.target.value as "orbit" | "elevation" })}>
                  <option value="orbit">Orbit (3D, turns slowly)</option>
                  <option value="elevation">Elevations (front and side)</option>
                </select>
              </label>
              <label className="field">
                <span>Cortex address</span>
                <input type="url" inputMode="url" placeholder="https://…" value={state.settings.cortexUrl ?? ""} onChange={(e) => setSettings({ cortexUrl: e.target.value.trim() || undefined })} />
                <small>Link your Cortex second brain; Study shows a shortcut to it.</small>
              </label>
            </div>
            <Check label="Chime for eye breaks and finished study blocks" checked={state.settings.eyeBreakSound} onChange={(v) => setSettings({ eyeBreakSound: v })} />
          </section>

          <AiSection />
          <DataSection />
        </div>
      </div>
    </>
  );
}

function AiSection() {
  const state = useDatum();
  const meta = useMeta();
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [masked, setMasked] = useState<string | null>(null);
  useEffect(() => {
    void getApiKey().then((k) => setMasked(k ? `${k.slice(0, 10)}…${k.slice(-4)}` : null));
  }, [meta.hasKey]);

  const test = async (k: string) => {
    setBusy(true);
    setMsg(null);
    try {
      const { testKey } = await import("../lib/ai/claude");
      const name = await testKey(k, state.settings.aiModel);
      setMsg({ ok: true, text: `Key works with ${name}.` });
      return true;
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "The key didn't work." });
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="set-section" id="ai" aria-labelledby="s-ai">
      <Label as="h2" id="s-ai">
        Claude (optional)
      </Label>
      <p className="muted">
        With your own Anthropic API key, Claude can read lab reports from a photo or PDF and write a weekly coach review. Your key stays in this browser only: it is never put in exports or device links. Requests go straight from this browser to Anthropic. Each request costs a few cents on your Anthropic account.
      </p>
      {meta.hasKey && masked ? (
        <div className="key-row">
          <span className="mono">{masked}</span>
          <button type="button" className="ghost" disabled={busy} onClick={() => void getApiKey().then((k) => (k ? test(k) : false))}>
            Test the key
          </button>
          <button type="button" className="textbtn" onClick={() => void setApiKey(null).then(() => (setMsg(null), toast("API key removed from this browser.")))}>
            Remove
          </button>
        </div>
      ) : (
        <form
          className="key-row"
          onSubmit={(e) => {
            e.preventDefault();
            const k = key.trim();
            if (!k) return;
            void test(k).then((ok) => {
              if (ok) void setApiKey(k).then(() => setKey(""));
            });
          }}
        >
          <label className="field">
            <span>Anthropic API key</span>
            <input type="password" autoComplete="off" spellCheck={false} value={key} onChange={(e) => setKey(e.target.value)} placeholder="sk-ant-…" />
            <small>
              Create one at{" "}
              <a className="link" href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer">
                console.anthropic.com
              </a>
              .
            </small>
          </label>
          <button type="submit" className="ghost" disabled={!key.trim() || busy}>
            Check and save
          </button>
        </form>
      )}
      {busy && <Loading>Checking the key with Anthropic</Loading>}
      {msg && (
        <p className={msg.ok ? "ok-text" : "err-text"} role="status">
          {msg.text}
        </p>
      )}
      <div className="fields">
        <label className="field">
          <span>Model</span>
          <select value={state.settings.aiModel} onChange={(e) => setSettings({ aiModel: e.target.value })}>
            {MODELS.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
          <small>If a request is declined by a safety check, it is retried automatically on another suitable model.</small>
        </label>
      </div>
    </section>
  );
}

function DataSection() {
  const state = useDatum();
  const meta = useMeta();
  const demo = meta.mode === "demo";
  const [link, setLink] = useState<string | null>(null);
  const [incoming, setIncoming] = useState<{ data: DatumState; lines: string[]; name: string } | null>(null);
  const [confirmText, setConfirmText] = useState("");
  const file = useRef<HTMLInputElement>(null);

  const makeLink = async () => {
    // Plans are rebuilt on the other device; everything else travels.
    const data: Partial<DatumState> = { ...state };
    delete data.plans;
    const payload = await encodePayload({ app: "datum", v: 1, data });
    setLink(linkFor(location.href.split("#")[0], payload));
  };

  return (
    <section className="set-section" id="data" aria-labelledby="s-data">
      <Label as="h2" id="s-data">
        Your data
      </Label>
      <div className="data-grid">
        <div className="panel quiet">
          <p className="cell-k">Back up</p>
          <p className="muted small">A JSON file with everything except your API key.</p>
          <button type="button" className="ghost" onClick={() => download(`datum-backup-${today()}.json`, JSON.stringify({ app: "datum", v: 1, exportedAt: new Date().toISOString(), data: state }, null, 1))}>
            Export everything
          </button>
        </div>
        <div className="panel quiet">
          <p className="cell-k">Restore</p>
          <p className="muted small">Merge a backup into this browser, or replace everything with it.</p>
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            aria-label="Choose a Datum backup file"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              try {
                const raw = JSON.parse(await f.text());
                const data = cleanState(raw?.app === "datum" ? raw.data : raw);
                setIncoming({ data, lines: describeData(data), name: f.name });
              } catch {
                toast("That file isn't a Datum backup.", "error");
              }
            }}
          />
          <button type="button" className="ghost" disabled={demo} onClick={() => file.current?.click()}>
            Choose a backup
          </button>
        </div>
        <div className="panel quiet">
          <p className="cell-k">Move to another device</p>
          <p className="muted small">A private link that carries your data in the part after the #, which is never sent to a server.</p>
          <button type="button" className="ghost" onClick={() => void makeLink()}>
            Make a device link
          </button>
        </div>
      </div>

      {incoming && (
        <div className="panel attn import-preview" role="region" aria-label="Backup preview">
          <p className="label plain">{incoming.name}</p>
          <ul className="plain-list">
            {incoming.lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          <div className="actions">
            <button type="button" className="ghost" onClick={() => (importMerge(incoming.data), setIncoming(null), toast("Backup merged."))}>
              Merge into this browser
            </button>
            <button type="button" className="ghost" onClick={() => confirm("Replace everything in this browser with the backup?") && (replaceAll(incoming.data), setIncoming(null), toast("Backup restored."))}>
              Replace everything
            </button>
            <button type="button" className="textbtn" onClick={() => setIncoming(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {link && (
        <div className="panel attn device-link">
          <p className="label plain">Private link · {Math.round(link.length / 1024)} KB</p>
          <p className="muted small">Anyone with this link can read your data. Send it only to yourself, then open it on the other device.</p>
          <textarea readOnly rows={3} value={link} onFocus={(e) => e.currentTarget.select()} aria-label="Device link" />
          <div className="actions">
            <button type="button" className="ghost" onClick={() => void navigator.clipboard?.writeText(link).then(() => toast("Link copied."), () => toast("Couldn't copy. Select the text and copy it.", "error"))}>
              Copy the link
            </button>
            <button type="button" className="textbtn" onClick={() => setLink(null)}>
              Hide
            </button>
          </div>
        </div>
      )}

      <div className="data-grid">
        <div className="panel quiet">
          <p className="cell-k">Demo</p>
          <p className="muted small">{demo ? "You're looking at a fictional subject." : "Explore Datum with 10 weeks of fictional data. Your own data stays untouched."}</p>
          {demo ? (
            <button type="button" className="ghost" onClick={() => void exitDemo().then(() => navigate("/"))}>
              Leave the demo
            </button>
          ) : (
            <button type="button" className="ghost" onClick={() => (void flush(), enterDemo(), navigate("/"))}>
              Open the demo
            </button>
          )}
        </div>
        {!demo && (
          <div className="panel quiet danger">
            <p className="cell-k">Delete everything</p>
            <p className="muted small">Erases all data in this browser. Export a backup first. Type DELETE to confirm.</p>
            <div className="key-row">
              <label className="field">
                <span className="sr-only">Type DELETE to confirm</span>
                <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="DELETE" autoComplete="off" />
              </label>
              <button
                type="button"
                className="ghost risk"
                disabled={confirmText !== "DELETE"}
                onClick={() =>
                  void resetAll().then(() => {
                    setConfirmText("");
                    toast("All data deleted from this browser.");
                    navigate("/");
                  })
                }
              >
                Delete
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
