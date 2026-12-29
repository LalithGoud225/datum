import { lazy, Suspense, useEffect, useRef } from "react";
import { exitDemo, useDatum, useMeta } from "./lib/store";
import { Loading, Toasts } from "./ui/kit";
import { href, navigate, scrollToAnchor, useRoute } from "./ui/router";
import { BreakPrompt, TimerBadge } from "./ui/TimerBits";
import Home from "./pages/Home";
import Welcome from "./pages/Welcome";

const Calibrate = lazy(() => import("./pages/Calibrate"));
const Log = lazy(() => import("./pages/Log"));
const SystemPage = lazy(() => import("./pages/System"));
const Focus = lazy(() => import("./pages/Focus"));
const Body = lazy(() => import("./pages/Body"));
const Study = lazy(() => import("./pages/Study"));
const Review = lazy(() => import("./pages/Review"));
const Settings = lazy(() => import("./pages/Settings"));
const Evidence = lazy(() => import("./pages/Evidence"));
const Import = lazy(() => import("./pages/Import"));
const Anatomy = lazy(() => import("./pages/Anatomy"));

const NAV = [
  { to: "/", label: "Today", key: "" },
  { to: "/log", label: "Log", key: "log" },
  { to: "/focus", label: "Focus", key: "focus" },
  { to: "/body", label: "Body", key: "body" },
  { to: "/anatomy", label: "Anatomy", key: "anatomy" },
  { to: "/study", label: "Study", key: "study" },
  { to: "/review", label: "Review", key: "review" },
  { to: "/settings", label: "Settings", key: "settings" },
];

const SHORTCUTS: Record<string, string> = { t: "/", h: "/", l: "/log", f: "/focus", b: "/body", a: "/anatomy", s: "/study", r: "/review", ",": "/settings" };

export function DatumMark({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 30" width={size * 0.8} height={size} aria-hidden="true">
      <rect x="2" y="1" width="20" height="17" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7.6 14.6 L12 4.4 L16.4 14.6 M9.3 10.9 H14.7" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 18 V23 M5.5 29 L12 22.5 L18.5 29 Z" stroke="currentColor" strokeWidth="1.6" fill="currentColor" strokeLinejoin="miter" />
    </svg>
  );
}

const OPEN_WITHOUT_PROFILE = new Set(["calibrate", "import", "evidence", "settings", "welcome"]);

