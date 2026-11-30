/* Keys (the Chrome extension and Claude) must see exactly what their owner sees in the app, and no more. */
const test = require("node:test");
const assert = require("node:assert");
const path = require("node:path");
const A = require("../functions/access");
const K = require("../functions/keys");
const MCP = require("../functions/mcp");

const today = { y: 2026, m: 11, d: 29 };
const item = o => Object.assign({ year: 2026, status: "idea", title: "Thing", addedBy: o.for, price: 10 }, o);
const ITEMS = [
  item({ id: "wish", for: "Chioma", title: "Film camera", mostWanted: true }),
  item({ id: "wish-bought", for: "Chioma", title: "Yoga mat", status: "bought", paidBy: "Emeka", price: 48 }),
  item({ id: "surprise", for: "Chioma", title: "Weekend bag", addedBy: "Dube", status: "claimed", claimedBy: "Dube", price: 110 }),
  item({ id: "surprise-bought", for: "Chioma", title: "Ceramic vase", addedBy: "Emeka", status: "bought", paidBy: "Emeka", price: 42 }),
  item({ id: "removed", for: "Chioma", title: "Old wish", hiddenByOwner: true, status: "claimed", claimedBy: "Dube" }),
  item({ id: "given", for: "Chioma", title: "Headphones", addedBy: "Dube", year: 2025, status: "bought", paidBy: "Dube", given: true, rating: { stars: 5, tags: ["Loved it"] } }),
  item({ id: "mum", for: "Mum", title: "Silk scarf", addedBy: "Chioma", status: "claimed", claimedBy: "Chioma", price: 65 }),
  item({ id: "joint", for: "Parents", title: "Theatre tickets", addedBy: "Dube", status: "bought", paidBy: "Dube", price: 100 }),
  item({ id: "old", for: "Dad", title: "Chess set", year: 2025, addedBy: "Emeka" })
];
const WORLD = { items: ITEMS, prefs: { Chioma: { birthday: "12-12", sizes: { tops: "S" }, favs: { colours: "Cream" }, dislikes: "Orange" }, Mum: { birthday: "06-26" } },
  config: { history: [{ fromYear: 0, carry: true, budgets: { Emeka: 330, Dube: 330, Chioma: 330, Mum: 150, Dad: 150 }, splits: {} }] } };
const all = o => JSON.stringify(o);

test("a key shows its owner their own wishes with no progress, and none of their surprises", () => {
  const mine = A.giftsFor("Chioma", ITEMS, "Chioma", 2026);
  assert.deepStrictEqual(mine.map(g => g.id).sort(), ["wish", "wish-bought"]);
  for (const g of mine) { assert.strictEqual(g.status, undefined); assert.strictEqual(g.bought_by, undefined); assert.strictEqual(g.claimed_by, undefined); assert.strictEqual(g.list, "your wish list"); }
  const brief = A.brief("Chioma", WORLD, "Chioma", today);
  assert.doesNotMatch(all(brief), /Weekend bag|Ceramic vase|Old wish|spent/);
  for (const g of brief.gifts) assert.deepStrictEqual(Object.keys(g).filter(k => /status|_by|rating/.test(k)), [], "nothing about who is getting her wishes");
  assert.deepStrictEqual(brief.budget_gbp, { allowance: 330 }, "the spend would reveal what has been bought");
  assert.deepStrictEqual(brief.past_gifts.map(g => g.id), ["given"], "what has been handed over is no longer a secret");
  assert.deepStrictEqual(A.search("Chioma", ITEMS, "a").length, 0, "too short");
  assert.deepStrictEqual(A.search("Chioma", ITEMS, "bag").map(g => g.id), []);
  assert.deepStrictEqual(A.search("Chioma", ITEMS, "headphones").map(g => g.id), ["given"]);
});

