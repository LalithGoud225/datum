import { useSyncExternalStore } from "react";

/** Hash routing: works on GitHub Pages and from a saved file, and keeps data in the fragment private. */

export interface Route {
  path: string[];
  query: URLSearchParams;
  /** In-page target: "#/body#labs" scrolls to the element with id "labs". */
  anchor: string | null;
  raw: string;
}

function parse(): Route {
  const full = typeof location === "undefined" ? "/" : location.hash.replace(/^#/, "") || "/";
  const [h, anchor] = full.split("#");
  const [p, q = ""] = h.split("?");
  return { path: p.split("/").filter(Boolean).map(decodeURIComponent), query: new URLSearchParams(q), anchor: anchor || null, raw: full };
}

let current = parse();
const listeners = new Set<() => void>();

if (typeof window !== "undefined") {
  window.addEventListener("hashchange", () => {
    const prev = current.path.join("/");
    current = parse();
    listeners.forEach((l) => l());
    if (current.anchor) scrollToAnchor(current.anchor);
    else if (current.path.join("/") !== prev) {
      window.scrollTo({ top: 0 });
      requestAnimationFrame(() => document.getElementById("main")?.focus({ preventScroll: true }));
    }
  });
}

/** Lazy pages render after the hash changes, so try for a moment. */
export function scrollToAnchor(id: string, tries = 20) {
  const el = document.getElementById(id);
  if (el) {
    el.scrollIntoView({ block: "start" });
    const focusable = el.matches("h1,h2,h3,section,[tabindex]") ? el : el.querySelector<HTMLElement>("h2,h3");
    if (focusable && !focusable.hasAttribute("tabindex")) focusable.setAttribute("tabindex", "-1");
    focusable?.focus({ preventScroll: true });
  } else if (tries > 0) setTimeout(() => scrollToAnchor(id, tries - 1), 50);
}

export function useRoute(): Route {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => current,
  );
}

export function navigate(to: string, opts: { replace?: boolean } = {}) {
  const hash = to.startsWith("#") ? to : `#${to}`;
  if (opts.replace) {
    history.replaceState(null, "", hash);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  } else {
    location.hash = hash;
  }
}

export const href = (to: string) => `#${to}`;