export default function App() {
  const route = useRoute();
  const state = useDatum();
  const meta = useMeta();
  const help = useRef<HTMLDialogElement>(null);
  const section = route.path[0] ?? "";

  // A link straight to a section, like #/settings#ai, on first load.
  useEffect(() => {
    if (meta.ready && route.anchor) scrollToAnchor(route.anchor);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta.ready]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.closest("input, textarea, select, [contenteditable='true']") || t.isContentEditable)) return;
      if (help.current?.open) return;
      if (e.key === "?") {
        e.preventDefault();
        help.current?.showModal();
        return;
      }
      const to = SHORTCUTS[e.key.toLowerCase()];
      if (to && (state.profile || meta.mode === "demo")) {
        e.preventDefault();
        navigate(to);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state.profile, meta.mode]);

  if (!meta.ready) {
    return (
      <main id="main" className="band">
        <div className="inner">
          <Loading>Opening your drawing</Loading>
        </div>
      </main>
    );
  }

  const hasProfile = !!state.profile || meta.mode === "demo";
  const page = (() => {
    if (!hasProfile && !OPEN_WITHOUT_PROFILE.has(section)) return <Welcome />;
    switch (section) {
      case "":
        return <Home />;
      case "welcome":
        return <Welcome />;
      case "calibrate":
        return <Calibrate />;
      case "log":
        return <Log date={route.path[1]} />;
      case "system":
        return <SystemPage id={route.path[1]} />;
      case "focus":
        return <Focus />;
      case "body":
        return <Body />;
      case "study":
        return <Study />;
      case "review":
        return <Review date={route.path[1]} />;
      case "settings":
        return <Settings />;
      case "evidence":
        return <Evidence />;
      case "import":
        return <Import />;
      case "anatomy":
        return <Anatomy plate={route.path[1]} />;
      default:
        return <NotFound />;
    }
  })();

  const showNav = hasProfile;
  const current = (key: string) => (section === key || (key === "" && section === "system") ? "page" : undefined);

  return (
    <>
      <a className="skip" href="#main" onClick={(e) => (e.preventDefault(), document.getElementById("main")?.focus())}>
        Skip to content
      </a>
      <header className="topbar">
        <div className="inner">
          <a className="brand" href={href("/")}>
            <DatumMark />
            <b>Datum</b>
          </a>
          {showNav ? (
            <>
              <nav aria-label="Main">
                {NAV.map((n) => (
                  <a key={n.to} href={href(n.to)} aria-current={current(n.key)}>
                    {n.label}
                  </a>
                ))}
              </nav>
              <TimerBadge />
              <details className="menu">
                <summary>Menu</summary>
                <div onClick={(e) => (e.currentTarget.parentElement as HTMLDetailsElement).removeAttribute("open")}>
                  {NAV.map((n) => (
                    <a key={n.to} href={href(n.to)} aria-current={current(n.key)}>
                      {n.label}
                    </a>
                  ))}
                  <a href={href("/evidence")}>Evidence</a>
                </div>
              </details>
            </>
          ) : (
            <nav aria-label="Main" className="nav-min">
              <a href={href("/evidence")}>Evidence</a>
              <a href={href("/calibrate")}>Start</a>
            </nav>
          )}
        </div>
      </header>
      {meta.mode === "demo" && (
        <section className="demo-banner" aria-label="Demo mode">
          <div className="inner">
            <span>Demo · a fictional subject. Nothing here is saved.</span>
            <button type="button" onClick={() => void exitDemo().then(() => navigate("/"))}>
              Leave the demo
            </button>
          </div>
        </section>
      )}
      {meta.saveError && (
        <section className="demo-banner" aria-label="Save error">
          <div className="inner">
            <span role="alert">Couldn't save to this browser: {meta.saveError}. Export your data from Settings to keep a copy.</span>
          </div>
        </section>
      )}
      <main id="main" tabIndex={-1}>
        <Suspense
          fallback={
            <div className="band">
              <div className="inner">
                <Loading>Loading this page</Loading>
              </div>
            </div>
          }
        >
          {page}
        </Suspense>
      </main>
      <footer className="footer">
        <div className="inner">
          <p>
            <b>Datum</b> keeps your data in this browser. There is no account and no server. It is a self-tracking tool, not medical advice: talk to a clinician about anything that worries you.
          </p>
          <p className="footer-links">
            <a href={href("/evidence")}>Evidence</a>
            <a href={href("/settings")}>Your data</a>
            <button type="button" onClick={() => help.current?.showModal()}>
              Shortcuts <kbd>?</kbd>
            </button>
          </p>
        </div>
      </footer>
      <dialog ref={help} className="dialog" aria-labelledby="kbd-title">
        <p className="label" id="kbd-title">
          Keyboard shortcuts
        </p>
        <dl className="kbd-list">
          {[
            ["T", "Today"],
            ["L", "Log today"],
            ["F", "Focus plan"],
            ["B", "Body and labs"],
            ["A", "Anatomy atlas"],
            ["S", "Study timer"],
            ["R", "Weekly review"],
            [",", "Settings"],
            ["←  →", "Rotate the drawing (when it has focus)"],
            ["?", "This list"],
          ].map(([k, v]) => (
            <div key={k}>
              <dt>
                <kbd>{k}</kbd>
              </dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <form method="dialog">
          <button className="ghost">Close</button>
        </form>
      </dialog>
      <BreakPrompt />
      <Toasts />
    </>
  );
}

function NotFound() {
  return (
    <section className="band">
      <div className="inner narrow">
        <p className="label">Not found</p>
        <h2>This sheet isn't in the drawing set.</h2>
        <p className="lead">The link may be old. Go back to today's drawing.</p>
        <p style={{ marginTop: "var(--space-4)" }}>
          <a className="btn" href={href("/")}>
            Back to today
          </a>
        </p>
      </div>
    </section>
  );
}
