// Capture demo screenshots into /tmp/riq-shots for review.
// Requires the dev server on :3000 and @playwright/test installed.
import { chromium } from "@playwright/test";

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
const page = await context.newPage();

await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
await page.screenshot({ path: "/tmp/riq-shots/01-landing.png", fullPage: false });
await page.evaluate(() => window.scrollTo(0, window.innerHeight * 2.2));
await page.waitForTimeout(1800);
await page.screenshot({ path: "/tmp/riq-shots/02-universe.png" });

await page.goto("http://localhost:3000/login", { waitUntil: "networkidle" });
await page.screenshot({ path: "/tmp/riq-shots/03-login.png" });
await page.locator("#email").fill("executive@recoveriq.demo");
await page.locator("#password").fill("Demo@1234");
await page.getByRole("button", { name: /^Sign in$/ }).click();
await page.waitForURL("**/dashboard");
await page.waitForTimeout(1200);
await page.screenshot({ path: "/tmp/riq-shots/04-dashboard.png", fullPage: false });

for (const [name, path] of [["05-portfolio", "/portfolio"], ["06-risk", "/risk"], ["07-field", "/field"], ["08-digital", "/digital"], ["09-payments", "/payments"], ["10-sentiment", "/sentiment"], ["11-compliance", "/compliance"]]) {
  await page.goto(`http://localhost:3000${path}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `/tmp/riq-shots/${name}.png`, fullPage: false });
}

await page.goto("http://localhost:3000/portfolio", { waitUntil: "networkidle" });
await page.waitForTimeout(800);
const first = page.locator('a[href^="/portfolio/"]').first();
await first.click();
await page.waitForURL(/\/portfolio\/[a-z0-9]+/);
await page.waitForTimeout(900);
await page.screenshot({ path: "/tmp/riq-shots/12-case.png", fullPage: false });

const agentContext = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
const agent = await agentContext.newPage();
await agent.goto("http://localhost:3000/login", { waitUntil: "networkidle" });
await agent.locator("#email").fill("agent@recoveriq.demo");
await agent.locator("#password").fill("Demo@1234");
await agent.getByRole("button", { name: /^Sign in$/ }).click();
await agent.waitForURL("**/agent");
await agent.waitForTimeout(900);
await agent.screenshot({ path: "/tmp/riq-shots/13-agent-mobile.png" });

const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } });
const m = await mobile.newPage();
await m.goto("http://localhost:3000/", { waitUntil: "networkidle" });
await m.screenshot({ path: "/tmp/riq-shots/14-landing-mobile.png" });

await browser.close();
console.log("done");
