/* Access keys for the Chrome extension and the Claude connector. Only a hash of each key is stored. */
const crypto = require("node:crypto");

const PREFIX = "rbn_";
const newKey = () => PREFIX + crypto.randomBytes(32).toString("base64url");
const looksLikeKey = k => typeof k === "string" && /^rbn_[A-Za-z0-9_-]{40,60}$/.test(k);
const hashKey = k => crypto.createHash("sha256").update(String(k)).digest("hex");
/* A key arrives as "Authorization: Bearer rbn_…" or, for clients that can only be given an address, in the path: /k/rbn_… */
function keyFromRequest(headers, path) {
  const h = String((headers && (headers.authorization || headers.Authorization)) || "");
  const m = h.match(/^Bearer\s+(\S+)$/i); if (m && looksLikeKey(m[1])) return m[1];
  const p = String(path || "").match(/\/k\/(rbn_[A-Za-z0-9_-]+)/); return p && looksLikeKey(p[1]) ? p[1] : "";
}
const cleanLabel = s => String(s || "").replace(/[^\w &'()-]+/g, "").trim().slice(0, 40) || "Key";

module.exports = { newKey, looksLikeKey, hashKey, keyFromRequest, cleanLabel };