test("the same lists through a sibling's key include the surprises and who is getting what", () => {
  const brief = A.brief("Emeka", WORLD, "Chioma", today);
  assert.deepStrictEqual(brief.gifts.map(g => [g.id, g.list, g.status]), [["wish", "wish list", "idea"], ["wish-bought", "wish list", "bought"], ["surprise", "surprise", "claimed"], ["surprise-bought", "surprise", "bought"], ["removed", "surprise", "claimed"]]);
  assert.deepStrictEqual(brief.budget_gbp, { total: 330, spent: 90, left: 240 });
  assert.deepStrictEqual(brief.profile, { sizes: { tops: "S" }, likes: { colours: "Cream" }, not_keen_on: "Orange" });
  assert.deepStrictEqual(brief.birthday, { month: 12, day: 12, days_away: 13 });
  assert.strictEqual(brief.past_gifts[0].rating.stars, 5);
});

test("parents' lists include joint presents and ideas carried over from earlier years", () => {
  assert.deepStrictEqual(A.giftsFor("Emeka", ITEMS, "Mum", 2026).map(g => g.id), ["mum", "joint"]);
  assert.deepStrictEqual(A.giftsFor("Emeka", ITEMS, "Dad", 2026).map(g => g.id), ["joint", "old"]);
  assert.strictEqual(A.brief("Emeka", WORLD, "Mum", today).budget_gbp.spent, 50, "a joint present counts half");
  const everyone = A.people("Chioma", WORLD, today);
  assert.deepStrictEqual(everyone.map(p => [p.name, p.relation]), [["Emeka", "sibling"], ["Dube", "sibling"], ["Chioma", "you"], ["Mum", "parent"], ["Dad", "parent"]]);
  assert.strictEqual(everyone[2].ideas_on_list, 2, "her own count covers only what she can see");
});

test("the key's view matches the app's own rules for every person and every gift", async () => {
  const web = path.join(__dirname, "..", "web", "js");
  const { S } = await import(path.join(web, "state.js")); const L = await import(path.join(web, "logic.js"));
  Object.assign(S, { year: 2026, items: ITEMS, config: WORLD.config, prefs: WORLD.prefs, payments: [], picks: [], proposals: [] });
  for (const me of ["Emeka", "Dube", "Chioma"]) {
    S.me = me;
    for (const i of ITEMS) assert.strictEqual(A.canSee(me, i), L.visibleToMe(i), `${me} / ${i.id}`);
    for (const r of ["Emeka", "Dube", "Chioma", "Mum", "Dad"]) {
      const app = L.shownItems(r).filter(i => !(L.hiddenFor(r) && L.isGiven(i))).map(i => i.id).sort();
      assert.deepStrictEqual(A.giftsFor(me, ITEMS, r, 2026).map(g => g.id).sort(), app, `${me} looking at ${r}`);
      assert.strictEqual(A.budgetFor(WORLD.config, ITEMS, r, 2026, today), L.budgetInfo(r).total, `budget for ${r}`);
    }
  }
});

test("adding an idea: validated, attributed to the key's owner, and filed in the right place", () => {
  const now = new Date("2026-11-29T10:00:00Z");
  const a = A.newItem("Emeka", { for: "chioma", title: "  Brass   desk lamp ", price_gbp: "65", link: "https://made.com/lamp", image_url: "https://made.com/lamp.jpg", note: "x".repeat(300), most_wanted: true, via: "extension" }, now);
  assert.deepStrictEqual({ for: a.for, title: a.title, price: a.price, addedBy: a.addedBy, status: a.status, mostWanted: a.mostWanted, via: a.via, noteLen: a.note.length }, { for: "Chioma", title: "Brass desk lamp", price: 65, addedBy: "Emeka", status: "idea", mostWanted: false, via: "extension", noteLen: 200 });
  assert.strictEqual(A.whereItWent("Emeka", a), "the surprises for Chioma, hidden from Chioma");
  assert.strictEqual(A.whereItWent("Emeka", A.newItem("Emeka", { for: "me", title: "Backpack" })), "your own wish list, where everyone can see it");
  assert.strictEqual(A.newItem("Emeka", { for: "Mum & Dad", title: "Hamper" }).for, "Parents");
  assert.throws(() => A.newItem("Emeka", { for: "Grandma", title: "Scarf" }), /Who is it for/);
  assert.throws(() => A.newItem("Emeka", { for: "Mum", title: " " }), /name/);
  assert.throws(() => A.newItem("Emeka", { for: "Mum", title: "Scarf", link: "javascript:alert(1)" }), /link/);
  assert.throws(() => A.newItem("Emeka", { for: "Mum", title: "Scarf", price_gbp: -5 }), /price/);
  assert.strictEqual(A.newItem("Emeka", { for: "Mum", title: "Scarf", image_url: "data:image/png;base64,AAAA" }).image, "", "only web addresses are kept as photos");
});

