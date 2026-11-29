/* Checks the Chrome extension without a shop or a server:
   1. the product reader, against small sample pages in the styles real shops use;
   2. the popup's journeys (connect, add, duplicate, revoked key), with Chrome's extension APIs and Ribbon's API stood in;
   3. that Chrome itself accepts the extension and opens its popup.
   Usage: node dev/extension-check.mjs [screenshot-dir]   (needs Playwright and Chromium) */
import assert from "node:assert";
import { mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createRequire } from "node:module";
import { serve } from "./serve.mjs";
import { extractProduct } from "../extension/extract.js";
import { API } from "../extension/config.js";
const { chromium } = createRequire(import.meta.url)("playwright");

const SHOTS = process.argv[2]; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const PORT = 4177, exe = process.env.CHROMIUM || "/usr/bin/chromium";
const server = await serve("extension", PORT);
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
let passed = 0;
async function check(name, fn) { try { await fn(); passed++; console.log("  ✔ " + name); } catch (e) { console.error("  ✖ " + name + "\n    " + String(e.message).split("\n").slice(0, 12).join("\n    ")); process.exitCode = 1; } }

/* ---------- 1. reading product pages ---------- */
console.log("Reading product pages");
const PAGES = {
  "structured data (schema.org Product in a @graph)": [`https://shop.example/p/desk-lamp?utm_source=news&colour=brass#reviews`,
    `<title>Shop</title><link rel="canonical" href="https://shop.example/p/desk-lamp?colour=brass"><script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebSite"},{"@type":"Product","name":"Brass desk lamp","image":["/img/lamp.jpg","/img/lamp-2.jpg"],"offers":{"@type":"Offer","price":"65.00","priceCurrency":"GBP"}}]}</script>`,
    { title: "Brass desk lamp", price: 65, foreign: "", image: "https://shop.example/img/lamp.jpg", url: "https://shop.example/p/desk-lamp?colour=brass", site: "shop.example", imageCount: 2 }],
  "sharing tags only (Open Graph)": [`https://www.glidesoles.com/p/x?fbclid=abc`,
    `<meta property="og:title" content="Glide Soles &amp; Co trainers"><meta property="og:image" content="/img/a.jpg"><meta property="product:price:amount" content="34.99"><meta property="product:price:currency" content="GBP">`,
    { title: "Glide Soles & Co trainers", price: 34.99, foreign: "", image: "https://www.glidesoles.com/img/a.jpg", url: "https://www.glidesoles.com/p/x", site: "glidesoles.com", imageCount: 1 }],
  "an Amazon-style page with no tags": [`https://www.amazon.co.uk/dp/B01?tag=x-21&ref_=abc`,
    `<title>Amazon.co.uk : Anker Charger</title><span id="productTitle">  Anker Wireless Charger  </span><span class="a-price"><span class="a-offscreen">£1,019.00</span></span><img id="landingImage" data-old-hires="https://m.media-amazon.com/i.jpg">`,
    { title: "Anker Wireless Charger", price: 1019, foreign: "", image: "https://m.media-amazon.com/i.jpg", url: "https://www.amazon.co.uk/dp/B01", site: "amazon.co.uk", imageCount: 1 }],
  "a price in dollars is left for the person to convert": [`https://us.example/thing`,
    `<meta property="og:title" content="Thing"><script type="application/ld+json">{"@type":"Product","name":"Thing","offers":{"@type":"AggregateOffer","lowPrice":20,"priceCurrency":"USD"}}</script>`,
    { title: "Thing", price: null, foreign: "USD", image: "", url: "https://us.example/thing", site: "us.example", imageCount: 0 }],
  "a page that isn't a product still gives a name and a link": [`https://blog.example/gift-guide`, `<title>Our 2026 gift guide</title><h1>Gift guide</h1>`,
    { title: "Gift guide", price: null, foreign: "", image: "", url: "https://blog.example/gift-guide", site: "blog.example", imageCount: 0 }]
};
{
  const page = await browser.newPage();
  for (const [name, [url, html, want]] of Object.entries(PAGES)) await check(name, async () => {
    await page.route(url.split("?")[0] + "*", r => r.fulfill({ contentType: "text/html", body: "<!doctype html><html><head></head><body>" + html + "</body></html>" }));
    await page.goto(url);
    const got = await page.evaluate(extractProduct);
    assert.deepStrictEqual({ title: got.title, price: got.price, foreign: got.foreign, image: got.image, url: got.url, site: got.site, imageCount: got.images.length }, want);
  });
  await page.close();
}

