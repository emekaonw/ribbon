/* Screenshots of the current app on the demo data. Usage: node dev/shots.mjs [outdir=docs/redesign/after] [--dark]
   Also fails loudly if any page logs an error, so it doubles as a smoke test. */
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { serve } from "./serve.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");

const args = process.argv.slice(2), dark = args.includes("--dark");
const OUT = args.find(a => !a.startsWith("--")) || "docs/redesign/after", PORT = 4175;
mkdirSync(OUT, { recursive: true });
const server = await serve("web", PORT);
const browser = await chromium.launch({ executablePath: "/usr/bin/chromium", args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: dark ? "dark" : "light", reducedMotion: "reduce" });
const page = await ctx.newPage();
const errors = [];
page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
page.on("pageerror", e => errors.push(String(e)));
await page.clock.install({ time: new Date("2026-11-29T10:00:00") });

const base = `http://localhost:${PORT}/`;
const open = async (query = "?demo", hash = "") => { await page.goto("about:blank"); await page.goto(base + query + hash); await page.waitForSelector("#view > *"); await page.waitForTimeout(700); };
const nav = async hash => { await page.evaluate(h => { location.hash = h; }, hash); await page.waitForTimeout(450); };
/* full: grow the window to the page's height first, so fixed bars sit at the bottom instead of mid-page. */
const shot = async (name, full = false) => {
  await page.waitForTimeout(250);
  if (full) { const h = await page.evaluate(() => document.documentElement.scrollHeight); await page.setViewportSize({ width: 390, height: Math.max(844, h) }); await page.waitForTimeout(150); }
  await page.screenshot({ path: `${OUT}/${name}.png` });
  if (full) await page.setViewportSize({ width: 390, height: 844 });
  console.log("  " + name);
};
const tap = sel => page.locator(sel).first().click();

await open(); await shot("01-home-who-are-you-shopping-for", true);
await nav("#/p/Mum"); await shot("02-list-mum", true);
await nav("#/p/Chioma"); await shot("03-list-chioma-wish-list", true);
await tap('[data-act="switch"]'); await shot("04-switch-person");
await page.keyboard.press("Escape"); await page.waitForTimeout(300);
await nav("#/p/Chioma/surprises"); await shot("05-list-chioma-surprises", true);
await tap(".gift"); await page.waitForTimeout(450); await shot("06-gift-view", true);
await tap('a[href$="/edit"]'); await page.waitForTimeout(450); await shot("07-gift-edit", true);
await nav("#/item/d7"); await shot("08-gift-with-chat-and-votes", true);
await nav("#/item/d4"); await shot("09-gift-bought", true);
await nav("#/p/Chioma/ideas"); await page.fill("#ai-hint", "for the new flat, under £60"); await tap("#aiForm button"); await page.waitForTimeout(1400); await shot("10-ideas-from-claude", true);
await nav("#/p/Chioma/history"); await shot("11-history", true);
await nav("#/p/Emeka"); await shot("12-your-wish-list", true);
await nav("#/add?for=Emeka"); await shot("13-add-an-idea", true);
await nav("#/money"); await shot("14-money", true);
await nav("#/money/rules"); await shot("15-budgets-and-splits", true);
await nav("#/money/rules/edit"); await shot("16-suggest-a-change", true);
await nav("#/money/activity"); await shot("17-activity", true);
await nav("#/you"); await shot("18-you", true);
await nav("#/you/connect"); await shot("19-connect-claude-and-chrome", true);
await nav("#/profile/Chioma"); await shot("20-gift-profile", true);
await nav("#/search"); await page.fill("#srch", "lamp"); await shot("21-search");
await nav("#/item/d10"); await tap('[data-act="bought"]'); await page.waitForTimeout(350); await shot("22-mark-as-bought-sheet");
/* Quick questions come after everything else on the sample data, since answering changes the profile and home pages. */
await page.keyboard.press("Escape"); await page.waitForTimeout(300);
await nav("#/"); await tap(".qopt"); await page.waitForTimeout(300); await tap("#qw-lot"); await page.waitForTimeout(300); await page.locator(".qhome").scrollIntoViewIfNeeded(); await shot("26-question-answered-on-home");
await nav("#/questions"); await shot("27-questions");
await nav("#/questions/mine"); await shot("28-your-answers", true);
await nav("#/questions/ask"); await tap('[data-act="askkind"][data-k="own"]'); await shot("29-ask-a-question");
await open("?demo&proposal", "#/money/rules"); await shot("23-proposal-waiting", true);
await open("?demo&tour"); await page.waitForTimeout(600); await shot("24-intro");
await open("?demo&signedout"); await shot("25-sign-in");
/* Two days after Christmas: a present waiting to be revealed, then what the person it's for sees. */
await page.clock.setSystemTime(new Date("2026-12-27T10:00:00"));
await open("?demo=Chioma", "#/item/d25"); await shot("30-reveal-a-present", true);
await nav("#/p/Emeka"); await shot("33-bought-not-given-yet");
await tap('.waiting [data-act="given"]'); await page.waitForTimeout(350); await shot("34-confirm-the-reveal");
await open("?demo"); await page.evaluate(() => window.RB.db.doc("items/d25").update({ given: true, givenAt: new Date().toISOString(), givenBy: "Chioma" })); await page.waitForTimeout(400);
await page.locator(".tasks").scrollIntoViewIfNeeded(); await shot("31-congratulations-on-your-present");
await tap('.task a[href="#/item/d25"]'); await page.waitForTimeout(450); await shot("32-a-present-you-received", true);


await browser.close(); server.close();
if (errors.length) { console.error("\nPage errors:\n" + [...new Set(errors)].join("\n")); process.exit(1); }
console.log("Saved to " + OUT + ", no page errors");
