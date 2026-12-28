// Renders the PNG icons from public/icons/icon.svg and the social preview image.
// Needs Playwright with Chromium, and for og.png a running dev server:
//   npx vite --port 5181 &   then   node scripts/make-assets.cjs http://localhost:5181/
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const svg = fs.readFileSync(path.join(root, "public/icons/icon.svg"), "utf8");
// The mark inside the icon, without its background square.
const mark = svg.replace(/<svg[^>]*>|<\/svg>/g, "").replace(/<rect width="64" height="64"[^>]*\/>/, "");

function page(size, scale) {
  // scale: share of the canvas the 64-unit artwork fills (maskable icons need a wider safe zone)
  const inner = size * scale;
  const off = (size - inner) / 2;
  return `<!doctype html><html><body style="margin:0;background:#0A1628">
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="#0A1628"/>
  <g opacity="0.22" fill="#1E9EBF">${dots(size)}</g>
  <g transform="translate(${off} ${off}) scale(${inner / 64})">${mark}</g>
</svg></body></html>`;
}

function dots(size) {
  const step = size / 16;
  let out = "";
  for (let x = step / 2; x < size; x += step) for (let y = step / 2; y < size; y += step) out += `<circle cx="${x}" cy="${y}" r="${Math.max(0.8, size / 320)}"/>`;
  return out;
}

(async () => {
  const browser = await chromium.launch();
  const icons = [
    ["icon-192.png", 192, 0.9],
    ["icon-512.png", 512, 0.9],
    ["maskable-512.png", 512, 0.62],
    ["apple-touch-icon.png", 180, 0.84],
  ];
  for (const [name, size, scale] of icons) {
    const p = await browser.newPage({ viewport: { width: size, height: size } });
    await p.setContent(page(size, scale));
    await p.screenshot({ path: path.join(root, "public/icons", name), omitBackground: false });
    await p.close();
    console.log("wrote public/icons/" + name);
  }
  const base = process.argv[2];
  if (base) {
    const p = await browser.newPage({ viewport: { width: 1600, height: 840 }, deviceScaleFactor: 0.75 });
    await p.goto(`${base}?now=2026-12-28#/`, { waitUntil: "networkidle" });
    await p.waitForTimeout(1500);
    await p.screenshot({ path: path.join(root, "public/og.png") });
    console.log("wrote public/og.png");
  }
  await browser.close();
})();
