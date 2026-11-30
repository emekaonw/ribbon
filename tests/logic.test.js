/* The rules that matter most: surprises never leak, and the money adds up. */
const test = require("node:test");
const assert = require("node:assert");
const path = require("node:path");
const web = path.join(__dirname, "..", "web", "js");

let S, L;
test.before(async () => { ({ S } = await import(path.join(web, "state.js"))); L = await import(path.join(web, "logic.js")); });

const CONFIG = { history: [{ fromYear: 0, carry: true, budgets: { Emeka: 330, Dube: 330, Chioma: 330, Mum: 150, Dad: 150 },
  splits: { Emeka: { Dube: 70, Chioma: 30 }, Dube: { Emeka: 70, Chioma: 30 }, Chioma: { Emeka: 50, Dube: 50 }, Mum: { Emeka: 35, Dube: 35, Chioma: 30 }, Dad: { Emeka: 40, Dube: 40, Chioma: 20 } } }] };
const item = o => Object.assign({ year: 2026, status: "idea", title: "Thing", addedBy: o.for }, o);
function setup(me, items = [], extra = {}) {
  Object.assign(S, { me, year: 2026, readonly: false, config: CONFIG, items, payments: [], picks: [], proposals: [], prefs: {}, comments: [] }, extra);
  S.loaded.prefs = true;
}
const ids = list => list.map(i => i.id).sort();

test("on your own list you only see what you asked for", () => {
  setup("Chioma", [
    item({ id: "wish", for: "Chioma" }),
    item({ id: "surprise", for: "Chioma", addedBy: "Emeka" }),
    item({ id: "removed", for: "Chioma", hiddenByOwner: true }),
    item({ id: "imported", for: "Chioma", addedBy: "" }),
    item({ id: "mums", for: "Mum", addedBy: "Emeka" })
  ]);
  assert.deepStrictEqual(ids(L.shownItems("Chioma")), ["imported", "wish"]);
  S.me = "Emeka";
  assert.deepStrictEqual(ids(L.shownItems("Chioma")), ["imported", "removed", "surprise", "wish"]);
  assert.ok(L.isSurprise(S.items[1]) && !L.isSurprise(S.items[0]) && !L.isSurprise(S.items[4]));
});

test("a surprise can't be opened, searched for or exported by the person it's for, until it's given", () => {
  const surprise = item({ id: "s", for: "Chioma", addedBy: "Dube", title: "Weekend bag", status: "bought", paidBy: "Dube", price: 110 });
  setup("Chioma", [surprise, item({ id: "w", for: "Chioma", title: "Bag charm" })]);
  assert.strictEqual(L.visibleToMe(surprise), false);
  assert.deepStrictEqual(ids(L.searchItems("bag")), ["w"]);
  assert.strictEqual(L.exportable(surprise), false);
  surprise.given = true;
  assert.strictEqual(L.visibleToMe(surprise), true);
  assert.deepStrictEqual(ids(L.searchItems("bag")), ["s", "w"]);
  assert.strictEqual(L.exportable(surprise), true);
  S.me = "Emeka"; surprise.given = false;
  assert.strictEqual(L.visibleToMe(surprise), true);
});

test("your own wish hides its progress from you, even once someone has bought it", () => {
  const wish = item({ id: "w", for: "Chioma", status: "bought", paidBy: "Emeka", price: 50 });
  setup("Chioma", [wish]);
  assert.strictEqual(L.progressHidden(wish), true);
  assert.strictEqual(L.exportable(wish), false, "a bought wish would reveal the purchase");
  wish.given = true;
  assert.strictEqual(L.progressHidden(wish), false);
  S.me = "Dube"; wish.given = false;
  assert.strictEqual(L.progressHidden(wish), false);
});

test("you can edit your own wishes, surprises and parents' ideas, but not someone else's wish", () => {
  setup("Emeka");
  assert.strictEqual(L.canEdit(item({ for: "Emeka" })), true);
  assert.strictEqual(L.canEdit(item({ for: "Chioma" })), false, "Chioma's own wish");
  assert.strictEqual(L.canEdit(item({ for: "Chioma", addedBy: "Dube" })), true, "a surprise the siblings share");
  assert.strictEqual(L.canEdit(item({ for: "Mum", addedBy: "Dube" })), true);
  S.readonly = true;
  assert.strictEqual(L.canEdit(item({ for: "Emeka" })), false);
});

