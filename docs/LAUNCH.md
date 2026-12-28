# Launch notes

A checklist for taking Datum from a personal tool to something other people use. This is not legal advice; for anything marked ⚖, ask a lawyer in the country you launch in.

## 1. Before anyone else sees it

- [ ] **Serve it.** Settings → Pages → Deploy from a branch → `gh-pages`, `/ (root)`. On GitHub's free plan Pages needs a public repository. To keep the code private, publish `dist/` to a separate public repository instead.
- [ ] **Try it on real phones**: Safari on iPhone and Chrome on Android. Add it to the home screen, use it offline, run a study block with the screen locked.
- [ ] **Check the social preview** by pasting the site link into a chat app. The image is `public/og.png`, made by `npm run assets`.

## 2. Name ⚖

"Datum" is a common engineering word, so other products use it. Before spending on a brand:

- [ ] Search the trademark registers where you will launch (USPTO, EUIPO, WIPO Global Brand Database) in classes 9 (software), 42 (software services) and 44 (health services).
- [ ] Search the App Store and Google Play.
- [ ] Check the domains and social handles you want.

If the name is crowded, keep the drawing language and change the word: the product is the blueprint, not the name.

## 3. License ⚖

There is no license file, so all rights are reserved. Choose before accepting contributions or letting others build on it:

| If you want | Consider |
|---|---|
| Anyone can use and build on it, including commercially | MIT or Apache-2.0 |
| Improvements to hosted copies must be shared back | AGPL-3.0 |
| To sell it, or keep control | Keep it closed, or a source-available license |

## 4. Health rules ⚖

Datum is built as a **general wellness** product: it encourages healthy habits and tracks self-reported data against published guidelines. It does not diagnose, treat or claim to prevent disease. Keep it that way in the app and in marketing:

- [ ] Keep claims to habits and awareness ("see how your sleep feeds your mood"), never disease ("detects hypertension", "treats myopia"). In the US, see the FDA's guidance [General Wellness: Policy for Low Risk Devices](https://www.fda.gov/regulatory-information/search-fda-guidance-documents/general-wellness-policy-low-risk-devices), reissued in January 2026.
- [ ] Keep the clinician flags as they are: they suggest talking to a professional; they never interpret.
- [ ] Keep the crisis line in the coach. Localize it for each country you launch in.

## 5. Privacy ⚖

Today Datum collects nothing: no server, no account, no analytics, no cookies. That is its strongest feature and the simplest legal position. It changes the moment data leaves the device:

- [ ] **Sync, accounts or analytics** would make you the holder of health data. In the US that brings in the FTC [Health Breach Notification Rule](https://www.ftc.gov/business-guidance/resources/health-breach-notification-rule), which covers health apps, and state laws such as Washington's My Health My Data Act. In the EU and UK, health data is special-category data under GDPR.
- [ ] If you add sync, make it end-to-end encrypted so you never hold readable data.
- [ ] Write a one-page privacy policy anyway, saying exactly the above. People will ask.

## 6. Claude features

Each person brings their own Anthropic API key, so the costs and the account terms are theirs.

- [ ] To offer Claude features without a key, you need a small backend to hold your key, with rate limits and per-user quotas, and your own terms. Read Anthropic's [Usage Policy](https://www.anthropic.com/legal/aup) first, including its requirements for consumer-facing health uses.
- [ ] Keep the refusal fallbacks on (`fallbacks: "default"`) so a declined request is retried instead of failing.

## 7. Positioning

**One line:** Datum draws your body and mind as one engineering drawing and tells you the one thing to work on this week.

**Who it's for first:** students and knowledge workers who study, sit at screens and want to look after body and mind together.

**What makes it different:**

1. One drawing instead of forty charts.
2. It finds the cause (sleep feeding mood) instead of nagging about the symptom.
3. It proves links in your own data before claiming them.
4. It never sees your data.

## 8. What to build next

- Import from Apple Health and Android Health Connect exports (steps, sleep, heart rate) so logging takes seconds.
- End-to-end-encrypted sync between devices.
- Reminders for the morning check-in and eye breaks, where the platform allows them without a server.
- More languages, with localized guideline bands where they differ (BMI cut-offs, lab units).
- A printable A3 "drawing sheet" of the week, for the fridge or a clinician visit.
