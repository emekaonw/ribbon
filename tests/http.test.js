/* The key, API and MCP endpoints as wired up in functions/index.js, run against a stand-in database.
   Needs the functions' own dependencies (cd functions && npm install); skipped if they aren't there. */
const test = require("node:test");
const assert = require("node:assert");
const path = require("node:path");
const fdir = path.join(__dirname, "..", "functions");

let installed = true;
try { require.resolve("firebase-admin", { paths: [fdir] }); require.resolve("firebase-functions/v2/https", { paths: [fdir] }); } catch (e) { installed = false; }

/* Just enough of Firestore for these functions: documents, equality queries, add, and transactions. */
function fakeDb(data) {
  const col = n => data[n] || (data[n] = {});
  const ref = (c, id) => ({ id, get: async () => ({ id, exists: col(c)[id] !== undefined, data: () => col(c)[id] }), set: async v => { col(c)[id] = v; }, update: async v => { Object.assign(col(c)[id], v); }, delete: async () => { delete col(c)[id]; } });
  const query = (c, filters) => ({ where: (f, op, v) => query(c, filters.concat([[f, v]])), get: async () => { const docs = Object.entries(col(c)).filter(([, d]) => filters.every(([f, v]) => d[f] === v)).map(([id, d]) => ({ id, data: () => d, ref: ref(c, id) })); return { docs, size: docs.length }; } });
  return { doc: p => ref(...p.split("/")), collection: c => Object.assign(query(c, []), { doc: id => ref(c, id), add: async v => { const id = "new" + (Object.keys(col(c)).length + 1); col(c)[id] = v; return { id }; } }), runTransaction: async fn => fn({ get: r => r.get(), set: (r, v) => r.set(v) }) };
}
const item = o => Object.assign({ year: new Date().getFullYear(), status: "idea", addedBy: o.for, price: 10 }, o);
const DATA = {
  members: { u1: { name: "Emeka" }, u2: { name: "Chioma" } },
  items: { w: item({ for: "Chioma", title: "Film camera" }), s: item({ for: "Chioma", title: "Leather weekend bag", addedBy: "Dube", status: "claimed", claimedBy: "Dube" }) },
  prefs: { Chioma: { birthday: "12-12" } }, config: { main: { budgets: { Chioma: 330 }, splits: {} } }
};
let F;
function load() {
  if (F) return F;
  const stub = { initializeApp() {}, firestore: () => fakeDb(DATA), messaging: () => ({}) };
  const file = require.resolve("firebase-admin", { paths: [fdir] });
  require.cache[file] = { id: file, filename: file, loaded: true, exports: stub };
  return (F = require(path.join(fdir, "index.js")));
}
/* Calls an HTTP function the way the platform would and resolves with what it sent back. */
function http(fn, { method = "GET", path: p = "/", headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const out = { status: 200, headers: {}, body: undefined };
    const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
    const req = { method, path: p, url: p, originalUrl: p, headers: lower, body, query: {}, get: h => lower[h.toLowerCase()], header: h => lower[h.toLowerCase()], on() {} };
    const res = {
      status(c) { out.status = c; return res; }, set(k, v) { if (typeof k === "object") Object.entries(k).forEach(([a, b]) => { out.headers[a.toLowerCase()] = b; }); else out.headers[k.toLowerCase()] = v; return res; },
      setHeader(k, v) { out.headers[k.toLowerCase()] = v; }, getHeader: k => out.headers[k.toLowerCase()], on() {}, once() {}, emit() {},
      json(b) { out.body = b; resolve(out); }, send(b) { out.body = b; resolve(out); }, end() { resolve(out); }
    };
    Promise.resolve(fn(req, res)).catch(reject);
  });
}
const rpc = (method, params) => ({ jsonrpc: "2.0", id: 1, method, params });
const opts = { skip: installed ? false : "functions dependencies aren't installed" };
const keys = {};

test("creating a key: members only, returned once, stored as a hash", opts, async () => {
  const f = load();
  await assert.rejects(f.createToken.run({ auth: { uid: "stranger" }, data: {} }), /Members only/);
  for (const [uid, who] of [["u1", "Emeka"], ["u2", "Chioma"]]) { const r = await f.createToken.run({ auth: { uid }, data: { label: "Chrome extension" } }); keys[who] = r.token; assert.match(r.token, /^rbn_/); }
  const stored = Object.entries(DATA.accessTokens);
  assert.strictEqual(stored.length, 2);
  assert.doesNotMatch(JSON.stringify(DATA.accessTokens), /rbn_/, "the key itself is never stored");
  assert.deepStrictEqual(Object.keys(stored[0][1]).sort(), ["createdAt", "label", "lastUsedAt", "name", "uid"]);
});