test("a joint present shows on both parents' lists and counts half to each budget", () => {
  const joint = item({ id: "j", for: "Parents", addedBy: "Dube", status: "bought", price: 100, paidBy: "Dube" });
  setup("Emeka", [joint]);
  assert.deepStrictEqual(ids(L.shownItems("Mum")), ["j"]);
  assert.deepStrictEqual(ids(L.shownItems("Dad")), ["j"]);
  assert.strictEqual(L.spendFor("Mum").bought, 50);
  assert.strictEqual(L.spendFor("Dad").bought, 50);
  assert.deepStrictEqual(L.cfg().splits.Parents, { Emeka: 37.5, Dube: 37.5, Chioma: 25 }, "the joint split is the average of Mum's and Dad's");
});

test("who owes whom: costs split by the agreed shares, settled in the fewest payments", () => {
  setup("Emeka", [
    item({ for: "Mum", status: "bought", price: 100, paidBy: "Emeka" }),   /* Dube owes 35, Chioma 30 */
    item({ for: "Dad", status: "bought", price: 50, paidBy: "Dube" }),     /* Emeka owes 20, Chioma 10 */
    item({ for: "Dad", status: "claimed", price: 999, claimedBy: "Dube" }) /* not bought: no money moves */
  ]);
  let g = L.ledger();
  assert.deepStrictEqual(Object.fromEntries(Object.entries(g.net).map(([k, v]) => [k, Math.round(v * 100) / 100])), { Emeka: 45, Dube: -5, Chioma: -40 });
  assert.deepStrictEqual(g.transfers.map(t => [t.from, t.to, Math.round(t.amt * 100) / 100]), [["Chioma", "Emeka", 40], ["Dube", "Emeka", 5]]);
  assert.strictEqual(Math.round(Object.values(g.net).reduce((a, b) => a + b, 0) * 100), 0, "debts and credits cancel out");
  S.payments = [{ year: 2026, from: "Chioma", to: "Emeka", amount: 40 }, { year: 2026, from: "Dube", to: "Emeka", amount: 5 }, { year: 2025, from: "Dube", to: "Emeka", amount: 500 }];
  g = L.ledger();
  assert.deepStrictEqual(g.transfers, [], "everyone is square once the payments are recorded; other years don't count");
});

test("budget carry-over: underspend carries in full, overspend comes off, capped at a quarter", t => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2027-03-01T12:00:00") });
  const spend = (who, price) => item({ for: who, year: 2026, status: "bought", price, paidBy: "Emeka" });
  setup("Emeka", [spend("Mum", 120), spend("Dad", 160), spend("Dube", 500)], { year: 2027 });
  assert.deepStrictEqual(L.budgetInfo("Mum"), { base: 150, carry: 30, pending: 0, total: 180 });
  assert.deepStrictEqual(L.budgetInfo("Dad"), { base: 150, carry: -10, pending: 0, total: 140 });
  assert.deepStrictEqual(L.budgetInfo("Dube"), { base: 330, carry: -82.5, pending: 0, total: 247.5 });
  assert.strictEqual(L.overState(155, 150), "slight");
  assert.strictEqual(L.overState(170, 150), "over");
  assert.strictEqual(L.overState(150, 150), "");
});

test("an underspend isn't added to next year's budget until that year starts", t => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-01T12:00:00") });
  setup("Emeka", [item({ for: "Mum", status: "bought", price: 120, paidBy: "Emeka" })], { year: 2027 });
  assert.deepStrictEqual(L.budgetInfo("Mum"), { base: 150, carry: 0, pending: 30, total: 150 });
});

test("top-3 voting: 3, 2 and 1 points; a tie has no top pick; bought gifts drop out", () => {
  const list = ["a", "b", "c"].map(id => item({ id, for: "Dad", title: id }));
  setup("Emeka", list, { picks: [
    { id: "2026_Dad_Emeka", year: 2026, for: "Dad", voter: "Emeka", ids: ["a", "b"] },
    { id: "2026_Dad_Dube", year: 2026, for: "Dad", voter: "Dube", ids: ["b", "a"] }
  ] });
  assert.deepStrictEqual(L.pickScores("Dad").map(s => [s.id, s.pts]), [["a", 5], ["b", 5]]);
  assert.strictEqual(L.topPickId("Dad"), null, "5 points each with one first place each");
  S.picks.push({ id: "2026_Dad_Chioma", year: 2026, for: "Dad", voter: "Chioma", ids: ["b"] });
  assert.strictEqual(L.topPickId("Dad"), "b");
  list[1].status = "bought";
  assert.strictEqual(L.topPickId("Dad"), "a");
  assert.deepStrictEqual(L.myPicks("Dad"), ["a", "b"]);
});