/* ---------- 2. the popup, with Chrome and Ribbon stood in ---------- */
console.log("The popup");
const KEY = "rbn_" + "k".repeat(43);
const PEOPLE = [["Emeka", "Me", false], ["Dube", "Dube", true], ["Chioma", "Chioma", true], ["Mum", "Mum", false], ["Dad", "Dad", false], ["Parents", "Mum & Dad", false]].map(([id, name, surprise]) => ({ id, name, surprise }));
const PRODUCT = { title: "35mm film camera", price: 95, foreign: "", image: `http://localhost:${PORT}/shot/camera.svg`, images: [`http://localhost:${PORT}/shot/camera.svg`, `http://localhost:${PORT}/shot/lamp.svg`], url: "https://analoguewonderland.co.uk/p/35mm-camera", site: "analoguewonderland.co.uk" };
async function popup({ storage = {}, product = PRODUCT, dark = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 600 }, deviceScaleFactor: 2, colorScheme: dark ? "dark" : "light" });
  const page = await ctx.newPage(); const sent = [];
  await page.addInitScript(([storage, product]) => {
    const mem = Object.assign({}, storage);
    window.chrome = { storage: { local: { get: (keys, cb) => cb(Object.fromEntries(keys.map(k => [k, mem[k]]))), set: (o, cb) => { Object.assign(mem, o); cb && cb(); } } },
      tabs: { query: async () => [{ id: 1, url: product.url, title: product.title }] }, scripting: { executeScript: async () => [{ result: product }] } };
  }, [storage, product]);
  await page.route(`http://localhost:${PORT}/shot/*`, r => r.fulfill({ path: resolve("web/demo/img", r.request().url().split("/").pop()) }));
  await page.route(API + "/**", async r => {
    const req = r.request(), key = (req.headers().authorization || "").replace("Bearer ", ""), path = req.url().slice(API.length);
    if (key !== KEY) return r.fulfill({ status: 401, json: { error: "That key isn't valid." } });
    if (path === "/me") return r.fulfill({ json: { name: "Emeka", year: 2026, people: PEOPLE } });
    const body = req.postDataJSON(); sent.push(body);
    if (/weekend bag/i.test(body.title) && !body.allowDuplicate) return r.fulfill({ status: 409, json: { error: "This looks like “Leather weekend bag”, which is already on that list.", duplicate: true } });
    return r.fulfill({ status: 201, json: { id: "new1", title: body.title, for: body.for, where: body.for === "Emeka" ? "your own wish list, where everyone can see it" : `the surprises for ${body.for}, hidden from ${body.for}` } });
  });
  await page.goto(`http://localhost:${PORT}/popup.html`); await page.waitForSelector(".brand");
  return { page, sent, shot: async name => { if (SHOTS) { const h = await page.evaluate(() => document.documentElement.scrollHeight); await page.setViewportSize({ width: 360, height: h }); await page.screenshot({ path: join(SHOTS, name + ".png") }); } } };
}
const connected = { key: KEY, me: "Emeka", people: PEOPLE, who: "Chioma" };
await check("first run asks for a key, rejects a bad one and connects with a good one", async () => {
  const { page, shot } = await popup();
  assert.match(await page.innerText("h1"), /Connect to Ribbon/); await shot("extension-1-connect");
  await page.fill("#key", "hello"); await page.click("#connect button"); assert.match(await page.innerText(".err"), /doesn't look like a Ribbon key/);
  await page.fill("#key", "rbn_" + "z".repeat(43)); await page.click("#connect button"); await page.waitForSelector("#connect .err:not(:empty)"); assert.match(await page.innerText(".err"), /doesn't recognise that key/);
  await page.fill("#key", "https://example.net/mcp/k/" + KEY); await page.click("#connect button"); await page.waitForSelector("#add");
  assert.strictEqual(await page.inputValue("#title"), "35mm film camera");
});
await check("the product is filled in; one click adds it as a surprise for the person last chosen", async () => {
  const { page, sent, shot } = await popup({ storage: connected });
  await page.waitForSelector("#add"); await page.waitForTimeout(300);
  assert.strictEqual(await page.inputValue("#price"), "95"); assert.ok(await page.isChecked('input[name=who][value=Chioma]'));
  assert.match(await page.innerText("#whohint"), /Chioma won't see it/); await shot("extension-2-add");
  await page.click("#nextshot"); assert.match(await page.getAttribute(".photo img", "src"), /lamp/);
  await page.fill("#note", "Black, not silver"); await page.click("#add button[type=submit]"); await page.waitForSelector(".done");
  assert.deepStrictEqual(sent[0], { for: "Chioma", title: "35mm film camera", link: PRODUCT.url, image: PRODUCT.images[1], note: "Black, not silver", allowDuplicate: false, price: 95 });
  assert.match(await page.innerText(".done"), /in the surprises for Chioma, hidden from Chioma/); await shot("extension-3-added");
});
await check("something already on the list asks before adding it again, and keeps what was typed", async () => {
  const { page, sent } = await popup({ storage: connected, product: Object.assign({}, PRODUCT, { title: "Weekend bag" }) });
  await page.waitForSelector("#add"); await page.fill("#price", "99"); await page.fill("#note", "Tan"); await page.click("#add button[type=submit]"); await page.waitForSelector("#add .err:not(:empty)");
  assert.match(await page.innerText("#add .err"), /already on that list/); assert.strictEqual(await page.innerText("#add button[type=submit]"), "Add it anyway");
  assert.strictEqual(await page.inputValue("#price"), "99"); assert.strictEqual(await page.inputValue("#note"), "Tan");
  await page.click("#add button[type=submit]"); await page.waitForSelector(".done"); assert.strictEqual(sent[1].allowDuplicate, true);
});
await check("a revoked key sends you back to connect; a page that can't be read still lets you type", async () => {
  const a = await popup({ storage: Object.assign({}, connected, { key: "rbn_" + "r".repeat(43) }) });
  await a.page.waitForSelector("#connect"); assert.match(await a.page.innerText(".err"), /no longer works/);
  const b = await popup({ storage: connected, product: { title: "", url: "", price: null, image: "", images: [], site: "", blank: true } });
  await b.page.waitForSelector("#add"); assert.strictEqual(await b.page.inputValue("#title"), ""); assert.match(await b.page.innerText("#root"), /Open a product page/);
  await b.page.click("#add button[type=submit]"); assert.strictEqual(b.sent.length, 0, "nothing is sent without a name");
});
await browser.close(); server.close();

/* ---------- 3. Chrome loads the real thing ---------- */
console.log("In Chrome");
await check("Chrome accepts the extension and its popup opens", async () => {
  const ext = resolve("extension");
  const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), "ribbon-ext-")), { executablePath: exe, headless: false, args: ["--no-sandbox", "--headless=new", `--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
  try {
    const page = await ctx.newPage(); await page.goto("chrome://extensions"); await page.waitForTimeout(800);
    const found = await page.evaluate(() => { const items = document.querySelector("extensions-manager").shadowRoot.querySelector("extensions-item-list").shadowRoot.querySelectorAll("extensions-item"); return [...items].map(i => ({ id: i.id, name: i.shadowRoot.querySelector("#name").textContent.trim(), errors: !!i.shadowRoot.querySelector("#errors-button:not([hidden])") })); });
    const mine = found.find(x => /Ribbon/.test(x.name)); assert.ok(mine, "extension not listed: " + JSON.stringify(found)); assert.strictEqual(mine.errors, false, "Chrome reported errors for the extension");
    await page.goto(`chrome-extension://${mine.id}/popup.html`); await page.waitForSelector("#connect");
    assert.match(await page.innerText("h1"), /Connect to Ribbon/);
    assert.strictEqual(await page.evaluate(() => typeof chrome.storage.local.get + typeof chrome.scripting.executeScript + typeof chrome.tabs.query), "functionfunctionfunction", "the permissions it asks for are granted");
  } finally { await ctx.close(); }
});
console.log(`\n${passed} checks passed${process.exitCode ? ", some failed" : ""}`);
