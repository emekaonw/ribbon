/* Browser checks on the demo data: the main journeys work, and nothing meant to be a surprise shows up for the person it's for.
   Usage: node dev/e2e.mjs   (needs Playwright and Chromium; set CHROMIUM to its path if it isn't /usr/bin/chromium) */
import assert from "node:assert";
import { createRequire } from "node:module";
import { serve } from "./serve.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");

const PORT = 4176, base = `http://localhost:${PORT}/`;
const server = await serve("web", PORT);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || "/usr/bin/chromium", args: ["--no-sandbox"] });
let page, errors = [], passed = 0;
async function session(query = "?demo", hash = "") {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: "reduce" });
  page = await ctx.newPage();
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", e => errors.push(String(e)));
  await page.clock.install({ time: new Date("2026-11-29T10:00:00") });
  await page.goto(base + query + hash); await page.waitForSelector(".bar"); await settle();
}
const settle = (ms = 350) => page.waitForTimeout(ms);
const go = async hash => { await page.evaluate(h => { location.hash = h; }, hash); await settle(); };
const text = () => page.locator("#view").innerText();
const tap = async sel => { await page.locator(sel).first().click(); await settle(); };
const has = async sel => (await page.locator(sel).count()) > 0;
async function check(name, fn) { try { await fn(); passed++; console.log("  ✔ " + name); } catch (e) { console.error("  ✖ " + name + "\n    " + String(e.message).split("\n").join("\n    ")); process.exitCode = 1; } }

