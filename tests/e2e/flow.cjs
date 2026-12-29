// End-to-end walk through Datum with fictional data: first run, a week of use, backup,
// device link and shortcuts. Run against the production preview:
//   npm run build && npm run preview      (in one terminal)
//   npm run test:e2e                      (in another)
// Pass another base URL as the first argument or in DATUM_URL.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const BASE = (process.argv[2] || process.env.DATUM_URL || 'http://localhost:4173/').replace(/\/?$/, '/');
const OUT = path.join(__dirname, '..', '..', 'test-results');
const results = [];
let failed = 0;
let page;

async function step(name, fn) {
  try {
    await fn();
    results.push(`ok   ${name}`);
    console.log(`ok   ${name}`);
  } catch (e) {
    failed++;
    fs.mkdirSync(OUT, { recursive: true });
    await page.screenshot({ path: path.join(OUT, `e2e-fail-${name.replace(/[^a-z0-9]+/gi, '_')}.png`) }).catch(() => {});
    results.push(`FAIL ${name}: ${String(e.message).split('\n')[0].slice(0, 300)}`);
    console.log(results[results.length - 1]);
  }
}
const must = (cond, msg) => { if (!cond) throw new Error(msg); };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  ctx.setDefaultTimeout(8000);
  page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text().slice(0, 200)}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('dialog', (d) => d.accept());
  await page.clock.install({ time: new Date('2026-12-28T09:30:00') });
  await page.goto(BASE + '#/');

  await step('welcome renders', async () => {
    await page.getByRole('heading', { level: 1 }).waitFor();
    must((await page.getByRole('heading', { level: 1 }).textContent()).includes('blueprint'), 'no hero');
  });

  await step('calibrate: body', async () => {
    await page.getByRole('link', { name: /Calibrate my drawing/ }).first().click();
    await page.getByRole('textbox', { name: /^Height/ }).fill('170');
    await page.getByRole('textbox', { name: /^Weight today/ }).fill('75');
    await page.getByRole('textbox', { name: /^Waist/ }).fill('84');
    await page.getByRole('button', { name: /^Next/ }).click();
  });

  await step('calibrate: eyes', async () => {
    await page.getByRole('button', { name: /I wear glasses or contacts/ }).click();
    await page.getByLabel('Exam date').fill('2026-03-02');
    await page.getByRole('textbox', { name: 'Right eye sphere' }).fill('-1.25');
    await page.getByRole('textbox', { name: 'Right eye cylinder' }).fill('-0.5');
    await page.getByRole('textbox', { name: 'Right eye axis' }).fill('90');
    await page.getByRole('textbox', { name: 'Left eye sphere' }).fill('-1');
    await page.getByRole('checkbox', { name: /driving licence/ }).check();
    must(await page.getByLabel('Expiry date').inputValue() === '2028-03-02', 'expiry not defaulted to +24 months');
    await page.getByRole('button', { name: /^Next/ }).click();
  });

  await step('calibrate: goals + targets', async () => {
    const goals = page.locator('.goal');
    await goals.nth(0).click();
    await goals.nth(3).click();
    await page.getByRole('button', { name: /^Next/ }).click();
    await page.getByRole('button', { name: /Issue Rev A/ }).click();
    await page.waitForFunction(() => location.hash === '#/' || location.hash === '');
    await page.getByText(/Rev A/).first().waitFor();
  });

  await step('today shows plan and diagram', async () => {
    await page.getByText(/This week/).first().waitFor();
    must(await page.locator('.dbox').count() === 7, 'diagram boxes != 7');
    must(await page.locator('.home-steps li').count() >= 1, 'no plan steps');
  });

  await step('check-in', async () => {
    await page.goto(BASE + '#/log');
    await page.getByLabel('Went to bed').fill('23:15');
    await page.getByLabel('Woke up').fill('06:45');
    await page.getByRole('group', { name: 'How rested?' }).getByRole('button', { name: /^4 of 5/ }).click();
    await page.getByRole('group', { name: 'Mood' }).getByRole('button', { name: /^4 of 5/ }).click();
    await page.getByRole('group', { name: 'Stress' }).getByRole('button', { name: /^2 of 5/ }).click();
    await page.getByRole('textbox', { name: /^Steps/ }).fill('9200');
    await page.getByRole('textbox', { name: /^Active minutes/ }).fill('40');
    await page.getByRole('checkbox', { name: 'Strength training' }).check();
    await page.getByRole('button', { name: /Finish check-in/ }).click();
    await page.waitForFunction(() => location.hash === '#/');
  });

  await step('study timer with eye break', async () => {
    await page.goto(BASE + '#/study');
    await page.getByRole('textbox', { name: /What are you studying/ }).fill('Calculus');
    await page.getByRole('button', { name: /Start 25 minutes/ }).click();
    await page.clock.runFor(20 * 60 * 1000 + 500);
    await page.locator('.break-prompt').waitFor({ timeout: 4000 });
    await page.clock.runFor(21 * 1000);
    await page.locator('.break-prompt').waitFor({ state: 'detached', timeout: 4000 });
    await page.clock.runFor(5 * 60 * 1000);
    await page.getByRole('button', { name: /Save the session/ }).waitFor({ timeout: 4000 });
    await page.getByRole('group', { name: /focus/i }).getByRole('button', { name: /^4 of 5/ }).click();
    await page.getByRole('button', { name: /Save the session/ }).click();
    await page.getByRole('cell', { name: 'Calculus' }).first().waitFor();
  });

  await step('body: weight + blood pressure', async () => {
    await page.goto(BASE + '#/body');
    await page.getByRole('textbox', { name: /^Weight/ }).first().fill('74.6');
    await page.getByRole('button', { name: /Add weight/ }).click();
    await page.getByRole('button', { name: 'Blood pressure' }).click();
    await page.getByRole('textbox', { name: /^Systolic/ }).fill('118');
    await page.getByRole('textbox', { name: /^Diastolic/ }).fill('76');
    await page.getByRole('button', { name: /Add blood pressure/ }).click();
    await page.getByText('118/76').first().waitFor();
  });

  await step('body: paste labs', async () => {
    await page.getByRole('textbox', { name: /Text of the report/ }).fill('LDL Cholesterol   128   mg/dL   0 - 99\nHemoglobin A1c   5.4   %   4.8 - 5.6\nGlucose, fasting   5.1   mmol/L   3.9-5.5');
    await page.getByRole('button', { name: /Read the results/ }).click();
    await page.getByRole('button', { name: /Save 3 results/ }).click();
    await page.getByRole('cell', { name: 'LDL cholesterol' }).first().waitFor();
    const glucose = await page.locator('tr', { hasText: 'Fasting glucose' }).first().textContent();
    must(/9[12] mg\/dL/.test(glucose), `glucose not converted: ${glucose}`);
  });

  await step('system page and evidence', async () => {
    await page.goto(BASE + '#/system/eyes');
    await page.getByText(/Exam 2 Mar 2026/).first().waitFor();
    await page.goto(BASE + '#/evidence');
    await page.locator('.ev-table').first().waitFor();
    must(await page.locator('.ev-table tbody tr').count() >= 25, 'too few sources');
  });

  await step('anatomy atlas: plates read your own data', async () => {
    await page.goto(BASE + '#/anatomy');
    await page.getByRole('heading', { level: 1 }).waitFor();
    await page.goto(BASE + '#/anatomy/eye');
    await page.getByText(/Your prescription, tested 2 Mar 2026/).waitFor();
    must((await page.locator('.ey-rx-nums').first().textContent()).includes('−1.25'), 'right sphere not read from the prescription');
    await page.getByRole('button', { name: /Optic disc/ }).click();
    await page.getByRole('heading', { name: 'Optic disc' }).waitFor();
    await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Short sight' }).click();
    await page.getByRole('heading', { name: /Short sight \(myopia\)/ }).waitFor();
    await page.goto(BASE + '#/anatomy/brain');
    await page.getByRole('group', { name: 'Show' }).first().getByRole('button', { name: 'Inside' }).click();
    await page.getByRole('button', { name: /Thalamus/ }).first().click();
    await page.getByRole('heading', { name: 'Thalamus' }).waitFor();
    await page.getByRole('button', { name: /Myelin/ }).first().click();
    await page.getByText(/Stop 04 of 05/i).waitFor();
    await page.goto(BASE + '#/system/metabolism');
    await page.getByRole('link', { name: 'The liver', exact: true }).click();
    await page.waitForFunction(() => location.hash === '#/anatomy/liver');
  });

  await step('focus: start an experiment', async () => {
    await page.goto(BASE + '#/focus');
    await page.getByRole('button', { name: /Phone out of the bedroom/i }).click();
    await page.getByRole('button', { name: /^Start the experiment/ }).click();
    await page.getByText(/Day 1 of 14/).first().waitFor();
  });

  await step('review renders', async () => {
    await page.goto(BASE + '#/review');
    await page.getByRole('heading', { level: 1 }).waitFor();
  });

  let backup;
  await step('export backup', async () => {
    await page.goto(BASE + '#/settings');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Export everything/ }).click()]);
    const p = await dl.path();
    backup = JSON.parse(fs.readFileSync(p, 'utf8'));
    must(backup.app === 'datum' && backup.v === 1, 'envelope');
    backup = backup.data;
    must(dl.suggestedFilename() === 'datum-backup-2026-12-28.json', 'filename ' + dl.suggestedFilename());
    must(!JSON.stringify(backup).includes('sk-ant'), 'key in backup');
    must(backup.measures.length >= 4 && backup.labs.length === 3 && backup.sessions.length === 1, 'backup content');
  });

  let link;
  await step('device link import in a fresh browser', async () => {
    await page.getByRole('button', { name: /Make a device link/ }).click();
    link = await page.getByRole('textbox', { name: 'Device link' }).inputValue();
    must(link.includes('#/import?d=z.'), 'link format ' + link.slice(0, 80));
    const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p2 = await ctx2.newPage();
    p2.on('pageerror', (e) => errors.push(`pageerror(2): ${e.message}`));
    await p2.clock.install({ time: new Date('2026-12-28T10:00:00') });
    await p2.goto(link);
    await p2.getByRole('button', { name: /Add to this browser/ }).click();
    await p2.waitForFunction(() => location.hash === '#/');
    must(!(await p2.evaluate(() => location.href)).includes('d=z.'), 'data left in url');
    await p2.getByText(/Rev A/).first().waitFor();
    await ctx2.close();
  });

  await step('shortcuts dialog', async () => {
    await page.goto(BASE + '#/');
    await page.locator('body').press('?');
    await page.getByRole('dialog').waitFor();
    await page.keyboard.press('Escape');
    await page.keyboard.press('l');
    await page.waitForFunction(() => location.hash === '#/log');
  });

  await step('persists after reload', async () => {
    await page.goto(BASE + '#/body');
    await page.reload();
    await page.getByText('118/76').first().waitFor();
  });

  console.log(errors.length ? `console:\n  ${errors.join('\n  ')}` : 'console: clean');
  console.log(`\n${results.length - failed} of ${results.length} steps passed.`);
  await browser.close();
  process.exit(failed || errors.some((e) => e.startsWith('pageerror')) ? 1 : 0);
})();
