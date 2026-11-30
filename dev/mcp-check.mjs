/* Talks to Ribbon's MCP handler with the official SDK client over real HTTP, the way Claude would.
   The SDK isn't a dependency of this repo, so install it for the run:
     npm install --no-save @modelcontextprotocol/sdk && node dev/mcp-check.mjs */
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
const require = createRequire(import.meta.url);
const root = process.argv[2] || new URL("..", import.meta.url).pathname.replace(/\/$/, "");
const MCP = require(root + "/functions/mcp.js"), K = require(root + "/functions/keys.js");

const KEY = K.newKey(), added = [];
const item = o => Object.assign({ year: 2026, status: "idea", addedBy: o.for, price: 10 }, o);
const WORLD = { items: [item({ id: "w", for: "Chioma", title: "Film camera" }), item({ id: "s", for: "Chioma", title: "Weekend bag", addedBy: "Dube" })], prefs: { Chioma: { birthday: "12-12", favs: { colours: "Cream" } } }, config: { budgets: { Chioma: 330 }, splits: {} } };
/* The same request handling as functions/index.js, minus Firestore. */
const server = createServer(async (req, res) => {
  const send = (status, body, headers = {}) => { res.writeHead(status, Object.assign({ "content-type": "application/json", "access-control-allow-origin": "*" }, headers)); res.end(body === null ? undefined : JSON.stringify(body)); };
  if (req.method !== "POST") return send(405, { jsonrpc: "2.0", id: null, error: { code: -32000, message: "Use POST." } }, { allow: "POST, OPTIONS" });
  const key = K.keyFromRequest(req.headers, req.url);
  if (key !== KEY) return send(401, { jsonrpc: "2.0", id: null, error: { code: -32001, message: "bad key" } }, { "www-authenticate": 'Bearer realm="Ribbon"' });
  let raw = ""; for await (const c of req) raw += c;
  let body; try { body = JSON.parse(raw); } catch (e) { body = undefined; }
  const out = await MCP.handlePost(body, { viewer: "Emeka", today: { y: 2026, m: 11, d: 29 }, world: async () => WORLD, addItem: async it => { added.push(it); return "id" + added.length; } });
  send(out.status, out.body);
});
await new Promise(ok => server.listen(4291, ok));

async function connect(url, opts) { const c = new Client({ name: "ribbon-check", version: "1.0.0" }); await c.connect(new StreamableHTTPClientTransport(new URL(url), opts)); return c; }
const viaPath = await connect(`http://localhost:4291/mcp/k/${KEY}`);
console.log("connected with the key in the address; server:", JSON.stringify(viaPath.getServerVersion()), "protocol ok");
console.log("instructions start:", (viaPath.getInstructions() || "").slice(0, 60) + "…");
const tools = (await viaPath.listTools()).tools;
console.log("tools:", tools.map(t => t.name).join(", "));
const brief = await viaPath.callTool({ name: "get_gift_brief", arguments: { person: "Chioma" } });
console.log("brief gifts:", brief.structuredContent.gifts.map(g => `${g.title} (${g.list})`).join("; "), "| isError:", brief.isError);
const add = await viaPath.callTool({ name: "add_gift_idea", arguments: { person: "Chioma", title: "Linen throw", price_gbp: 59, link: "https://example.com/throw" } });
console.log("add:", add.content[0].text, "| stored:", added.length, added[0].addedBy, added[0].via);
const bad = await viaPath.callTool({ name: "add_gift_idea", arguments: { person: "Chioma", title: "Weekend bag" } });
console.log("duplicate → isError:", bad.isError, "|", bad.content[0].text.slice(0, 50));
await viaPath.close();
const viaHeader = await connect("http://localhost:4291/mcp", { requestInit: { headers: { Authorization: "Bearer " + KEY } } });
console.log("connected with a Bearer header:", (await viaHeader.listTools()).tools.length, "tools");
await viaHeader.close();
try { await connect("http://localhost:4291/mcp/k/rbn_" + "x".repeat(43)); console.log("WRONG: connected with a bad key"); process.exitCode = 1; } catch (e) { console.log("bad key rejected:", String(e.message).slice(0, 70)); }
server.close();
