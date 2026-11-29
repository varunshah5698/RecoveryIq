import { chromium } from "@playwright/test";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errs = [];
p.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
p.on("pageerror", e => errs.push(String(e)));
await p.goto("http://localhost:3000/", { waitUntil: "networkidle" });
await p.waitForTimeout(5000);
const info = await p.evaluate(() => {
  const cs = [...document.querySelectorAll("canvas[data-pixel-effect]")];
  return cs.map(c => ({ fx: c.dataset.pixelEffect, w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight }));
});
// non-blank check on the fireflies canvas
const ff = p.locator('canvas[data-pixel-effect="weather/fireflies"]').first();
let painted = null;
if (await ff.count()) {
  const shot = await ff.screenshot();
  painted = shot.length;
}
await p.screenshot({ path: "/tmp/riq-shots/PX-hero.png" });
console.log(JSON.stringify({ info, ffBytes: painted, errs: errs.slice(0,5) }, null, 2));
await b.close();