console.log("Signed in as Emeka");
await session();
await check("home is a people picker: the four others, then your own list", async () => {
  assert.deepStrictEqual(await page.locator(".person b").allInnerTexts(), ["Dube", "Chioma", "Mum", "Dad"]);
  assert.ok(await has('.merow[href="#/p/Emeka"]'));
});
await check("a list shows product photos, and a gift opens as a page to read, not a form", async () => {
  await tap('.person[href="#/p/Chioma"]');
  assert.strictEqual(await page.locator(".gift img").count(), 4);
  await tap('.gift[href="#/item/d15"]');
  assert.match(await text(), /35mm film camera/); assert.match(await text(), /On Chioma's wish list/i);
  assert.strictEqual(await page.locator("#view input:not(#cmt-t)").count(), 0, "no form fields on the view page");
  assert.ok(!(await has('a[href="#/item/d15/edit"]')), "someone else's wish has no Edit button");
  await go("#/item/d15/edit"); assert.match(await text(), /can't change this one/);
});
await check("back goes gift → list → home, and the switcher jumps between people", async () => {
  await go("#/"); await tap('.person[href="#/p/Chioma"]'); await tap('.gift[href="#/item/d16"]');
  await page.goBack(); await settle(); assert.strictEqual(await page.evaluate(() => location.hash), "#/p/Chioma");
  await tap('[data-act="switch"]'); await tap('.switchrow[href="#/p/Dad"]');
  assert.strictEqual(await page.evaluate(() => location.hash), "#/p/Dad"); assert.ok(!(await has(".sheet")));
  await page.goBack(); await settle(); assert.strictEqual(await page.evaluate(() => location.hash), "#/p/Chioma");
  await page.goBack(); await settle(); assert.strictEqual(await page.evaluate(() => location.hash), "#/");
});
await check("claim → bought → given, with the cost split on the Money page", async () => {
  await go("#/item/d19");
  await tap('[data-act="claim"]'); assert.match(await text(), /You're getting this/);
  await tap('[data-act="bought"]'); await page.fill("#m-price", "40"); await tap('#boughtForm button[type=submit]'); await settle(2600);
  assert.match(await text(), /You bought this/); assert.match(await text(), /You £20\.00 · Dube £20\.00/);
  await tap('[data-act="given"]'); assert.match(await text(), /Given to Chioma/);
  await go("#/money"); assert.match(await text(), /Chioma owes you/, "fewest payments: Chioma, who owes most, pays me directly"); assert.match(await text(), /£19\.20/);
});
await check("a surprise I can edit: change it and the gift page shows the new details", async () => {
  await go("#/item/d21"); await tap('a[href="#/item/d21/edit"]');
  await page.fill("#f-price", "75"); await tap('#itemForm button[type=submit]');
  assert.strictEqual(await page.evaluate(() => location.hash), "#/item/d21"); assert.match(await text(), /£75\.00/);
});
await check("adding from a link fills in the name, price and photo, and lands in the right list", async () => {
  await go("#/p/Mum"); await tap(".fab");
  assert.ok(await page.locator('input[name=for][value=Mum]').isChecked());
  await page.fill("#f-link", "https://www.example-shop.co.uk/apron"); await page.locator("#f-link").blur(); await settle(1100);
  assert.strictEqual(await page.inputValue("#f-title"), "Linen apron, natural"); assert.strictEqual(await page.inputValue("#f-price"), "32");
  assert.ok(await has("#f-preview img"));
  await tap('#itemForm button[type=submit]');
  assert.strictEqual(await page.evaluate(() => location.hash), "#/p/Mum"); assert.match(await text(), /Linen apron, natural/);
});
await check("typing isn't lost when the lists update underneath", async () => {
  await go("#/item/d7"); await page.fill("#cmt-t", "Half typed");
  await page.evaluate(() => window.RB.db.collection("comments").add({ itemId: "d7", for: "Dad", by: "Dube", text: "Just in", at: new Date().toISOString() })); await settle();
  assert.match(await text(), /Just in/); assert.strictEqual(await page.inputValue("#cmt-t"), "Half typed");
  await tap('#cmtForm button'); assert.match(await page.locator(".cmt.mine").last().innerText(), /Half typed/);
});
await check("ideas from Claude take a steer and can be saved as a surprise", async () => {
  await go("#/p/Chioma/ideas"); await page.fill("#ai-hint", "for the new flat"); await tap("#aiForm button"); await settle(1100);
  assert.strictEqual(await page.locator(".idea").count(), 6);
  await tap('[data-act="aiadd"]'); await go("#/p/Chioma/surprises"); assert.match(await text(), /Stoneware planter set/);
});
await check("what the others bought for me stays hidden", async () => {
  await go("#/p/Emeka"); assert.doesNotMatch(await text(), /trainers/i);
  await go("#/item/d25"); assert.doesNotMatch(await text(), /trainers/i);
  await go("#/search"); await page.fill("#srch", "trainers"); await settle(); assert.match(await text(), /Nothing matches/);
  await go("#/money/activity"); assert.match(await text(), /Dube bought you something/); assert.doesNotMatch(await text(), /trainers|£135/i);
});
await check("settling up: paying what I owe clears it", async () => {
  await page.evaluate(() => Promise.all(["d19"].map(id => window.RB.db.collection("items").doc(id).update({ status: "idea", paidBy: "", claimedBy: "", given: false })))); await go("#/money");
  assert.match(await text(), /You owe Dube/);
  await tap('.owe [data-act="pay"]'); await tap('#payForm button[type=submit]'); await settle(700);
  assert.doesNotMatch(await text(), /You owe Dube/);
});

await check("a key for Claude is shown once, then listed and revocable", async () => {
  await go("#/you/connect"); await tap('[data-act="newkey"][data-label="Claude"]'); await settle(500);
  assert.match(await page.innerText("#keyval"), /\/mcp\/k\/rbn_/, "Claude is given a ready-made connector address");
  await tap('[data-act="donekey"]'); assert.ok(!(await has("#keyval"))); assert.match(await text(), /Claude\nCreated 29 Nov 2026 · not used yet/);
  await tap('[data-act="revokekey"]'); await tap('[data-act="revokekey"]'); assert.match(await text(), /No keys yet/);
});

await check("an address with markup in it shows 'not here' and injects nothing", async () => {
  for (const h of ['#/profile/%22%3E%3Cimg%20src%3Dx%20onerror%3D%22window.pwned%3D1%22%3E', '#/p/%3Cimg%20src%3Dx%20onerror%3Dwindow.pwned%3D1%3E', '#/item/%3Cimg%20src%3Dx%20onerror%3Dwindow.pwned%3D1%3E/edit', '#/profile/%3Cb%3Ex/edit', '#/add?for=%22%3E%3Cimg%20src%3Dx%20onerror%3Dwindow.pwned%3D1%3E&title=%3Cimg%20src%3Dx%20onerror%3Dwindow.pwned%3D1%3E&link=javascript:window.pwned%3D1']) {
    await go(h); assert.strictEqual(await page.evaluate(() => window.pwned), undefined, h); assert.strictEqual(await page.locator('#view img[src="x"]').count(), 0, h);
  }
  assert.strictEqual(await page.inputValue("#f-title"), "<img src=x onerror=window.pwned=1>", "shared text is kept as text"); assert.strictEqual(await page.inputValue("#f-link"), "");
  await go("#/profile/Nobody"); assert.match(await text(), /isn't here/);
});

console.log("Signed in as Chioma");
await session("?demo=Chioma");
await check("her own list shows only what she asked for", async () => {
  await go("#/p/Chioma");
  assert.strictEqual(await page.locator(".gift").count(), 4);
  assert.doesNotMatch(await text(), /vase|weekend bag|pottery|getting it|bought/i);
  assert.deepStrictEqual(await page.locator(".tabs a").allInnerTexts().then(t => t.map(x => x.replace(/\s*\d+$/, "").trim())), ["Wish list", "Received"]);
});
await check("her surprises can't be reached by address, search, money or the home page", async () => {
  for (const id of ["d19", "d20", "d21"]) { await go("#/item/" + id); assert.doesNotMatch(await text(), /vase|weekend bag|pottery/i, id); }
  await go("#/search"); await page.fill("#srch", "bag"); await settle(); assert.match(await text(), /Nothing matches/);
  await go("#/"); assert.doesNotMatch(await text(), /claimed so far|vase|weekend bag/i);
  await go("#/item/d15"); assert.doesNotMatch(await text(), /Nobody's getting|Claimed|Talk it over/i); assert.match(await text(), /You won't see whether someone's getting this/);
});

console.log("With a budget change waiting");
await session("?demo&proposal", "#/money/rules");
await check("a suggested change can be reviewed and accepted", async () => {
  assert.match(await text(), /Dube suggested a change/); assert.match(await text(), /Mum's budget: £150 → £175/);
  await tap('[data-act="accept"]'); assert.ok(!(await has('[data-act="accept"]')));
});

await browser.close(); server.close();
if (errors.length) { console.error("\nPage errors:\n" + [...new Set(errors)].join("\n")); process.exitCode = 1; }
console.log(`\n${passed} checks passed${process.exitCode ? ", some failed" : ""}`);
