# How Datum works

Datum is a static, local-first web app. There is no backend: the browser holds the data, runs the scoring and draws the pictures. This page explains the pieces in the order data flows through them.

```
check-ins, timer, body, labs, eyes
        │
        ▼
  DatumState (IndexedDB) ──► scoring ──► seven system reports
                                │              │
                                ▼              ▼
                    links checked in your data ──► weekly plan (the lever)
                                │              │
                                ▼              ▼
                       connection drawing   contour drawing, review, experiments
```

## Source layout

| Folder | What lives there |
|---|---|
| `src/lib/` | Everything that is not UI: types, storage, scoring, links, plans, experiments, labs, eyes, body, dates, statistics |
| `src/lib/ai/` | The optional Claude calls. Loaded on demand as its own chunk |
| `src/twin/` | The contour drawing of the body: the 3D ring model and its 2D canvas renderer |
| `src/anatomy/` | The anatomy atlas: the full-body figure, the seven plates, their shared kit and the geometry helpers |
| `src/ui/` | Shared UI: the connection drawing, charts, timer parts, form kit, hash router, styles |
| `src/pages/` | One file per screen |
| `tests/` | Unit tests (Vitest), and browser checks in `tests/e2e/` (Playwright) |
| `scripts/` | Asset generation (icons and the social preview) |

## Data

All data is one `DatumState` object:

| Field | Holds |
|---|---|
| `profile` | Height, birth year, BMI scale, goals, optional name and sex (sex is used only for lab ranges) |
| `targets` | Personal targets: study minutes, steps, active minutes, water, screen hours and so on |
| `days` | One `DayLog` per date: sleep, mood, energy, stress, eye strain, study, steps, food, water, notes |
| `measures` | Weight, waist, blood pressure and resting heart rate, each dated |
| `labs` | Lab results in canonical units, each dated |
| `rx` | Eye prescriptions |
| `sessions` | Study-timer sessions with their eye breaks |
| `plans` | One plan per week, with daily ticks |
| `trials` | Experiments and their status |
| `settings` | Theme, units, timer and AI preferences |

The state is kept in memory, and every change is written to IndexedDB (`src/lib/idb.ts`, one key-value store). The API key is stored under its own key, so it can never end up in an export. Demo mode swaps in a generated state (`src/lib/demo.ts`) that is never saved.

## Scoring

Each system is a weighted set of **drivers** (`src/lib/scoring.ts`). A driver turns a recent average into a 0–100 score with a piecewise-linear curve anchored on a guideline, for example 7–9 hours of sleep or 150 active minutes a week. A driver with no data has no score and does not count.

| System | Drivers (weight) |
|---|---|
| Sleep | Hours slept (0.5), bedtime regularity (0.3), sleep quality (0.2) |
| Mood | Mood (0.45), stress (0.35), energy (0.2) |
| Learning | Study minutes (0.45), study days (0.3), focus quality (0.25) |
| Eyes | Prescription and exam (0.3), eye strain (0.3), 20-20-20 breaks (0.25), screen hours (0.15) |
| Heart | Blood pressure (0.35), active minutes (0.3), resting heart rate (0.2), lipids and blood (0.15) |
| Metabolism | BMI (0.45, or 0.18 with a recent waist), waist-to-height (0.27), labs (0.2), fruit and veg (0.15), water (0.12), alcohol (0.08) |
| Movement | Steps (0.4), active minutes (0.35), strength sessions (0.25) |

A system's score is the weighted mean of its known drivers, and its **confidence** is the share of weight that has data. The status follows the score: **in tolerance** at 75 or more, **drifting** at 55–74, **out of tolerance** below 55. A badly-off heavy driver, or a value flagged for a clinician, holds the system at drifting at best, so an average can't hide a real problem.

The overall score and every "up/down on last week" figure compare like with like: only systems scored in both weeks count.

## Links between systems

`src/lib/links.ts` holds twelve research-backed links, such as *sleep → mood* and *movement → sleep*. Each has a strength and the sources behind it ([EVIDENCE.md](EVIDENCE.md)). Most links also name a daily pair to test, for example last night's hours against today's mood.

A link is **confirmed in your data** when, over at least 14 paired days, the Pearson correlation has the expected sign, |r| ≥ 0.3 and p < 0.05. Then the connection drawing turns that line solid, and Datum describes the effect in your own numbers, for example "mood averages 3.9 after 7 h or more vs 2.7 after less than 7 h".

## The weekly plan

`src/lib/focus.ts` builds one plan per week from a library of actions. Each candidate action fixes one driver of one system and gets a priority:

```
priority = 100 × deficit × (0.5 + driver weight) × leverage × root factor × goal weight × urgency
```

- **Deficit** is how far the driver is from 100.
- **Leverage** is how much fixing this system helps the others: 1 + Σ 0.25 × link strength × (1 + |r| if confirmed) × deficit of the system it feeds.
- **Root factor** damps a symptom when a confirmed upstream cause explains it. If poor sleep explains low mood, the plan works on sleep first. In a loop, only the stronger direction counts.
- **Goal weight** favours the systems you chose as goals.
- **Urgency** lifts one-off tasks such as an overdue eye exam.
- An action that your own data backs gets 10% more.

The plan takes up to three habits from different systems plus up to four tasks. The first habit's system is the week's **lever**. With fewer than five logged days in the last two weeks, the first habit is a daily check-in, so the drawing calibrates before it gives advice.

## Experiments

A trial (`src/lib/trials.ts`) compares a metric over the trial days with the 14 days before it, using Welch's t-test and Cohen's d. With fewer than five days on either side, the verdict is "not enough data", never a guess.

## Revisions

