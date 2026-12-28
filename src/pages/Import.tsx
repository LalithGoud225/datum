import { useEffect, useState } from "react";
import { cleanState, decodePayload, describeData } from "../lib/portable";
import { exitDemo, importMerge, replan, useDatum, useMeta } from "../lib/store";
import type { DatumState } from "../lib/types";
import { Label, Loading, toast } from "../ui/kit";
import { navigate, useRoute } from "../ui/router";

export default function Import() {
  const route = useRoute();
  const meta = useMeta();
  const state = useDatum();
  const [raw] = useState(() => route.query.get("d"));
  const [data, setData] = useState<Partial<DatumState> | null>(null);
  const [note, setNote] = useState<string | undefined>();
  const [err, setErr] = useState<string | null>(null);
  const [pasted, setPasted] = useState("");

  const read = async (s: string) => {
    setErr(null);
    try {
      const p = await decodePayload(s);
      const clean = cleanState({ ...p.data, version: 1 });
      // Keep only what the link actually carried.
      const picked: Partial<DatumState> = {};
      for (const k of Object.keys(p.data) as Array<keyof DatumState>) (picked as Record<string, unknown>)[k] = clean[k];
      setData(picked);
      setNote(p.note);
    } catch (e) {
      setErr(e instanceof Error && e.message.includes("Datum") ? e.message : "This link is damaged or incomplete. Copy the whole link and try again.");
    }
  };

  useEffect(() => {
    if (!raw) return;
    // Take the data out of the address bar and browser history right away.
    history.replaceState(null, "", "#/import");
    void read(raw);
  }, [raw]);

  const lines = data ? describeData(data) : [];
  const apply = async () => {
    if (!data) return;
    if (meta.mode === "demo") await exitDemo();
    importMerge(data);
    replan();
    toast("Added to this browser.");
    navigate("/");
  };

  return (
    <section className="band" aria-labelledby="imp-title">
      <div className="inner narrow">
        <Label>Import</Label>
        <h1 id="imp-title">
          Bring your <em>data</em> in.
        </h1>
        {raw && !data && !err && <Loading>Reading the link</Loading>}
        {data && (
          <div className="panel attn import-preview">
            <p className="label plain">This link contains</p>
            {note && <p>{note}</p>}
            <ul className="plain-list">
              {lines.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
            <p className="muted small">
              {state.profile ? "It will be merged with the data already in this browser; where both have the same item, the link wins." : "It will be saved in this browser only."} Nothing is uploaded.
            </p>
            <div className="actions">
              <button type="button" className="btn" onClick={() => void apply()}>
                Add to this browser
              </button>
              <button type="button" className="textbtn" onClick={() => (setData(null), navigate("/"))}>
                Cancel
              </button>
            </div>
          </div>
        )}
        {err && (
          <p className="err-text" role="alert">
            {err}
          </p>
        )}
        {!data && (
          <form
            className="paste"
            onSubmit={(e) => {
              e.preventDefault();
              const m = /[#&?]d=([A-Za-z0-9._-]+)/.exec(pasted.trim());
              void read(m ? m[1] : pasted.trim());
            }}
          >
            <p className="lead">Paste a Datum device link. To restore a backup file, use Settings.</p>
            <label className="field">
              <span>Device link</span>
              <textarea rows={3} value={pasted} onChange={(e) => setPasted(e.target.value)} spellCheck={false} />
            </label>
            <div className="actions">
              <button type="submit" className="ghost" disabled={!pasted.trim()}>
                Read the link
              </button>
              <a className="textbtn" href="#/settings#data">
                Restore a backup file
              </a>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