test("duplicates are caught without revealing a hidden surprise", () => {
  const bag = A.newItem("Chioma", { for: "me", title: "Leather weekend bag" });
  assert.strictEqual(A.duplicateOf("Chioma", ITEMS, bag, 2026), null, "Chioma can't learn that a bag is already planned for her");
  assert.strictEqual(A.duplicateOf("Emeka", ITEMS, A.newItem("Emeka", { for: "Chioma", title: "Weekend bag, tan" }), 2026).id, "surprise");
});

test("keys: random, recognisable, stored only as a hash, read from the header or the path", () => {
  const k = K.newKey();
  assert.ok(K.looksLikeKey(k)); assert.notStrictEqual(k, K.newKey());
  assert.match(K.hashKey(k), /^[0-9a-f]{64}$/); assert.ok(!K.hashKey(k).includes(k.slice(4)));
  assert.strictEqual(K.keyFromRequest({ authorization: "Bearer " + k }, "/"), k);
  assert.strictEqual(K.keyFromRequest({}, "/k/" + k), k);
  assert.strictEqual(K.keyFromRequest({ authorization: "Bearer nope" }, "/k/short"), "");
  assert.strictEqual(K.cleanLabel("<b>Chrome</b> extension"), "bChromeb extension");
});

function ctxFor(viewer) { const added = []; return { added, viewer, today, world: async () => WORLD, addItem: async it => { added.push(it); return "new1"; } }; }
const rpc = (method, params, id = 1) => ({ jsonrpc: "2.0", id, method, params });
const call = async (ctx, name, args) => (await MCP.handleMessage(rpc("tools/call", { name, arguments: args }), ctx)).result;

test("MCP: handshake, tool list and the shape of a reply", async () => {
  const ctx = ctxFor("Emeka");
  const init = await MCP.handlePost(rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } }), ctx);
  assert.strictEqual(init.status, 200); assert.strictEqual(init.body.result.protocolVersion, "2025-06-18"); assert.strictEqual(init.body.result.serverInfo.name, "ribbon"); assert.ok(init.body.result.capabilities.tools);
  assert.strictEqual((await MCP.handleMessage(rpc("initialize", { protocolVersion: "1999-01-01" }), ctx)).result.protocolVersion, "2025-06-18", "an unknown version gets one we support");
  assert.deepStrictEqual(await MCP.handlePost({ jsonrpc: "2.0", method: "notifications/initialized" }, ctx), { status: 202, body: null });
  const tools = (await MCP.handleMessage(rpc("tools/list"), ctx)).result.tools;
  assert.deepStrictEqual(tools.map(t => t.name), ["list_people", "get_gift_brief", "search_gifts", "add_gift_idea"]);
  for (const t of tools) { assert.strictEqual(t.inputSchema.type, "object"); assert.ok(t.description.length > 40); assert.strictEqual(t.run, undefined); }
  assert.strictEqual((await MCP.handleMessage(rpc("nope"), ctx)).error.code, -32601);
  assert.strictEqual((await MCP.handlePost("not json", ctx)).status, 400);
  const batch = await MCP.handlePost([rpc("ping", {}, 7), { jsonrpc: "2.0", method: "notifications/initialized" }], ctx);
  assert.deepStrictEqual(batch.body, [{ jsonrpc: "2.0", id: 7, result: {} }]);
});

