/* Counts what a person is asked to take in on first load, before and after the redesign: visible controls and words in the
   first screenful (390 x 844), on the same demo data. Usage: node dev/density.mjs */
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os"; import { join } from "node:path";
import { createRequire } from "node:module";
import { serve } from "./serve.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const dir = mkdtempSync(join(tmpdir(), "rb-")); const show = f => execFileSync("git", ["show", `before-redesign:${f}`], { maxBuffer: 1 << 26 });
writeFileSync(join(dir, "index.html"), show("index.html")); mkdirSync(join(dir, "icons")); cpSync("web/demo.js", join(dir, "ribbon-firebase.js")); cpSync("web/demo", join(dir, "demo"), { recursive: true });
const s1 = await serve(dir, 4181), s2 = await serve("web", 4182);
const b = await chromium.launch({ executablePath: "/usr/bin/chromium", args: ["--no-sandbox"] });
const measure = async (url, prep) => {
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" })).newPage();
  await p.clock.install({ time: new Date("2026-11-29T10:00:00") }); await p.goto(url); await p.waitForTimeout(1200); if (prep) { await prep(p); await p.waitForTimeout(600); }
  return p.evaluate(() => {
    const vis = el => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && cs.visibility !== "hidden" && cs.display !== "none"; };
    const controls = [...document.querySelectorAll('a[href],button,select,input,textarea,[role="button"]')].filter(vis).length;
    let words = 0; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const n = w.currentNode, el = n.parentElement; if (!el || /SCRIPT|STYLE|OPTION/.test(el.tagName) || !vis(el)) continue; const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect(); if (b.bottom > 0 && b.top < innerHeight && b.width > 0) words += (n.textContent.trim().match(/\S+/g) || []).length; }
    return { controls, words, pageHeight: document.documentElement.scrollHeight };
  });
};
const out = {
  "before: first screen (Mum's list)": await measure("http://localhost:4181/?demo"),
  "after: first screen (people picker)": await measure("http://localhost:4182/?demo"),
  "after: Mum's list": await measure("http://localhost:4182/?demo#/p/Mum"),
  "before: open a gift": await measure("http://localhost:4181/?demo", p => p.locator(".item").nth(1).click()),
  "after: open a gift": await measure("http://localhost:4182/?demo#/item/d2"),
  "before: money": await measure("http://localhost:4181/?demo", p => p.locator('nav.tabs [data-view="money"]').click()),
  "after: money": await measure("http://localhost:4182/?demo#/money"),
  "before: budgets & splits": await measure("http://localhost:4181/?demo", p => p.locator('nav.tabs [data-view="settings"]').click()),
  "after: budgets & splits": await measure("http://localhost:4182/?demo#/money/rules")
};
console.log(JSON.stringify(out, null, 1));
await b.close(); s1.close(); s2.close();
