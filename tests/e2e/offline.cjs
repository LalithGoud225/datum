// Checks the service worker: the page is controlled, the app shell is cached, and pages
// still open with the network off. Needs the production build (npm run preview).
const { chromium } = require('playwright');
const BASE = (process.argv[2] || process.env.DATUM_URL || 'http://localhost:4173/').replace(/\/?$/, '/');
const must = (cond, msg) => { if (!cond) throw new Error(msg); };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });

  await page.goto(`${BASE}?now=2026-12-28#/`, { waitUntil: 'networkidle' });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(1500); // let the precache finish
  await page.reload({ waitUntil: 'networkidle' });
  must(await page.evaluate(() => !!navigator.serviceWorker.controller), 'the service worker does not control the page');
  const cached = await page.evaluate(async () => {
    const keys = await caches.keys();
    return keys.length ? (await (await caches.open(keys[0])).keys()).length : 0;
  });
  must(cached >= 10, `only ${cached} files cached`);
  console.log(`ok   service worker controls the page, ${cached} files cached`);

  await page.getByRole('button', { name: /See a demo first/ }).click();
  await page.getByText(/Start with/).first().waitFor();
  await ctx.setOffline(true);
  await page.goto(`${BASE}?now=2026-12-28#/body`, { waitUntil: 'load' });
  await page.getByText(/Measure the/).first().waitFor({ timeout: 8000 });
  await page.goto(`${BASE}?now=2026-12-28#/study`, { waitUntil: 'load' });
  await page.getByText(/Study in/).first().waitFor({ timeout: 8000 });
  console.log('ok   Body and Study open offline');

  must(!errors.length, `console errors: ${errors.join(' | ')}`);
  console.log('ok   console clean');
  await browser.close();
})().catch((e) => {
  console.error('FAIL', e.message.split('\n')[0]);
  process.exit(1);
});
