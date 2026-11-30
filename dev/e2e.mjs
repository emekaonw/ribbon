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

await check("rating a gift and saying thanks", async () => {
  await go("#/p/Emeka/received"); await tap('[data-act="rate"]');
  await tap('#rateForm button[type=submit]'); assert.match(await page.innerText("#rtErr"), /Tap the stars/);
  await tap('[data-act="star"][data-n="5"]'); await tap('[data-act="ratetag"][data-t="Loved it"]'); await page.fill("#rt-c", "Warm and soft"); await tap('#rateForm button[type=submit]');
  assert.match(await text(), /★★★★★ “Warm and soft”/); assert.match(await text(), /Loved it/);
  await tap('[data-act="thanks"]'); await page.fill("#th-t", "Thank you, Chioma"); await tap('#thanksForm button[type=submit]'); assert.match(await text(), /“Thank you, Chioma”/);
});
await check("ranking a top 3 makes a top pick", async () => {
  await go("#/p/Dad"); await tap('[data-act="rankpicks"]');
  await tap('.rankopt[data-id="d7"]'); await tap('.rankopt[data-id="d9"]'); await tap('#rankForm button[type=submit]');
  assert.match(await text(), /You've ranked your top 2/); assert.match(await page.innerText('.gift[href="#/item/d7"]'), /Top pick/);
  await go("#/item/d7"); assert.match(await text(), /You ranked it #1/);
});
await check("undoing a purchase asks twice, and the toast can put it back", async () => {
  await go("#/item/d4"); await tap('[data-act="stage"][data-k="wrapped"]'); assert.strictEqual(await page.getAttribute('[data-act="stage"][data-k="wrapped"]', "aria-checked"), "true");
  await tap('[data-act="unbuy"]'); assert.match(await page.innerText('[data-act="unbuy"]'), /Tap again/); assert.match(await text(), /You bought this/);
  await tap('[data-act="unbuy"]'); assert.match(await text(), /Nobody's getting this yet/);
  await tap(".toast button"); await settle(400); assert.match(await text(), /You bought this/);
});
await check("deleting an idea returns to the list, and Undo brings it back", async () => {
  await go("#/p/Mum"); await tap('.gift[href="#/item/d5"]'); await tap('a[href="#/item/d5/edit"]');
  await tap('[data-act="del"]'); await tap('[data-act="del"]');
  assert.strictEqual(await page.evaluate(() => location.hash), "#/p/Mum"); assert.doesNotMatch(await text(), /Afternoon tea/);
  await tap(".toast button"); await settle(400); assert.match(await text(), /Afternoon tea/);
});
await check("a duplicate is questioned before it is added", async () => {
  await go("#/add?for=Mum"); await page.fill("#f-title", "Silk scarf in plum"); await tap('#itemForm button[type=submit]');
  assert.match(await page.innerText("#itemErr"), /looks like “Silk scarf, plum”/); assert.strictEqual(await page.evaluate(() => location.hash), "#/add?for=Mum");
  await page.fill("#f-link", "not a link"); await tap('#itemForm button[type=submit]'); assert.match(await page.innerText("#itemErr"), /link doesn't look right/);
});
await check("old ideas from earlier years can be kept or removed from the home page", async () => {
  await go("#/"); const more = page.locator('[data-act="inboxall"]'); if (await more.count()) await tap('[data-act="inboxall"]');
  assert.match(await text(), /1 idea is carried over/); await tap('[data-act="tidy"]');
  assert.match(await page.innerText(".sheet"), /Jazz vinyl box set/); await tap('[data-act="tidykeep"]');
  assert.ok(!(await has(".sheet"))); assert.doesNotMatch(await text(), /carried over/);
  await go("#/item/d31"); assert.match(await text(), /Carried over from 2025/);
});
await check("suggesting a budget change: sums are checked, the others are asked, and it can be withdrawn", async () => {
  await go("#/money/rules"); await tap('a[href="#/money/rules/edit"]');
  await page.fill('input[name="b-Mum"]', "175"); await page.fill("#s-Dad-Chioma", "30");
  assert.match(await page.innerText("#sum-Dad"), /110%/); await tap('#cfgForm button[type=submit]'); assert.match(await page.innerText("#cfgErr"), /Dad's shares add up to 110%/);
  await page.fill("#s-Dad-Chioma", "20"); await page.fill("#p-note", "Prices are up"); await tap('#cfgForm button[type=submit]');
  assert.strictEqual(await page.evaluate(() => location.hash), "#/money/rules");
  assert.match(await text(), /You suggested a change/); assert.match(await text(), /Mum's budget: £150 → £175/); assert.ok(!(await has('[data-act="accept"]')), "I've already agreed to my own suggestion");
  await tap('[data-act="withdraw"]'); await tap('[data-act="withdraw"]'); assert.doesNotMatch(await text(), /suggested a change/);
});
await check("feedback, profile and a recorded payment can be added and removed", async () => {
  await go("#/feedback"); await page.fill("#fb-t", "Could the list show sizes?"); await tap('#fbForm button[type=submit]');
  assert.match(await text(), /Could the list show sizes\?/); assert.strictEqual(await page.inputValue("#fb-t"), "");
  await go("#/profile/Mum"); await tap('a[href="#/profile/Mum/edit"]'); await page.fill("#pf-dis", "Lilies"); await tap('#prefsForm button[type=submit]');
  assert.strictEqual(await page.evaluate(() => location.hash), "#/profile/Mum"); assert.match(await text(), /Lilies/);
  await go("#/profile/Chioma"); assert.ok(!(await has('a[href="#/profile/Chioma/edit"]'))); await go("#/profile/Chioma/edit"); assert.ok(!(await has("#prefsForm")), "a sibling's profile can't be edited");
  await go("#/money/activity"); const before = await page.locator('[data-act="delpay"]').count();
  await tap('[data-act="delpay"]'); assert.strictEqual(await page.locator('[data-act="delpay"]').count(), before, "one tap only arms it");
  await tap('[data-act="delpay"].armed'); assert.strictEqual(await page.locator('[data-act="delpay"]').count(), before - 1);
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

console.log("Signed in as Dube");
await session("?demo=Dube");
await check("removing a wish someone is already getting hides it from me but not from them", async () => {
  await go("#/item/d11"); assert.doesNotMatch(await text(), /Emeka|Claimed|is getting this/, "my own wish shows none of its progress"); await tap('a[href="#/item/d11/edit"]');
  await tap('[data-act="del"]'); await tap('[data-act="del"]'); assert.doesNotMatch(await text(), /Trail running shoes/);
  const kept = await page.evaluate(() => window.RB.db.doc("items/d11").get().then(s => s.data()));
  assert.strictEqual(kept.hiddenByOwner, true); assert.strictEqual(kept.status, "claimed", "Emeka's claim survives");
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