test("MCP: tools answer as the key's owner, so Claude can't see their surprises either", async () => {
  const hers = await call(ctxFor("Chioma"), "get_gift_brief", { person: "Chioma" });
  assert.strictEqual(hers.isError, false); assert.doesNotMatch(hers.content[0].text, /Weekend bag|Ceramic vase/);
  const his = await call(ctxFor("Emeka"), "get_gift_brief", { person: "chioma" });
  assert.match(his.content[0].text, /Weekend bag/); assert.strictEqual(his.structuredContent.person, "Chioma");
  assert.strictEqual((await call(ctxFor("Chioma"), "search_gifts", { query: "vase" })).structuredContent.results.length, 0);
  assert.strictEqual((await call(ctxFor("Emeka"), "list_people", {})).structuredContent.you, "Emeka");
});

test("quick answers reach Claude only where the key's owner has answered the same question", async () => {
  const ans = (q, by, answer, weight = "") => ({ q, by, pick: 0, text: q + "?", answer, weight });
  const world = Object.assign({}, WORLD, { answers: [ans("Clothes", "Chioma", "Only ones I've picked", "lot"), ans("Plants", "Chioma", "More please"), ans("Clothes", "Emeka", "Yes"), { q: "Tech", by: "Chioma" }] });
  const his = A.brief("Emeka", world, "Chioma", today);
  assert.deepStrictEqual(his.quick_answers, [{ question: "Clothes?", answer: "Only ones I've picked", matters: "a lot" }]);
  assert.match(his.quick_answers_locked, /^1 more, shown once Emeka answers/); assert.doesNotMatch(all(his), /More please/);
  const hers = A.brief("Chioma", world, "Chioma", today);
  assert.strictEqual(hers.quick_answers.length, 2); assert.strictEqual(hers.quick_answers_locked, undefined);
  const dubes = A.brief("Dube", world, "Chioma", today);
  assert.deepStrictEqual(dubes.quick_answers, []); assert.match(dubes.quick_answers_locked, /^2 more/);
  assert.strictEqual(A.brief("Emeka", world, "Mum", today).quick_answers, undefined, "parents aren't asked");
  assert.deepStrictEqual(A.brief("Emeka", WORLD, "Chioma", today).quick_answers, [], "a world with no answers still gives a brief");
});

test("MCP: saving an idea, and errors the model can act on", async () => {
  const ctx = ctxFor("Emeka");
  const ok = await call(ctx, "add_gift_idea", { person: "Chioma", title: "Linen throw", price_gbp: 59, link: "https://example.com/throw" });
  assert.deepStrictEqual(ok.structuredContent, { saved: true, id: "new1", title: "Linen throw", where: "the surprises for Chioma, hidden from Chioma" });
  assert.deepStrictEqual({ for: ctx.added[0].for, addedBy: ctx.added[0].addedBy, year: ctx.added[0].year, via: ctx.added[0].via }, { for: "Chioma", addedBy: "Emeka", year: 2026, via: "claude" });
  const dup = await call(ctx, "add_gift_idea", { person: "Chioma", title: "Weekend bag" });
  assert.strictEqual(dup.isError, true); assert.match(dup.content[0].text, /already on that list/); assert.strictEqual(ctx.added.length, 1);
  assert.strictEqual((await call(ctx, "add_gift_idea", { person: "Chioma", title: "Weekend bag", allow_duplicate: true })).isError, false);
  assert.strictEqual((await call(ctx, "get_gift_brief", { person: "Nobody" })).isError, true);
  assert.strictEqual((await MCP.handleMessage(rpc("tools/call", { name: "delete_everything" }), ctx)).error.code, -32602);
});
