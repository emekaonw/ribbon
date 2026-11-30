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
async function session(query = "?demo", hash = "", when = "2026-11-29T10:00:00") {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: "reduce" });
  page = await ctx.newPage();
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", e => errors.push(String(e)));
  await page.clock.install({ time: new Date(when) });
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
await check("claim → bought, with the cost split on the Money page; it can't be revealed before its day", async () => {
  await go("#/item/d19");
  await tap('[data-act="claim"]'); assert.match(await text(), /You're getting this/);
  await tap('[data-act="bought"]'); await page.fill("#m-price", "40");
  assert.ok(await page.locator('input[name=occasion][value="birthday:2026"]').isChecked(), "her birthday is nearer than Christmas, so it's the default");
  await tap('#boughtForm button[type=submit]'); await settle(2600);
  assert.match(await text(), /You bought this for the birthday/); assert.match(await text(), /You\s*£20\.00 · paid it\s*Dube\s*£20\.00/); assert.match(await text(), /For\s*Chioma's birthday, 12 December/);
  assert.match(await text(), /stays hidden from Chioma until one of you reveals it, from 12 December/); assert.ok(!(await has('[data-act="given"]')));
  await go("#/money"); assert.match(await text(), /Dube owes you\s*£14\.80/, "each pair's balance comes from what they bought for each other, with nothing routed through a third person"); assert.match(await text(), /Chioma owes you\s*£4\.40/);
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
  await go("#/p/Emeka"); assert.doesNotMatch(await text(), /trainers/i); assert.ok(!(await has(".waiting")));
  await go("#/item/d25"); assert.doesNotMatch(await text(), /trainers/i);
  await go("#/search"); await page.fill("#srch", "trainers"); await settle(); assert.match(await text(), /Nothing matches/);
  await go("#/money/activity"); assert.match(await text(), /Dube bought you something/); assert.doesNotMatch(await text(), /trainers|£135/i);
});
await check("settling up: a pair's page lists what it is for, and marking it all as paid clears it", async () => {
  await page.evaluate(() => Promise.all(["d19"].map(id => window.RB.db.collection("items").doc(id).update({ status: "idea", paidBy: "", claimedBy: "", given: false })))); await go("#/money");
  assert.match(await text(), /You owe Dube\s*£5\.20/);
  await tap('a.owe[href="#/money/with/Dube"]'); assert.match(await text(), /Still to pay[\s\S]*Leather card wallet, tan[\s\S]*You owe Dube/i);
  await tap('[data-act="pairall"]'); assert.match(await page.innerText('[data-act="pairall"]'), /Tap again/); assert.match(await text(), /£5\.20/, "one tap only arms it");
  await tap('[data-act="pairall"]'); await settle(500); assert.match(await text(), /You and Dube are square/);
  await go("#/money"); assert.doesNotMatch(await text(), /You owe Dube/);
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

const hash = () => page.evaluate(() => location.hash), qtext = () => page.innerText(".qtext");
await check("a quick question on the home page: answer in place, say how much it matters, see the others, then the next one", async () => {
  await go("#/"); assert.strictEqual(await qtext(), "How do you mostly listen to music at home?");
  assert.doesNotMatch(await page.innerText(".qhome"), /Chioma|Dube|asked/i, "nothing says who wrote it, or what the others said");
  await tap(".qopt"); assert.strictEqual(await page.evaluate(() => document.activeElement.id), "qNext", "focus moves to the next step");
  assert.match(await page.innerText(".qmine"), /Phone or a speaker/); assert.match(await page.innerText(".qothers"), /Dube\s*Phone or a speaker[\s\S]*Chioma\s*Records or CDs/);
  await tap("#qw-lot"); assert.strictEqual(await page.getAttribute("#qw-lot", "aria-pressed"), "true");
  assert.strictEqual((await page.evaluate(() => window.RB.db.doc("answers/ask1__Emeka").get().then(s => s.data()))).weight, "lot");
  await tap("#qNext"); assert.match(await qtext(), /Something useful, or a treat/);
  await tap("#qSkip"); assert.match(await qtext(), /room at home/, "a skipped question goes to the back");
  await tap('[data-act="qhide"]'); assert.ok(!(await has(".qhome")), "hidden for today");
});
await check("answers on a gift profile unlock as I answer the same questions, and mine can be changed", async () => {
  await go("#/profile/Chioma"); assert.strictEqual(await page.locator(".qfacts > div").count(), 4);
  assert.match(await page.innerText(".qfacts > div:first-child"), /Clothes as a present\?\s*Only ones I've picked\s*Matters a lot/); assert.match(await text(), /5 more answers from Chioma/);
  assert.doesNotMatch(await text(), /Plenty|Yes, more please/, "what I haven't answered stays hidden");
  await go("#/questions"); assert.match(await qtext(), /room at home/); await tap("#qo-1"); assert.match(await page.innerText(".qothers"), /Chioma\s*Plenty/);
  await go("#/profile/Chioma"); assert.strictEqual(await page.locator(".qfacts > div").count(), 5); assert.match(await text(), /4 more answers from Chioma/);
  await go("#/profile/Mum"); assert.ok(!(await has(".qprofile")), "parents aren't asked");
  await go("#/questions/mine"); await tap('.qrow[href="#/questions/q/clothes"]'); await tap("#qRedo"); await tap("#qo-2"); assert.match(await page.innerText(".qmine"), /Please don't/);
  await tap("#qNext"); assert.strictEqual(await hash(), "#/questions/mine"); assert.match(await text(), /Clothes as a present\?\s*Please don't/);
  await go("#/questions/q/plants"); assert.match(await text(), /isn't here/, "a question I haven't answered can't be opened by address");
});
await check("asking my own question: checked, mine to answer first, and withdrawable until someone answers", async () => {
  await go("#/questions"); await tap('a[href="#/questions/ask"]'); await tap("#askForm button[type=submit]"); assert.match(await page.innerText("#askErr"), /in full/);
  await page.fill("#ask-t", "Be surprised, or get what you asked for?"); await tap("#askForm button[type=submit]"); assert.match(await page.innerText("#askErr"), /already being asked/);
  await page.fill("#ask-t", "Do you wear a watch?"); await tap("#askForm button[type=submit]");
  assert.strictEqual(await hash(), "#/questions"); assert.strictEqual(await qtext(), "Do you wear a watch?"); assert.deepStrictEqual(await page.locator(".qopt").allInnerTexts(), ["Yes", "No"]);
  await go("#/questions/mine"); assert.match(await text(), /Asked by you[\s\S]*Do you wear a watch\?[\s\S]*Nobody else has answered it yet/i);
  await tap('[data-act="qdel"]'); await tap('[data-act="qdel"]'); assert.doesNotMatch(await text(), /wear a watch/);
  await go("#/questions/ask"); await page.fill("#ask-t", "Where would you put a new picture?"); await tap('[data-act="askkind"][data-k="own"]');
  await page.fill("#ask-o1", "Living room"); await page.fill("#ask-o2", "Bedroom"); await page.fill("#ask-o3", "Nowhere, the walls are full"); await tap("#askForm button[type=submit]");
  assert.deepStrictEqual(await page.locator(".qopt").allInnerTexts(), ["Living room", "Bedroom", "Nowhere, the walls are full"]);
});

await check("an address with markup in it shows 'not here' and injects nothing", async () => {
  for (const h of ['#/questions/q/%22%3E%3Cimg%20src%3Dx%20onerror%3D%22window.pwned%3D1%22%3E', '#/profile/%22%3E%3Cimg%20src%3Dx%20onerror%3D%22window.pwned%3D1%22%3E', '#/p/%3Cimg%20src%3Dx%20onerror%3Dwindow.pwned%3D1%3E', '#/item/%3Cimg%20src%3Dx%20onerror%3Dwindow.pwned%3D1%3E/edit', '#/profile/%3Cb%3Ex/edit', '#/add?for=%22%3E%3Cimg%20src%3Dx%20onerror%3Dwindow.pwned%3D1%3E&title=%3Cimg%20src%3Dx%20onerror%3Dwindow.pwned%3D1%3E&link=javascript:window.pwned%3D1']) {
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
await check("a present bought for a sibling waits on their page, with no way to reveal it before its day", async () => {
  await go("#/p/Emeka"); assert.match(await page.innerText(".waiting"), /White leather trainers\s*Christmas 2026 · can be revealed on the day/); assert.ok(!(await has('.waiting [data-act="given"]')));
  await go("#/p/Dad"); assert.match(await page.innerText(".waiting"), /Leather card wallet, tan\s*Christmas 2026\s*Given/, "a parent's can be marked at any time");
  await go("#/p/Chioma"); assert.ok(!(await has(".waiting")), "her own page says nothing about what's been bought for her");
});
await check("her surprises can't be reached by address, search, money or the home page", async () => {
  for (const id of ["d19", "d20", "d21"]) { await go("#/item/" + id); assert.doesNotMatch(await text(), /vase|weekend bag|pottery/i, id); }
  await go("#/search"); await page.fill("#srch", "bag"); await settle(); assert.match(await text(), /Nothing matches/);
  await go("#/"); assert.doesNotMatch(await text(), /claimed so far|vase|weekend bag/i);
  await go("#/item/d15"); assert.doesNotMatch(await text(), /Nobody's getting|Claimed|Talk it over/i); assert.match(await text(), /You won't see whether someone's getting this/);
});
await check("a question a sibling has just asked isn't shown straight away, and never says who asked", async () => {
  await page.evaluate(() => window.RB.db.collection("questions").add({ text: "Do you wear a watch?", options: ["Yes", "No"], by: "Emeka", createdAt: new Date().toISOString() })); await settle();
  await go("#/questions"); assert.match(await qtext(), /One big present or a few small ones/, "the next question is still the one that was coming anyway");
  let turnedUp = 0;
  for (let k = 1; k <= 3 && !turnedUp; k++) { await tap(".qopt"); await tap("#qNext"); if ((await qtext()) === "Do you wear a watch?") turnedUp = k; }
  assert.ok(turnedUp, "it turns up within three answers"); assert.doesNotMatch(await text(), /Emeka/);
  await tap(".qopt"); assert.match(await page.innerText(".qothers"), /Emeka\s*Hasn't answered yet/); assert.doesNotMatch(await text(), /asked by/i);
  await go("#/questions/mine"); assert.match(await text(), /Asked by you[\s\S]*How do you mostly listen to music/i); assert.doesNotMatch(await text(), /Asked by you[\s\S]*wear a watch/i, "only my own questions are listed as mine");
  assert.ok(!(await has('[data-act="qdel"]')), "Dube has answered mine, so it can't be withdrawn");
});

console.log("Signed in as Dube");
await session("?demo=Dube");
await check("removing a wish someone is already getting hides it from me but not from them", async () => {
  await go("#/item/d11"); assert.doesNotMatch(await text(), /Emeka|Claimed|is getting this/, "my own wish shows none of its progress"); await tap('a[href="#/item/d11/edit"]');
  await tap('[data-act="del"]'); await tap('[data-act="del"]'); assert.doesNotMatch(await text(), /Trail running shoes/);
  const kept = await page.evaluate(() => window.RB.db.doc("items/d11").get().then(s => s.data()));
  assert.strictEqual(kept.hiddenByOwner, true); assert.strictEqual(kept.status, "claimed", "Emeka's claim survives");
});

console.log("A fresh start as Emeka");
await session();
await check("marking as bought always asks what it's for, and it can be changed afterwards", async () => {
  await go("#/item/d10"); await tap('[data-act="bought"]');
  assert.deepStrictEqual(await page.locator(".occpick label").allInnerTexts(), ["Christmas 2026", "Dube's birthday (3 April 2026)", "Dube's birthday (3 April 2027)"]);
  assert.ok(await page.locator('input[name=occasion][value="christmas:2026"]').isChecked());
  await page.locator(".occpick label").nth(2).click(); await tap('#boughtForm button[type=submit]'); await settle(2600);
  assert.match(await text(), /For\s*Dube's birthday, 3 April 2027/); assert.strictEqual((await page.evaluate(() => window.RB.db.doc("items/d10").get().then(s => s.data()))).year, 2027);
  await tap('.minor [data-act="bought"]'); assert.ok(await page.locator('input[name=occasion][value="birthday:2027"]').isChecked());
  await page.locator(".occpick label").nth(0).click(); await tap('#boughtForm button[type=submit]'); await settle();
  assert.match(await text(), /For\s*Christmas 2026/); assert.match(await text(), /You bought this for Christmas/);
  await go("#/item/d6"); assert.match(await text(), /Dube bought this for Christmas\.\s/); assert.doesNotMatch(await text(), /hidden from Dad/, "nothing is hidden from a parent");
  assert.match(await page.innerText('[data-act="given"]'), /Mark as given/, "a parent's present can be marked as given at any time");
});
await check("an idea with a link but no photo or price gets them when its list is opened, and nothing typed is replaced", async () => {
  await page.evaluate(() => Promise.all([
    window.RB.db.collection("items").doc("bare").set({ year: 2026, for: "Mum", title: "Apron from the market", link: "https://www.example-shop.co.uk/apron", price: null, status: "idea", addedBy: "Dube" }),
    window.RB.db.collection("items").doc("priced").set({ year: 2026, for: "Mum", title: "Oven gloves", link: "https://www.example-shop.co.uk/gloves", price: 12, status: "idea", addedBy: "Dube" })]));
  await go("#/p/Mum"); await settle(2400);
  assert.ok(await has('.gift[href="#/item/bare"] img'), "the card shows the photo"); assert.match(await page.innerText('.gift[href="#/item/bare"]'), /Apron from the market\s*£32/, "and the price, under the name it was given");
  const get = id => page.evaluate(x => window.RB.db.doc("items/" + x).get().then(s => s.data()), id);
  const bare = await get("bare"), priced = await get("priced");
  assert.match(bare.image, /^http/, "saved for everyone"); assert.strictEqual(bare.price, 32); assert.strictEqual(bare.title, "Apron from the market");
  assert.match(priced.image, /^http/); assert.strictEqual(priced.price, 12, "a price someone entered is kept");
});

console.log("Two days after Christmas");
await session("?demo=Chioma", "", "2026-12-27T10:00:00");
await check("either sibling is asked to reveal a present once its day has been, and has to confirm", async () => {
  if (await has('[data-act="inboxall"]')) await tap('[data-act="inboxall"]');
  assert.match(await text(), /Reveal White leather trainers to Emeka\?/, "Dube bought them, and Chioma is asked too");
  await tap('.task a[href="#/item/d25"]'); assert.match(await text(), /Emeka can't see it until one of you reveals it/);
  await tap('[data-act="given"]'); assert.match(await page.innerText(".sheet"), /Reveal this to Emeka\?[\s\S]*White leather trainers[\s\S]*can't be undone/);
  await tap('.sheet [data-act="close"]'); assert.ok(!(await has(".sheet"))); assert.doesNotMatch(await text(), /Given to Emeka/, "backing out changes nothing");
  await tap('[data-act="given"]'); await tap('[data-act="givenyes"]'); assert.ok(!(await has(".sheet"))); assert.match(await text(), /Given to Emeka, bought by Dube/);
  const d = await page.evaluate(() => window.RB.db.doc("items/d25").get().then(s => s.data())); assert.strictEqual(d.given, true); assert.strictEqual(d.givenBy, "Chioma");
  await go("#/"); assert.doesNotMatch(await text(), /Reveal White leather trainers/);
});
await check("bought presents wait above the tabs on a person's page, and are handed over from there after a confirmation", async () => {
  await go("#/p/Mum"); assert.match(await page.innerText(".waiting"), /Bought, not given yet\s*Fig and cedar candle\s*Christmas 2026\s*Given/i);
  assert.ok(await page.evaluate(() => document.querySelector(".waiting").compareDocumentPosition(document.querySelector(".tabs")) & Node.DOCUMENT_POSITION_FOLLOWING), "it sits above the tab bar");
  await tap('.waiting [data-act="given"]'); assert.match(await page.innerText(".sheet"), /Mark this as given\?[\s\S]*Fig and cedar candle/);
  assert.strictEqual((await page.evaluate(() => window.RB.db.doc("items/d4").get().then(s => s.data()))).given, undefined, "one tap only asks");
  await tap('[data-act="givenyes"]'); assert.ok(!(await has(".waiting")), "nothing left waiting for Mum");
  assert.strictEqual((await page.evaluate(() => window.RB.db.doc("items/d4").get().then(s => s.data()))).given, true);
  await settle(500); assert.match(await page.innerText(".sheet"), /How did it go down\?/, "a parent can't rate it, so whoever handed it over is asked"); await page.keyboard.press("Escape"); await settle();
  await go("#/p/Mum/history"); assert.match(await text(), /Fig and cedar candle\s*Not rated yet/);
  await go("#/p/Emeka"); assert.ok(!(await has(".waiting")), "already revealed");
  await go("#/p/Chioma"); assert.ok(!(await has(".waiting")), "and never on your own page");
});
await session("?demo", "", "2026-12-27T10:00:00");
await check("the person it's for is congratulated, sees what it was, and can rate it", async () => {
  assert.doesNotMatch(await text(), /trainers|Congratulations/i, "nothing until someone reveals it");
  await page.evaluate(() => window.RB.db.doc("items/d25").update({ given: true, givenAt: new Date().toISOString(), givenBy: "Chioma" })); await settle();
  assert.match(await text(), /Congratulations on your present\s*White leather trainers\. See it and say how it went down\./);
  await tap('.task a[href="#/item/d25"]'); assert.match(await text(), /A gift you received/i); assert.match(await text(), /White leather trainers/); assert.match(await text(), /Given to you, bought by Dube/);
  await tap('[data-act="rate"]'); await tap('[data-act="star"][data-n="4"]'); await tap('#rateForm button[type=submit]'); assert.match(await text(), /★★★★☆/);
  await go("#/"); assert.doesNotMatch(await text(), /Congratulations/, "the card goes once it's rated");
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
