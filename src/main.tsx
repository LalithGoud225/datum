import "@fontsource/manrope/latin-400.css";
import "@fontsource/manrope/latin-600.css";
import "@fontsource/manrope/latin-800.css";
import "@fontsource/jetbrains-mono/latin-400.css";
import "@fontsource/jetbrains-mono/latin-700.css";
import "./ui/styles.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { setNow } from "./lib/dates";
import { boot, flush, refreshWeek } from "./lib/store";

// For screenshots and tests: ?now=2026-12-28 pins "today". Never used in normal use.
const pinned = new URLSearchParams(location.search).get("now");
if (pinned && /^\d{4}-\d{2}-\d{2}/.test(pinned)) {
  const t = new Date(`${pinned.slice(0, 10)}T09:30:00`);
  if (!Number.isNaN(t.getTime())) setNow(() => t);
}

void boot();

// A new week can start while the app is open.
setInterval(refreshWeek, 60_000);
window.addEventListener("focus", refreshWeek);
window.addEventListener("pagehide", () => void flush());

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if (import.meta.env.PROD && "serviceWorker" in navigator && window.isSecureContext && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => undefined);
  });
}
