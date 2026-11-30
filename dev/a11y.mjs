/* Runs axe-core (WCAG 2.1 A and AA rules) over the main screens on the demo data, light and dark.
   axe-core isn't a dependency of this repo, so install it for the run:
     npm install --no-save axe-core && node dev/a11y.mjs */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { serve } from "./serve.mjs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const axe = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const server = await serve("web", 4184);
const b = await chromium.launch({ executablePath: "/usr/bin/chromium", args: ["--no-sandbox"] });
const ROUTES = ["#/", "#/p/Mum", "#/p/Chioma/surprises", "#/p/Chioma/ideas", "#/p/Chioma/history", "#/p/Emeka", "#/item/d7", "#/item/d4", "#/item/d22", "#/add?for=Mum", "#/money", "#/money/rules", "#/money/rules/edit", "#/money/activity", "#/you", "#/you/connect", "#/profile/Chioma", "#/profile/Emeka/edit", "#/search", "#/feedback", "#/questions", "#/questions/ask", "#/profile/Emeka"];
const seen = new Map();
for (const scheme of ["light", "dark"]) {
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: scheme, reducedMotion: "reduce" })).newPage();
  await p.clock.install({ time: new Date("2026-11-29T10:00:00") });
  await p.goto("http://localhost:4184/?demo"); await p.waitForSelector(".bar"); await p.waitForTimeout(600); await p.addScriptTag({ content: axe });
  const run = async where => { const r = await p.evaluate(() => window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] })); for (const v of r.violations) for (const n of v.nodes) { const k = v.id + " | " + n.target.join(" ").replace(/\[href="[^"]*"\]/g, "").slice(0, 70); if (!seen.has(k)) seen.set(k, { where: scheme + " " + where, help: v.help, why: (n.any[0] || n.all[0] || n.none[0] || {}).message || "", count: 0 }); seen.get(k).count++; } };
  for (const h of ROUTES) { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(400); await run(h); }
  await p.evaluate(() => { location.hash = "#/questions"; }); await p.waitForTimeout(400); await p.click(".qopt"); await p.waitForTimeout(300); await p.click("#qw-lot"); await p.waitForTimeout(300); await run("question answered");
  await p.evaluate(() => { location.hash = "#/questions/mine"; }); await p.waitForTimeout(400); await run("#/questions/mine");
  await p.evaluate(() => { location.hash = "#/item/d10"; }); await p.waitForTimeout(400); await p.click('[data-act="bought"]'); await p.waitForTimeout(300); await run("bought sheet");
  await p.keyboard.press("Escape"); await p.waitForTimeout(300); await p.evaluate(() => { location.hash = "#/p/Dad"; }); await p.waitForTimeout(400); await p.click('[data-act="switch"]'); await p.waitForTimeout(300); await run("switch sheet");
}
await b.close(); server.close();
console.log(seen.size + " distinct findings"); if (seen.size) process.exitCode = 1;
for (const [k, v] of seen) console.log(`- ${k}\n    ${v.help} (${v.where}, seen ${v.count}x)\n    ${v.why.slice(0, 150)}`);
