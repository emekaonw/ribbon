/* Captures the app as it was before the redesign (git tag `before-redesign`), running on the demo data.
   Usage: node dev/shots-before.mjs   → docs/redesign/before/*.png */
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { serve } from "./serve.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");

const TAG = "before-redesign", OUT = "docs/redesign/before", PORT = 4174;
const dir = mkdtempSync(join(tmpdir(), "ribbon-before-"));
const show = f => execFileSync("git", ["show", `${TAG}:${f}`], { maxBuffer: 1 << 26 });
writeFileSync(join(dir, "index.html"), show("index.html"));
mkdirSync(join(dir, "icons"));
for (const f of ["icon-192.png", "icon-512.png", "apple-touch-icon.png"]) writeFileSync(join(dir, "icons", f), show(f));
cpSync("web/demo.js", join(dir, "ribbon-firebase.js"));   /* the old app loads this name; give it the demo data */
cpSync("web/demo", join(dir, "demo"), { recursive: true });
mkdirSync(OUT, { recursive: true });

const server = await serve(dir, PORT);
const browser = await chromium.launch({ executablePath: "/usr/bin/chromium", args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
await page.clock.install({ time: new Date("2026-11-29T10:00:00") });
const open = async (query = "?demo") => { await page.goto(`http://localhost:${PORT}/${query}`); await page.waitForTimeout(900); };
/* full: grow the window to the page's height first, so fixed bars sit at the bottom instead of mid-page. */
const shot = async (name, full = true) => {
  await page.waitForTimeout(350);
  if (full) { const h = await page.evaluate(() => document.documentElement.scrollHeight); await page.setViewportSize({ width: 390, height: Math.max(844, h) }); await page.waitForTimeout(150); }
  await page.screenshot({ path: `${OUT}/${name}.png` });
  if (full) await page.setViewportSize({ width: 390, height: 844 });
  console.log("  " + name);
};
const tap = sel => page.locator(sel).first().click();

await open();
await shot("01-lists-mum");
await tap('.rec[data-r="Chioma"]'); await shot("02-lists-chioma-wish-list");
await tap('[data-act="side"][data-s="wraps"]'); await shot("03-lists-chioma-under-wraps");
await tap('.item'); await shot("04-item-opens-as-edit-form", false);
await page.keyboard.press("Escape");
await tap('[data-act="filter"][data-f="foryou"]'); await tap('[data-act="aiideas"]'); await page.waitForTimeout(1300); await shot("05-ai-ideas");
await tap('[data-act="filter"][data-f="history"]'); await shot("06-history");
await tap('.rec[data-r="Emeka"]'); await shot("07-own-wish-list");
await tap("#fab"); await shot("08-add-idea-sheet", false);
await page.keyboard.press("Escape");
await tap('nav.tabs [data-view="money"]'); await shot("09-money");
await tap('nav.tabs [data-view="settings"]'); await shot("10-budgets-and-splits");
await tap('[data-act="propose"]'); await shot("11-suggest-a-change-sheet", false);
await page.keyboard.press("Escape");
await tap("#meBtn"); await shot("12-account-sheet", false);
await open("?demo&signedout"); await shot("13-sign-in");

await browser.close(); server.close();
console.log("Saved to " + OUT);
