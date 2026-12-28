import { useEffect, useId, useState, useSyncExternalStore, type ReactNode } from "react";
import { evidence } from "../lib/evidence";
import { STATUS_LABEL } from "../lib/systems";
import type { Status } from "../lib/types";

export function Label({ children, plain, as: Tag = "p", id }: { children: ReactNode; plain?: boolean; as?: "p" | "h2" | "h3"; id?: string }) {
  return (
    <Tag className={`label ${plain ? "plain" : ""}`} id={id}>
      {children}
    </Tag>
  );
}

export function Mark({ status }: { status: Status }) {
  return <span className={`mark mark-${status}`} aria-hidden="true" />;
}

export function StatusText({ status, children }: { status: Status; children?: ReactNode }) {
  return (
    <span className="status">
      <Mark status={status} />
      {children ?? STATUS_LABEL[status]}
    </span>
  );
}

export function Loading({ children }: { children: ReactNode }) {
  return (
    <p className="loading" role="status">
      {children}
    </p>
  );
}

/* ───────────────────────── fields ───────────────────────── */

const toText = (v: number | undefined) => (v === undefined || Number.isNaN(v) ? "" : String(v));

export function NumberField({
  label,
  value,
  onChange,
  unit,
  step = 1,
  min,
  max,
  hint,
  placeholder,
  name,
  srLabel,
}: {
  srLabel?: boolean;
  label: string;
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  unit?: string;
  step?: number;
  min?: number;
  max?: number;
  hint?: ReactNode;
  placeholder?: string;
  name?: string;
}) {
  const [text, setText] = useState(toText(value));
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setText(toText(value));
  }, [value, focused]);
  const n = text.trim() === "" ? undefined : Number(text.replace(",", "."));
  const invalid = n !== undefined && (Number.isNaN(n) || (min !== undefined && n < min) || (max !== undefined && n > max));
  const id = useId();
  return (
    <label className={`field ${invalid ? "invalid" : ""}`}>
      <span className={srLabel ? "sr-only" : undefined}>{label}</span>
      <span className="unit">
        <input
          name={name}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={text}
          placeholder={placeholder}
          aria-invalid={invalid || undefined}
          aria-describedby={hint || invalid ? `${id}-hint` : undefined}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => {
            const t = e.target.value;
            setText(t);
            const v = t.trim() === "" ? undefined : Number(t.replace(",", "."));
            if (v === undefined) onChange(undefined);
            else if (!Number.isNaN(v) && (min === undefined || v >= min) && (max === undefined || v <= max)) onChange(v);
          }}
          onKeyDown={(e) => {
            if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
            e.preventDefault();
            const base = n !== undefined && !Number.isNaN(n) ? n : (min ?? 0);
            let v = Math.round((base + (e.key === "ArrowUp" ? step : -step)) * 1000) / 1000;
            if (min !== undefined) v = Math.max(min, v);
            if (max !== undefined) v = Math.min(max, v);
            setText(String(v));
            onChange(v);
          }}
        />
        {unit && <i>{unit}</i>}
      </span>
      {invalid ? (
        <small className="err" id={`${id}-hint`}>
          {min !== undefined && max !== undefined ? `Enter a number from ${min} to ${max}.` : "Enter a number."}
        </small>
      ) : hint ? (
        <small id={`${id}-hint`}>{hint}</small>
      ) : null}
    </label>
  );
}

export function TimeField({ label, value, onChange, hint }: { label: string; value: string | undefined; onChange: (v: string | undefined) => void; hint?: string }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input type="time" value={value ?? ""} onChange={(e) => onChange(e.target.value || undefined)} />
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Scale({
  label,
  value,
  onChange,
  low,
  high,
}: {
  label: string;
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  low: string;
  high: string;
}) {
  const id = useId();
  return (
    <div className="field" role="group" aria-labelledby={id}>
      <span id={id}>{label}</span>
      <div className="scale">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={value === n}
            aria-label={`${n} of 5${n === 1 ? `, ${low}` : n === 5 ? `, ${high}` : ""}`}
            onClick={() => onChange(value === n ? undefined : n)}
          >
            {n}
          </button>
        ))}
      </div>
      <span className="scale-ends" aria-hidden="true">
        <span>1 · {low}</span>
        <span>{high} · 5</span>
      </span>
    </div>
  );
}

export function Check({ label, checked, onChange }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

/* ───────────────────────── evidence ───────────────────────── */

export function Sources({ ids, compact }: { ids: string[]; compact?: boolean }) {
  const list = ids.map((id) => ({ id, e: evidence(id) })).filter((x) => x.e);
  if (!list.length) return null;
  if (compact) {
    return (
      <span className="sources">
        {list.map(({ id, e }, i) => (
          <span key={id}>
            {i ? " · " : ""}
            <a className="link" href={e!.url} target="_blank" rel="noreferrer">
              {e!.short}
            </a>
          </span>
        ))}
      </span>
    );
  }
  return (
    <ul className="source-list">
      {list.map(({ id, e }) => (
        <li key={id}>
          <a className="link" href={e!.url} target="_blank" rel="noreferrer">
            {e!.short}
          </a>{" "}
          <span className="muted">{e!.claim}</span>
        </li>
      ))}
    </ul>
  );
}

/* ───────────────────────── adherence squares ───────────────────────── */

export function Squares({ marks, labels }: { marks: Array<boolean | null | "future">; labels: string[] }) {
  return (
    <span className="squares" role="img" aria-label={marks.map((m, i) => `${labels[i]}: ${m === true ? "done" : m === false ? "missed" : m === "future" ? "to come" : "no data"}`).join(", ")}>
      {marks.map((m, i) => (
        <i key={i} className={m === true ? "sq-done" : m === false ? "sq-miss" : m === "future" ? "sq-future" : "sq-none"} />
      ))}
    </span>
  );
}

/* ───────────────────────── toasts ───────────────────────── */

interface Toast {
  id: number;
  text: string;
  tone: "info" | "error";
}
let toasts: Toast[] = [];
const toastListeners = new Set<() => void>();
let toastId = 0;

export function toast(text: string, tone: Toast["tone"] = "info") {
  const t = { id: ++toastId, text, tone };
  toasts = [...toasts, t].slice(-3);
  toastListeners.forEach((l) => l());
  setTimeout(() => {
    toasts = toasts.filter((x) => x.id !== t.id);
    toastListeners.forEach((l) => l());
  }, 4200);
}

export function Toasts() {
  const list = useSyncExternalStore(
    (l) => {
      toastListeners.add(l);
      return () => toastListeners.delete(l);
    },
    () => toasts,
    () => toasts,
  );
  return (
    <div className="toasts" role="status" aria-live="polite">
      {list.map((t) => (
        <p key={t.id} className={`toast toast-${t.tone}`}>
          {t.text}
        </p>
      ))}
    </div>
  );
}

/* ───────────────────────── files ───────────────────────── */

export function download(name: string, text: string, type = "application/json") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function readFileAsText(file: File): Promise<string> {
  return file.text();
}

export async function readFileAsBase64(file: File): Promise<string> {
  const buf = new Uint8Array(await file.arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}