Like an engineering drawing, the body drawing carries a revision letter (`src/lib/revisions.ts`). A new letter is issued for each week with a body measurement: A, B, … Z, AA. Each revision records weight, waist, BMI and waist-to-height, and what changed.

## The contour drawing

The body is a stack of horizontal rings (`src/twin/model.ts`), like the contour lines on a map or the slices of a CT scan, measured in fractions of standing height. Torso, limbs and head are separate parts. Vertices in each system's region (the crown for Learning, the back of the head for Sleep, the mouth for Mood, the eyes, the left chest for Heart, the waist for Metabolism, the legs for Movement) carry that system and a weight, so its status can tint the right place. Girth follows waist-to-height ratio (measured, or estimated from BMI), so the drawing changes shape as the body does.

`src/twin/render.ts` draws it on a 2D canvas: an orthographic camera you can orbit, a small software depth buffer for hidden-line removal, and batched strokes, so about 8,000 segments draw in a few milliseconds. Systems are tinted by status, and the callout boxes are ordinary HTML laid over the canvas, so they stay readable and accessible.

## Labs

Pasted lab text is parsed on the device (`src/lib/labParse.ts`): each line is matched to a known marker by name or alias, the value and unit are read, SI units (mmol/L, nmol/L, mmol/mol) are converted to US units, and implausible values are rejected. Each marker is drawn against its guideline band (`src/lib/labs.ts`), not the lab's printed range, so the label and the drawing always agree. Reading a photo or PDF needs Claude.

## Eyes

`src/lib/eyes.ts` reads a glasses prescription: spherical equivalent (sphere + cylinder ÷ 2), the myopia and astigmatism class, and the astigmatism axis (with the rule, against the rule, oblique). The next exam is due 12 months after the last one (AOA 2023 for adults 18–64), and the prescription expiry defaults to 24 months. Any add power written in the exam notes is surfaced in the plan.

## The anatomy atlas

`src/pages/Anatomy.tsx` shows one front-view figure (`src/anatomy/Figure.tsx`) that draws eleven organ systems, and links to seven plates in `src/anatomy/plates/`. Each plate loads as its own chunk.

- **Drawn from geometry.** Shapes are computed rather than traced. `geom.ts` has Catmull-Rom smoothing, path sampling and `reach`, a ray cast to the edge of an outline. The kidney's pyramids sit at even angles inside its bean outline; the airways are a space-filling tree that splits its targets in two at every branch; the eye's muscles leave the globe at their tangent points and run toward the back of the socket.
- **One kit for every plate.** `shared.tsx` has the plate shell and sections, the numbered tags, the stepper that walks through a process (with play), the segmented switch, and the panel of your own numbers.
- **Your numbers, read when the page draws.** `personal.ts` turns the stored data into the items at the end of each plate: resting heart rate, blood pressure, sleep, study, screen time, labs and the far point of each eye. Nothing personal is written into the code; the eye plate reads the latest prescription from storage.
- **Sources.** Every figure on a plate cites an entry in `src/lib/evidence.ts`, so it also appears on the Evidence page.
- **Accessible drawings.** Each drawing is an image with a title and a description. Every tappable part is also a button in the part list beside it, so a plate works by keyboard and with a screen reader. Motion stops when the system asks for reduced motion.
- **Phones.** Tags grow by half, text inside the drawings grows, wide figures split or restack, and a switch with four or more options becomes a 2 × 2 grid.

## Moving data

`src/lib/portable.ts` handles two formats:

- **Backup file**: JSON in an envelope `{ app, v, exportedAt, data }`. Imports are validated field by field.
- **Private link**: the same data, deflate-compressed and base64url-encoded into the URL fragment (`#/import?d=z.…`). Browsers never send the fragment to a server. After import, the data is removed from the address bar and history.

## Offline

A Vite plugin writes `sw.js` at build time. It precaches the app shell, the fonts and the icons, but not the optional Claude chunk. Navigations try the network first and fall back to the cached page; assets come from the cache first. The cache name is a hash of the file list and the worker source, so every deploy replaces the old cache.

## Claude

`src/lib/ai/claude.ts` is loaded only when a Claude feature is used. It calls the Messages API from the browser with the owner's key (`dangerouslyAllowBrowser`, because there is no server to hide a key behind and the key belongs to the person using it).

- **Structured outputs**: `client.beta.messages.parse` with a Zod schema, so results arrive as typed data.
- **Refusal fallbacks**: every request sends the `server-side-fallback-2026-07-01` beta with `fallbacks: "default"`, and the code checks `stop_reason === "refusal"`.
- **Prompt safety**: report text and week data are wrapped in tags and treated as data, never as instructions.
- **Scope**: the coach is told it is not a clinician, never to diagnose or suggest medication, and to point to help if mood data suggests the person is struggling.

## Testing

`npm test` runs the unit tests: dates and statistics, scoring and the like-for-like delta, link checks, plans and adherence, experiments, revisions, private links, prescription maths, BMI and blood-pressure bands, and lab parsing and bands. All fixtures are fictional.

`npm run test:browser` runs three Playwright scripts in `tests/e2e/` against the production preview, and CI runs them on every push:

- `flow.cjs`: a new user calibrates, checks in, studies through an eye break, adds weight, blood pressure and labs, opens the atlas (where the eye plate shows the prescription entered at calibration), starts an experiment, exports a backup, and opens a device link in a fresh phone-sized browser. The clock is faked, so it runs in seconds.
- `a11y.cjs`: axe (WCAG 2.0, 2.1 and 2.2 A and AA, plus best practice) on every page, with demo data and as a new user.
- `offline.cjs`: the service worker takes control, and pages open with the network off.

Layouts were also reviewed at 360, 390 and 1280 px wide.
