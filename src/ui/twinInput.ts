import { revisions } from "../lib/revisions";
import type { Reports } from "../lib/scoring";
import { STATUS_LABEL, SYSTEMS } from "../lib/systems";
import { SYSTEM_IDS, type DatumState, type ISODate, type Status } from "../lib/types";
import type { TwinProps } from "../twin/Twin";

export function twinInput(state: DatumState, reports: Reports, asOf: ISODate): Omit<TwinProps, "mode" | "onModeChange" | "onOpen"> {
  const revs = revisions(state);
  const rev = revs[revs.length - 1];
  const first = revs[0];
  const systems = SYSTEM_IDS.map((id) => ({
    id,
    status: reports.systems[id].status,
    score: reports.systems[id].score,
    delta: reports.systems[id].delta,
  }));
  const groups = (["ok", "drift", "off", "unknown"] as Status[])
    .map((st) => {
      const names = systems.filter((s) => s.status === st).map((s) => SYSTEMS[s.id].name);
      return names.length ? `${STATUS_LABEL[st]}: ${names.join(", ")}.` : "";
    })
    .filter(Boolean)
    .join(" ");
  return {
    systems,
    whtr: rev?.whtr,
    whtrEstimated: rev?.whtrEstimated ?? true,
    ghostWhtr: revs.length > 1 ? first.whtr : undefined,
    heightMm: state.profile?.heightCm ? state.profile.heightCm * 10 : undefined,
    title: { subject: state.profile?.name || "You", rev: rev?.letter ?? "—", date: asOf },
    label: `Contour drawing of your body${rev ? `, revision ${rev.letter}` : ""}. ${groups}`,
  };
}
