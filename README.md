<p align="center"><img src="public/icons/icon.svg" width="72" height="72" alt=""></p>

<h1 align="center">Datum</h1>

<p align="center"><b>The living blueprint of your body and mind.</b><br>
Seven systems, each in or out of tolerance, and the one thing to work on this week.<br>
Your data never leaves your device.</p>

<p align="center"><a href="https://lalithgoud225.github.io/datum/">Open Datum</a> · <a href="docs/EVIDENCE.md">Evidence</a> · <a href="docs/ARCHITECTURE.md">How it works</a> · <a href="docs/LAUNCH.md">Launch notes</a></p>

![Datum's Today view: a contour drawing of the body with seven labelled systems and this week's lever, sleep.](docs/img/today.png)

## What it is

Most trackers give you forty charts and leave you to work out what matters. Datum works like an engineer reading a drawing:

- **One drawing of you.** Your body is drawn as contour lines, the way a part is drawn on a blueprint. Seven systems (Learning, Mood, Sleep, Eyes, Heart, Metabolism, Movement) are called out in boxes like the balloons on a drawing.
- **Tolerances, not vibes.** Every system is scored 0–100 against published guidelines: 7 hours of sleep, 150 active minutes a week, blood pressure bands, lab ranges, eye-exam intervals. A system is *in tolerance*, *drifting* or *out of tolerance*, always shown with a glyph and a word, never colour alone.
- **Fix the cause, not the symptom.** A connection drawing shows how the systems feed each other, using links from research (sleep → mood, movement → sleep, stress → learning…). A link is drawn dashed until your own logs show the same pattern. Then it turns solid.
- **One lever a week.** The weekly plan starts where one change helps the most systems at once, weighted by how far each system is out of tolerance and by the goals you chose.
- **Experiments, not guesses.** Run a 14-day trial ("no screens after 23:00") and Datum compares it with the two weeks before, with a proper test, and tells you if it worked or if there isn't enough data yet.
- **Study and body together.** A study timer prompts a 20-second eye break every 20 minutes and logs your minutes. Your glasses prescription, labs, weight and blood pressure live beside your sleep and mood, because they are one system.
- **An anatomy atlas.** Eleven organ systems on one textbook-style figure, and seven plates that go deeper: a meal from mouth to colon, the liver's segments and lobules, the heart's chambers and valves, breathing and gas exchange, the nephron, the brain and its neurons, and how the eye focuses. Each plate ends with your own numbers, such as how far each eye sees sharply without glasses.
- **Revisions.** Like a drawing, you get a new revision letter every week you measure your body, so you can see how the drawing has changed since Rev A.

