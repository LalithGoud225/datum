// Runs axe (WCAG 2.0, 2.1 and 2.2 A and AA, plus best practice) on every page, with the
// demo data and as a new user. Run against the production preview (see flow.cjs).
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = (process.argv[2] || process.env.DATUM_URL || 'http://localhost:4173/').replace(/\/?$/, '/');
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const RUNS = {
  demo: [
    '/', '/log', '/focus', '/body', '/study', '/review', '/settings', '/system/eyes', '/system/heart', '/system/metabolism', '/evidence',
    '/anatomy', '/anatomy/digestion', '/anatomy/liver', '/anatomy/heart', '/anatomy/lungs', '/anatomy/kidney', '/anatomy/brain', '/anatomy/eye',
  ],
  new: ['/', '/calibrate', '/import', '/anatomy', '/anatomy/kidney', '/anatomy/brain', '/anatomy/eye'],
};

(async () => {
  const browser = await chromium.launch();
  let issues = 0;
  for (const [mode, routes] of Object.entries(RUNS)) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    if (mode === 'demo') await ctx.addInitScript(() => localStorage.setItem('datum:mode', 'demo'));
    const page = await ctx.newPage();
    for (const r of routes) {
      await page.goto(`${BASE}?now=2026-12-28#${r}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(1200);
      await page.addScriptTag({ content: AXE });
      const found = await page.evaluate(async (tags) => {
        const out = await window.axe.run(document, { runOnly: { type: 'tag', values: tags } });
        return out.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) }));
      }, TAGS);
      issues += found.length;
      console.log(`${found.length ? 'FAIL' : 'ok  '} ${mode} ${r}${found.length ? `: ${found.length} issue types` : ''}`);
      for (const v of found) console.log(`       [${v.impact}] ${v.id}: ${v.help}\n         ${v.nodes.join('\n         ')}`);
    }
    await ctx.close();
  }
  await browser.close();
  process.exit(issues ? 1 : 0);
})().catch((e) => {
  console.error('FAIL', e.message.split('\n')[0]);
  process.exit(1);
});
