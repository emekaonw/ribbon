/* Ribbon as an MCP server: lets Claude (or any MCP client) read the family's lists and save gift ideas.
   This file is the protocol and the tools only. It is handed a `ctx` by index.js:
     { viewer, today, world(): Promise<{items, prefs, config, answers}>, addItem(body): Promise<id> }
   Transport: Streamable HTTP, stateless, plain JSON responses (no SSE stream is offered). */
const A = require("./access");
const { RECIPS } = require("./lib");

const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const SERVER = { name: "ribbon", title: "Ribbon", version: "1.0.0" };
const INSTRUCTIONS = `Ribbon is a family's gift planner: wish lists, surprise ideas, budgets and past gifts with ratings.
To recommend a present, call get_gift_brief for the person first. It returns their sizes, likes and dislikes, budget left, what is already on their list, and how past gifts were rated. Lean towards what scored 4-5 stars, avoid what scored 1-2 and anything under "not_keen_on", and don't repeat what is already listed or already given.
Suggest specific, buyable things. Prices are in GBP and the family shops in the UK. When the user likes an idea, save it with add_gift_idea, with a real product link, the price and an image if you have them.
You act as one family member and see only what they may see: their own surprises are hidden from you too. Never guess at or speculate about what others are planning for the user.`;

const person = { type: "string", enum: RECIPS, description: "Whose list. One of the family members." };
const TOOLS = [
  { name: "list_people", title: "List the family",
    description: "Everyone gifts are bought for, with birthdays and how many ideas are on each list. Start here if you don't know who the user means.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false }, annotations: { readOnlyHint: true },
    run: async (ctx) => ({ you: ctx.viewer, year: ctx.today.y, people: A.people(ctx.viewer, await ctx.world(), ctx.today) }) },
  { name: "get_gift_brief", title: "Get a gift brief",
    description: "Everything needed to choose a present for one person: sizes, likes and dislikes, their quick answers about taste (with how much each matters to them), birthday, budget left this year, the ideas already on their list (and who is getting what), and past gifts with how they were rated. Call this before recommending anything.",
    inputSchema: { type: "object", properties: { person }, required: ["person"], additionalProperties: false }, annotations: { readOnlyHint: true },
    run: async (ctx, a) => A.brief(ctx.viewer, await ctx.world(), needPerson(a.person), ctx.today) },
  { name: "search_gifts", title: "Search every list",
    description: "Find ideas and past gifts by words in their name, notes or link, across everyone's lists and all years.",
    inputSchema: { type: "object", properties: { query: { type: "string", description: "At least two characters, e.g. \"perfume\" or \"johnlewis\"." } }, required: ["query"], additionalProperties: false }, annotations: { readOnlyHint: true },
    run: async (ctx, a) => ({ results: A.search(ctx.viewer, (await ctx.world()).items, a.query) }) },
  { name: "add_gift_idea", title: "Save a gift idea",
    description: "Save an idea to someone's list in Ribbon. For a sibling it is saved as a surprise they cannot see; for a parent it goes on their shared list; for the user it goes on their own wish list. Only call this once the user has said they want it saved. Include a link to the exact product when you have one.",
    inputSchema: { type: "object", properties: {
      person: { type: "string", enum: A.TARGETS, description: "Who it's for. \"Parents\" means one joint present for Mum and Dad." },
      title: { type: "string", description: "Short product or experience name, e.g. \"Brass desk lamp\"." },
      price_gbp: { type: "number", description: "Price in pounds, if known." },
      link: { type: "string", description: "https link to the product page." },
      image_url: { type: "string", description: "https link to a product photo." },
      note: { type: "string", description: "Size, colour, or one line on why it suits them. 200 characters at most." },
      allow_duplicate: { type: "boolean", description: "Save even if something very similar is already on the list." }
    }, required: ["person", "title"], additionalProperties: false }, annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    run: async (ctx, a) => {
      const item = A.newItem(ctx.viewer, { for: a.person, title: a.title, price_gbp: a.price_gbp, link: a.link, image_url: a.image_url, note: a.note, via: "claude" });
      item.year = ctx.today.y;
      const dup = a.allow_duplicate ? null : A.duplicateOf(ctx.viewer, (await ctx.world()).items, item, ctx.today.y);
      if (dup) throw new Error(`This looks like "${dup.title}", which is already on that list. Call again with allow_duplicate: true to save it anyway.`);
      const id = await ctx.addItem(item);
      return { saved: true, id, title: item.title, where: A.whereItWent(ctx.viewer, item) };
    } }
];
function needPerson(p) { const r = RECIPS.find(x => x.toLowerCase() === String(p || "").toLowerCase()); if (!r) throw new Error(`Unknown person. Use one of: ${RECIPS.join(", ")}.`); return r; }

const rpcError = (id, code, message) => ({ jsonrpc: "2.0", id: id === undefined ? null : id, error: { code, message } });
/* One JSON-RPC message in, one response out (or null for a notification, which gets no reply). */
async function handleMessage(msg, ctx) {
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") return msg && msg.method === undefined && msg.id !== undefined && (msg.result !== undefined || msg.error !== undefined) ? null : rpcError(msg && msg.id, -32600, "Invalid request");
  const { id, method, params = {} } = msg;
  if (id === undefined) return null;
  const ok = result => ({ jsonrpc: "2.0", id, result });
  if (method === "initialize") return ok({ protocolVersion: VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : "2025-06-18", capabilities: { tools: { listChanged: false } }, serverInfo: SERVER, instructions: INSTRUCTIONS });
  if (method === "ping") return ok({});
  if (method === "tools/list") return ok({ tools: TOOLS.map(({ run, ...t }) => t) });
  if (method === "tools/call") {
    const tool = TOOLS.find(t => t.name === params.name);
    if (!tool) return rpcError(id, -32602, "Unknown tool: " + params.name);
    try { const out = await tool.run(ctx, params.arguments || {}); return ok({ content: [{ type: "text", text: JSON.stringify(out) }], structuredContent: out, isError: false }); }
    catch (e) { if (e && e.internal) throw e; return ok({ content: [{ type: "text", text: (e && e.message) || "That didn't work." }], isError: true }); }   /* tool errors go back to the model, so it can correct itself */
  }
  if (method === "resources/list") return ok({ resources: [] });
  if (method === "prompts/list") return ok({ prompts: [] });
  return rpcError(id, -32601, "Method not found: " + method);
}
/* A whole POST body: a single message, or (older clients) a batch. Returns { status, body }. */
async function handlePost(body, ctx) {
  if (body === undefined || body === null || typeof body !== "object") return { status: 400, body: rpcError(null, -32700, "Parse error") };
  if (Array.isArray(body)) { const out = (await Promise.all(body.map(m => handleMessage(m, ctx)))).filter(Boolean); return out.length ? { status: 200, body: out } : { status: 202, body: null }; }
  const out = await handleMessage(body, ctx);
  return out ? { status: 200, body: out } : { status: 202, body: null };
}

module.exports = { handlePost, handleMessage, TOOLS, VERSIONS, SERVER };