test("the extension's API: who am I, add an idea, refuse a duplicate, refuse a bad key", opts, async () => {
  const f = load(), auth = { Authorization: "Bearer " + keys.Emeka };
  assert.strictEqual((await http(f.api, { path: "/me" })).status, 401);
  assert.strictEqual((await http(f.api, { path: "/me", headers: { Authorization: "Bearer rbn_" + "x".repeat(43) } })).status, 401);
  const pre = await http(f.api, { method: "OPTIONS", path: "/items" });
  assert.strictEqual(pre.status, 204); assert.strictEqual(pre.headers["access-control-allow-origin"], "*"); assert.match(pre.headers["access-control-allow-headers"], /Authorization/);
  const me = await http(f.api, { path: "/me", headers: auth });
  assert.strictEqual(me.body.name, "Emeka"); assert.deepStrictEqual(me.body.people.map(p => [p.id, p.name, p.surprise]).slice(0, 3), [["Emeka", "Me", false], ["Dube", "Dube", true], ["Chioma", "Chioma", true]]);
  const add = await http(f.api, { method: "POST", path: "/items", headers: auth, body: { for: "Chioma", title: "Brass desk lamp", price: 65, link: "https://made.com/lamp", image: "https://made.com/lamp.jpg" } });
  assert.strictEqual(add.status, 201); assert.strictEqual(add.body.where, "the surprises for Chioma, hidden from Chioma");
  const saved = DATA.items[add.body.id];
  assert.deepStrictEqual({ for: saved.for, addedBy: saved.addedBy, via: saved.via, status: saved.status, year: saved.year, price: saved.price }, { for: "Chioma", addedBy: "Emeka", via: "extension", status: "idea", year: new Date().getFullYear(), price: 65 });
  const dup = await http(f.api, { method: "POST", path: "/items", headers: auth, body: { for: "Chioma", title: "Weekend bag" } });
  assert.strictEqual(dup.status, 409); assert.strictEqual(dup.body.duplicate, true);
  assert.strictEqual((await http(f.api, { method: "POST", path: "/items", headers: auth, body: { for: "Chioma", title: "" } })).status, 400);
  assert.strictEqual((await http(f.api, { path: "/nothing", headers: auth })).status, 404);
  assert.ok(DATA.accessTokens[Object.keys(DATA.accessTokens)[0]].lastUsedAt, "last used is recorded");
});

test("the MCP endpoint: key in the address or the header, POST only, answers as the key's owner", opts, async () => {
  const f = load();
  const init = await http(f.mcp, { method: "POST", path: "/k/" + keys.Emeka, headers: { "content-type": "application/json" }, body: rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } }) });
  assert.strictEqual(init.status, 200); assert.strictEqual(init.body.result.serverInfo.name, "ribbon");
  assert.strictEqual((await http(f.mcp, { method: "POST", path: "/", headers: { Authorization: "Bearer " + keys.Emeka }, body: { jsonrpc: "2.0", method: "notifications/initialized" } })).status, 202);
  const get = await http(f.mcp, { method: "GET", path: "/k/" + keys.Emeka }); assert.strictEqual(get.status, 405); assert.match(get.headers.allow, /POST/);
  const none = await http(f.mcp, { method: "POST", path: "/", body: rpc("tools/list") }); assert.strictEqual(none.status, 401); assert.match(none.headers["www-authenticate"], /Bearer/);
  const brief = who => http(f.mcp, { method: "POST", path: "/k/" + keys[who], body: JSON.stringify(rpc("tools/call", { name: "get_gift_brief", arguments: { person: "Chioma" } })) }).then(r => r.body.result.content[0].text);
  assert.match(await brief("Emeka"), /Leather weekend bag/);
  assert.doesNotMatch(await brief("Chioma"), /weekend bag|Brass desk lamp|Dube/i, "Chioma's own key can't see what's planned for her");
});

test("a key stops working when it's revoked, or when its owner is no longer a member", opts, async () => {
  const f = load(), K = require(path.join(fdir, "keys.js"));
  delete DATA.accessTokens[K.hashKey(keys.Emeka)];
  assert.strictEqual((await http(f.api, { path: "/me", headers: { Authorization: "Bearer " + keys.Emeka } })).status, 401);
  delete DATA.members.u2;
  assert.strictEqual((await http(f.mcp, { method: "POST", path: "/k/" + keys.Chioma, body: rpc("tools/list") })).status, 401);
});