![The connection drawing: sleep is this week's lever, with dashed and solid links to mood, learning and metabolism.](docs/img/connect.png)

| Study | Eyes | Labs |
|---|---|---|
| ![Study timer with 25, 45, 50 and 90 minute blocks](docs/img/study.png) | ![Glasses prescription with axis dials and next-exam date](docs/img/eyes.png) | ![Eleven lab markers drawn against their guideline bands](docs/img/labs.png) |

![Datum on a phone: the drawing, the morning check-in and the study timer.](docs/img/phone.png)

## The anatomy atlas

![The atlas: a front-view figure with eighteen numbered organs, from the brain to the bladder, beside the list of parts on the sheet.](docs/img/atlas.png)

Pick a system to see it on its own, tap any part to read what it does, and step through a process or press play. Every drawing is original, hand-built SVG, and every number on a plate links to its source on the [Evidence](docs/EVIDENCE.md) page.

| Digestion | The liver | The heart | The lungs |
|---|---|---|---|
| ![A meal's route drawn in amber from the mouth through the stomach to the coiled small intestine.](docs/img/plate-digestion.png) | ![The liver's eight segments, numbered I to VIII, with the vena cava behind.](docs/img/plate-liver.png) | ![A section through the heart: blood low in oxygen in blue on the right side, rich in oxygen in amber on the left.](docs/img/plate-heart.png) | ![The lungs' lobes and branching airways above the domed diaphragm.](docs/img/plate-lungs.png) |
| **The kidneys** | **The brain** | **Neurons** | **The eye** |
| ![A kidney cut open: cortex, pyramids, calyces and pelvis draining into the ureter, with its artery and vein.](docs/img/plate-kidney.png) | ![The left side of the brain: four lobes, the motor and sensory strips, the cerebellum and the brainstem.](docs/img/plate-brain.png) | ![A neuron: dendrites, cell body, an axon wrapped in myelin, and synapses at its end.](docs/img/plate-neuron.png) | ![An eye cut across from above, with light passing the cornea and lens to focus on the fovea.](docs/img/plate-eye.png) |

*Screenshots use the built-in demo data, not a real person.*

## Private by design

- **No server, no account, no analytics.** Datum is a static web app. Your data is stored in your browser's IndexedDB and nowhere else.
- **Works offline** once loaded, and installs to your home screen as an app.
- **Move it yourself.** Export a backup file, or make a private link to open your data on another device. The data rides in the part of the URL after `#`, which browsers never send to any server. Treat that link like a password.
- **Optional Claude features use your own key.** If you add an Anthropic API key in Settings, requests go straight from your browser to the Anthropic API. The key is kept on this device and never included in backups.

Datum is a self-tracking and wellness tool. It is not a medical device and does not diagnose anything. Values it flags for a clinician are flagged so you can talk to one.

## Optional: Claude

Two features use Claude when you add a key in **Settings → Claude**:

| Feature | What it does | Settings |
|---|---|---|
| **Read a lab report** | Reads a photo, PDF or pasted text of a lab report and fills in the results for you to check before saving. Only printed values are transcribed; units are converted on your device. | Structured output, effort `low` |
| **Weekly coach** | Writes a short review of your week: what worked, two or three small actions, one question. It never diagnoses or suggests medication. | Structured output, effort `medium` |

Both use `claude-opus-5-5` by default (Claude Sonnet 5.5 is the alternative in Settings) and opt into **server-side refusal fallbacks** (`fallbacks: "default"`), so a request a safety classifier declines is retried on a suitable model instead of failing. Pasted lab text is read on the device without Claude; Claude is needed only for photos and PDFs.

## Run it

You need Node.js 22.12 or newer (or 20.19+).

```bash
npm ci
```

```bash
npm run dev
```

Then open the URL it prints. Press **See a demo first** on the welcome screen to explore with demo data.

| Command | What it does |
|---|---|
| `npm run dev` | Development server with hot reload |
| `npm test` | Unit tests: scoring, links, plans, experiments, eyes, body, labs, private links |
| `npm run typecheck` | TypeScript check |
| `npm run build` | Production build into `dist/`, with an offline service worker |
| `npm run preview` | Serve the production build on port 4173 |
| `npm run test:browser` | With the preview running: the end-to-end walk, axe on every page, and the offline check |
| `npm run assets` | Regenerate the app icons from `public/icons/icon.svg` |
| `npm run deploy:pages` | Build and publish `dist/` to the `gh-pages` branch |

Add `?now=2026-12-28` to the URL to pin today's date while testing. The browser checks use Playwright; run `npx playwright install chromium` once before the first run.

### Deploy to GitHub Pages

The **CI** workflow runs the unit tests, the build and the browser checks on every push, and publishes each passing build of `main` to the `gh-pages` branch. To serve it, open the repository's **Settings → Pages** and choose **Deploy from a branch**, branch `gh-pages`, folder `/ (root)`. GitHub Pages needs a public repository on the free plan.

The site URL used in social previews comes from the `DATUM_SITE_URL` environment variable, or else from `homepage` in `package.json`.

## Keyboard

| Key | Goes to |
|---|---|
| `t` or `h` | Today |
| `l` | Log |
| `f` | Focus |
| `b` | Body |
| `a` | Anatomy |
| `s` | Study |
| `r` | Review |
| `,` | Settings |
| `?` | All shortcuts |

## Built with

React 19, TypeScript and Vite. No UI library and no chart library: the contour drawing, connection drawing, anatomy plates and charts are hand-built SVG and Canvas. Type is Manrope and JetBrains Mono. Every page is checked with axe against WCAG 2.2 AA and works at 360 px wide.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how scoring, links, plans and the drawing work, and [docs/EVIDENCE.md](docs/EVIDENCE.md) for every source behind a number.

## License

No license has been chosen yet, so all rights are reserved by the repository owner. See [docs/LAUNCH.md](docs/LAUNCH.md) before publishing or accepting contributions.