test("a suggested change lists exactly what would be different", () => {
  setup("Chioma");
  const p = { id: "p1", status: "open", by: "Dube", fromYear: 2027, carry: false, approvals: { Dube: true },
    budgets: { Emeka: 330, Dube: 330, Chioma: 330, Mum: 175, Dad: 150 },
    splits: Object.assign({}, CONFIG.history[0].splits, { Dad: { Emeka: 45, Dube: 45, Chioma: 10 } }) };
  S.proposals = [p];
  assert.deepStrictEqual(L.proposalDiff(p), [
    { kind: "budget", who: "Mum", from: 150, to: 175 },
    { kind: "split", who: "Dad", from: [["Emeka", 40], ["Dube", 40], ["Chioma", 20]], to: [["Emeka", 45], ["Dube", 45], ["Chioma", 10]] },
    { kind: "carry", from: true, to: false }
  ]);
  assert.strictEqual(L.needsMyOk(L.openProposal()), true);
  assert.strictEqual(L.inbox()[0].href, "#/money/rules");
  S.me = "Dube";
  assert.strictEqual(L.needsMyOk(L.openProposal()), false);
});

test("the home page to-do list: birthdays coming up, gifts to rate, and nothing about your own surprises", t => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-11-29T10:00:00") });
  setup("Chioma", [
    item({ id: "r", for: "Chioma", addedBy: "Dube", year: 2025, status: "bought", paidBy: "Dube", price: 10, given: true }),
    item({ id: "s", for: "Chioma", addedBy: "Dube", status: "claimed", claimedBy: "Dube" })
  ], { prefs: { Chioma: { birthday: "12-12", profileDone: true }, Dube: { birthday: "04-03" } } });
  const mine = L.inbox();
  assert.deepStrictEqual(mine.map(x => x.k.split("-")[0]), ["rate", "bd"]);
  assert.strictEqual(mine[1].body, "Make sure your wish list is up to date.", "no count of what's been claimed for you");
  S.me = "Emeka";
  assert.match(L.inbox().find(x => x.k.startsWith("bd")).body, /1 gift claimed so far/);
});

test("a sibling's present is revealed by either of the other two, from its day; the recipient is congratulated", t => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-11T10:00:00") });
  const cam = item({ id: "cam", for: "Chioma", addedBy: "Dube", title: "Camera", status: "bought", paidBy: "Dube", price: 95, occasion: "birthday" });
  const bag = item({ id: "bag", for: "Chioma", addedBy: "Dube", title: "Bag", status: "bought", paidBy: "Dube", price: 110, occasion: "christmas" });
  const mug = item({ id: "mug", for: "Mum", title: "Mugs", status: "bought", paidBy: "Dube", price: 38, occasion: "christmas" });
  const prefs = { Chioma: { birthday: "12-12", profileDone: true }, Emeka: { profileDone: true }, Dube: { profileDone: true } };
  setup("Emeka", [cam, bag, mug], { prefs });
  assert.strictEqual(L.canReveal(cam), false, "not before the day"); assert.strictEqual(L.canReveal(mug), true, "a parent's can be marked as given at any time");
  assert.deepStrictEqual(ids(L.waitingFor("Chioma")), ["bag", "cam"]); assert.deepStrictEqual(L.waitingFor("Chioma")[0].id, "cam", "soonest day first"); assert.deepStrictEqual(ids(L.waitingFor("Mum")), ["mug"]);
  S.me = "Chioma"; assert.deepStrictEqual(L.waitingFor("Chioma"), [], "never listed on your own page"); S.me = "Emeka";
  assert.strictEqual(L.occasionText(cam), "Chioma's birthday, 12 December"); assert.strictEqual(L.occasionText(bag), "Christmas 2026");
  t.mock.timers.setTime(new Date("2026-12-12T09:00:00").getTime());
  assert.strictEqual(L.canReveal(cam), true, "from the day itself"); assert.strictEqual(L.canReveal(bag), false);
  assert.deepStrictEqual(L.toMarkGiven(), [], "but nobody is nagged on the day");
  t.mock.timers.setTime(new Date("2026-12-13T09:00:00").getTime());
  assert.deepStrictEqual(ids(L.toMarkGiven()), ["cam"], "Emeka didn't buy it, and is asked all the same");
  const ask = L.inbox().find(x => x.k.startsWith("mg-")); assert.strictEqual(ask.title, "Reveal Camera to Chioma?"); assert.strictEqual(ask.href, "#/item/cam");
  S.me = "Chioma"; assert.strictEqual(L.canReveal(cam), false); assert.deepStrictEqual(L.toMarkGiven(), [], "never the person it's for"); assert.strictEqual(L.visibleToMe(cam), false);
  assert.ok(!L.inbox().some(x => /Camera|present/.test(x.title + x.body)), "and nothing on her home page gives it away");
  Object.assign(cam, { given: true, givenAt: new Date().toISOString(), givenBy: "Emeka" });
  const got = L.inbox()[0]; assert.deepStrictEqual([got.title, got.body, got.href, got.tone], ["Congratulations on your present", "Camera. See it and say how it went down.", "#/item/cam", "gold"]);
  assert.strictEqual(L.canRate(cam), true); assert.strictEqual(L.visibleToMe(cam), true);
  cam.rating = { stars: 5 }; assert.ok(!L.inbox().some(x => x.k.startsWith("got-")), "once it's rated the card goes");
  delete cam.rating; t.mock.timers.setTime(new Date("2027-02-01T09:00:00").getTime()); S.year = 2027;
  assert.deepStrictEqual(L.inbox().map(x => x.k.split("-")[0]), ["rate"], "after a month it's a quieter nudge to rate");
  S.me = "Dube"; S.year = 2026;
  assert.deepStrictEqual(ids(L.toMarkGiven()), ["bag", "mug"], "Christmas presents once Christmas has been: Chioma's, and the one I bought for Mum");
  S.me = "Emeka"; assert.deepStrictEqual(ids(L.toMarkGiven()), ["bag"], "a parent's present waits on whoever bought it");
});

test("what a purchase is for: Christmas, a birthday just gone, or the next one", t => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-11-29T10:00:00") });
  setup("Emeka", [], { prefs: { Chioma: { birthday: "12-12" }, Dube: { birthday: "11-10" }, Dad: { birthday: "03-02" } } });
  const idea = r => item({ for: r, addedBy: "Emeka" });
  assert.deepStrictEqual(L.occOptions("Chioma").map(o => o.v), ["christmas:2026", "birthday:2026"]);
  assert.deepStrictEqual(L.occOptions("Dube").map(o => [o.v, o.l]), [["christmas:2026", "Christmas 2026"], ["birthday:2026", "Dube's birthday (10 November 2026, just gone)"], ["birthday:2027", "Dube's birthday (10 November 2027)"]]);
  assert.deepStrictEqual(L.occOptions("Mum").map(o => o.v), ["christmas:2026"], "no birthday saved");
  assert.strictEqual(L.occDefault(idea("Chioma")), "birthday:2026", "a birthday within the month, and before Christmas");
  assert.strictEqual(L.occDefault(idea("Dad")), "christmas:2026"); assert.strictEqual(L.occDefault(idea("Dube")), "christmas:2026", "nineteen days gone is past the fortnight for a late present");
  assert.strictEqual(L.occDefault(item({ for: "Dad", status: "bought", occasion: "birthday", year: 2027 })), "birthday:2027");
  assert.strictEqual(L.occDefault(item({ for: "Dad", status: "bought", year: 2025 })), "christmas:2025", "an older purchase with no occasion keeps its own year, so saving it again doesn't move it");
  assert.deepStrictEqual(L.parseOcc("birthday:2027"), { occasion: "birthday", year: 2027 }); assert.deepStrictEqual(L.parseOcc("", 2025), { occasion: "christmas", year: 2025 });
  assert.strictEqual(L.occasionText(item({ for: "Dad", status: "bought", occasion: "birthday", year: 2027 })), "Dad's birthday, 2 March 2027");
});

test("a shop link fills gaps only: a missing photo or price, never what someone typed or what was paid", () => {
  const page = { title: "Shop's name for it", price: 32.499, image: "https://shop.example/a.jpg" };
  assert.deepStrictEqual(L.fillFromPreview(item({ for: "Mum" }), page), { image: "https://shop.example/a.jpg", price: 32.5 });
  assert.deepStrictEqual(L.fillFromPreview(item({ for: "Mum", price: 10 }), page), { image: "https://shop.example/a.jpg" }, "a price someone entered stays");
  assert.deepStrictEqual(L.fillFromPreview(item({ for: "Mum", image: "https://x.example/mine.jpg" }), page), { price: 32.5 }, "so does their photo");
  assert.deepStrictEqual(L.fillFromPreview(item({ for: "Mum", status: "bought", price: 0 }), page), { image: "https://shop.example/a.jpg" }, "a bought gift's price is what was paid");
  assert.strictEqual(L.fillFromPreview(item({ for: "Mum", price: 10, image: "https://x.example/mine.jpg" }), page), null);
  assert.strictEqual(L.fillFromPreview(item({ for: "Mum" }), { title: "Nothing useful", price: null, image: "javascript:alert(1)" }), null, "and only a real web address is saved as a photo");
  assert.deepStrictEqual(L.missingFromLink(item({ for: "Mum", price: 10, image: "https://x.example/mine.jpg" })), []);
});

test("duplicates are spotted by their significant words", () => {
  assert.ok(L.similar("Brass desk lamp", "Desk lamp, brass finish"));
  assert.ok(!L.similar("Wool jumper", "Silk scarf"));
});
