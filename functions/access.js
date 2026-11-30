/* What a member can see and do through a key: the Chrome extension and the Claude connector both go through here.
   The app keeps surprises secret in the browser; a key has to keep them secret on the server, so every read is
   filtered for the key's owner (the "viewer"). Pure functions, no Firebase, so they can be unit tested.
   The visibility and budget rules mirror web/js/logic.js; tests/access.test.js checks the two agree. */
const { PEOPLE, RECIPS, daysUntil } = require("./lib");

const TARGETS = RECIPS.concat(["Parents"]);
const isSibling = r => PEOPLE.includes(r);
const label = r => r === "Parents" ? "Mum & Dad" : r;
const isGiven = i => i.status === "bought" && !!i.given;
/* On your own list you only see ideas you added yourself (or imported ones), never others' suggestions or ones you removed. */
const visibleOnOwn = i => !i.hiddenByOwner && (!i.addedBy || i.addedBy === i.for);
const isMine = (viewer, i) => viewer === i.for && isSibling(i.for);
function canSee(viewer, i) { return !isMine(viewer, i) || visibleOnOwn(i) || isGiven(i); }
const progressHidden = (viewer, i) => isMine(viewer, i) && !isGiven(i);
const isFor = (i, r) => i.for === r || (i.for === "Parents" && (r === "Mum" || r === "Dad"));
const inList = (i, year) => Number(i.year) === year || (i.status !== "bought" && Number(i.year) < year);
const round2 = n => Math.round((Number(n) || 0) * 100) / 100;

/* One gift as the viewer is allowed to know it. Their own wishes come back without any progress. */
function describe(viewer, i) {
  const out = { id: i.id, for: label(i.for), title: i.title, price_gbp: i.price == null || i.price === "" ? null : Number(i.price), link: i.link || "", image: i.image || "", note: i.note || "", most_wanted: !!i.mostWanted, year: Number(i.year) };
  if (progressHidden(viewer, i)) return Object.assign(out, { list: "your wish list" });
  out.list = isSibling(i.for) ? (visibleOnOwn(i) ? "wish list" : "surprise") : "list";
  out.status = isGiven(i) ? "given" : i.status || "idea";
  out.suggested_by = i.addedBy && i.addedBy !== i.for ? i.addedBy : "";
  if (i.status === "claimed") out.claimed_by = i.claimedBy || "";
  if (i.status === "bought") out.bought_by = i.paidBy || i.claimedBy || "";
  if (i.rating && i.rating.stars) out.rating = { stars: Number(i.rating.stars), tags: i.rating.tags || [], comment: i.rating.comment || "" };
  return out;
}
/* This year's list for one person, as the viewer may see it. */
function giftsFor(viewer, items, person, year) {
  return items.filter(i => isFor(i, person) && inList(i, year) && canSee(viewer, i) && !(isMine(viewer, i) && isGiven(i))).map(i => describe(viewer, i));
}
/* What they've been given before, and how it went down. For yourself, only what has been handed over. */
function pastGiftsFor(viewer, items, person) {
  return items.filter(i => i.for === person && i.status === "bought" && (!isMine(viewer, i) || isGiven(i)))
    .sort((a, b) => Number(b.year) - Number(a.year)).map(i => describe(viewer, i));
}
function search(viewer, items, query) {
  const q = String(query || "").trim().toLowerCase(); if (q.length < 2) return [];
  return items.filter(i => canSee(viewer, i) && [i.title, i.note, i.link].join(" ").toLowerCase().includes(q)).slice(0, 40).map(i => describe(viewer, i));
}

/* ---------- budgets (settings are a history of entries, each applying from a year onwards) ---------- */
function cfgFor(config, y) {
  const c = config || {};
  const h = Array.isArray(c.history) && c.history.length ? c.history.slice().sort((a, b) => Number(a.fromYear) - Number(b.fromYear)) : [{ fromYear: 0, budgets: c.budgets || {}, splits: c.splits || {}, carry: !!c.carry }];
  let best = h[0]; h.forEach(e => { if (Number(e.fromYear) <= y) best = e; });
  return best;
}
const shareOf = (i, r) => i.for === r ? 1 : (i.for === "Parents" && (r === "Mum" || r === "Dad")) ? 0.5 : 0;
const spentIn = (items, r, y) => items.filter(i => shareOf(i, r) && i.status === "bought" && Number(i.year) === y).reduce((a, i) => a + (Number(i.price) || 0) * shareOf(i, r), 0);
function budgetFor(config, items, r, y, today, depth = 0) {
  const c = cfgFor(config, y), base = Number((c.budgets || {})[r]) || 0; let carry = 0;
  if (c.carry && y > 2026 && depth < 30) {
    const diff = round2(budgetFor(config, items, r, y - 1, today, depth + 1) - spentIn(items, r, y - 1));
    if (diff < 0) carry = Math.max(diff, -round2(0.25 * base)); else if (today.y >= y) carry = diff;
  }
  return round2(base + carry);
}

/* ---------- people ---------- */
function profile(prefs, person) {
  const p = (prefs || {})[person] || {}; const out = {};
  if (p.sizes && Object.keys(p.sizes).length) out.sizes = p.sizes;
  if (p.favs && Object.keys(p.favs).length) out.likes = p.favs;
  if (p.dislikes) out.not_keen_on = p.dislikes;
  if (p.text) out.notes = p.text;
  return out;
}
/* Quick answers about taste. As in the app, you see someone's answer only once you've answered the same question,
   and who wrote a question is never passed on. */
function quickAnswers(viewer, answers, person) {
  const real = a => a && Number.isInteger(a.pick) && a.answer && PEOPLE.includes(a.by);
  const all = (answers || []).filter(real), mine = new Set(all.filter(a => a.by === viewer).map(a => a.q));
  const theirs = all.filter(a => a.by === person), seen = theirs.filter(a => person === viewer || mine.has(a.q));
  return { seen: seen.map(a => Object.assign({ question: a.text || "", answer: a.answer }, a.weight === "lot" ? { matters: "a lot" } : a.weight === "little" ? { matters: "not much" } : {})), locked: theirs.length - seen.length };
}
function birthday(prefs, person, today) {
  const b = ((prefs || {})[person] || {}).birthday; if (!/^\d{2}-\d{2}$/.test(b || "")) return null;
  const [mm, dd] = b.split("-").map(Number); return { month: mm, day: dd, days_away: daysUntil(mm, dd, today) };
}
function people(viewer, world, today) {
  return RECIPS.map(r => ({ name: r, relation: r === viewer ? "you" : isSibling(r) ? "sibling" : "parent", birthday: birthday(world.prefs, r, today), ideas_on_list: giftsFor(viewer, world.items, r, today.y).filter(g => g.status !== "bought" && g.status !== "given").length }));
}
/* Everything needed to choose a present for one person. */
function brief(viewer, world, person, today) {
  const year = today.y, total = budgetFor(world.config, world.items, person, year, today), spent = round2(spentIn(world.items, person, year)), mine = person === viewer;
  const qa = quickAnswers(viewer, world.answers, person);
  return Object.assign({
    person, relation: mine ? "you" : isSibling(person) ? "sibling" : "parent", year,
    birthday: birthday(world.prefs, person, today), days_to_christmas: daysUntil(12, 25, today),
    profile: profile(world.prefs, person),
    /* For yourself the spend would give away what has been bought, so only the allowance is shown. */
    budget_gbp: mine ? { allowance: total } : { total, spent, left: round2(total - spent) },
    gifts: giftsFor(viewer, world.items, person, year),
    past_gifts: pastGiftsFor(viewer, world.items, person).filter(g => g.year < year || g.status === "given"),
    note: mine ? "This is your own wish list. What the others are planning for you is hidden, here as in the app."
      : isSibling(person) ? `"wish list" items are what ${person} asked for; "surprise" items are ideas ${person} cannot see. New ideas you add are saved as surprises.` : `Everyone except ${person} can see and add to this list.`
  }, isSibling(person) ? { quick_answers: qa.seen } : {}, qa.locked ? { quick_answers_locked: `${qa.locked} more, shown once ${viewer} answers the same questions in Ribbon.` } : {});
}

/* ---------- adding an idea ---------- */
function httpUrl(u) { try { const x = new URL(String(u || "").trim()); return x.protocol === "https:" || x.protocol === "http:" ? x.href.slice(0, 2000) : ""; } catch (e) { return ""; } }
function clean(s, max) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, max); }
/* Validates what a key sent and returns the item to store, or throws an Error with a message fit to show. */
function newItem(viewer, input, now = new Date()) {
  const o = input || {}, raw = clean(o.for || o.person, 20).toLowerCase();
  const target = TARGETS.find(r => r.toLowerCase() === raw) || (/^(mum\s*(&|and)\s*dad|both parents)$/.test(raw) ? "Parents" : raw === "me" ? viewer : "");
  if (!target) throw new Error(`Who is it for? Use one of: ${TARGETS.map(label).join(", ")}.`);
  const title = clean(o.title, 200); if (!title) throw new Error("Give the idea a name.");
  const link = o.link ? httpUrl(o.link) : ""; if (o.link && !link) throw new Error("That link doesn't look right. It should start with https://");
  const n = o.price_gbp === undefined ? o.price : o.price_gbp, price = n === undefined || n === null || n === "" ? null : round2(n);
  if (price !== null && !(price > 0 && price < 100000)) throw new Error("The price should be a number of pounds, like 34.99.");
  const stamp = now.toISOString();
  return { for: target, title, link, price, note: clean(o.note, 200), image: o.image || o.image_url ? httpUrl(o.image || o.image_url) : "", mostWanted: target === viewer && !!(o.most_wanted || o.mostWanted),
    year: Number(o.year) || undefined, status: "idea", claimedBy: "", paidBy: "", addedBy: viewer, via: clean(o.via, 20) || "key", createdAt: stamp, updatedAt: stamp };
}
function whereItWent(viewer, item) {
  if (item.for === viewer) return "your own wish list, where everyone can see it";
  return isSibling(item.for) ? `the surprises for ${item.for}, hidden from ${item.for}` : `${label(item.for)}'s list`;
}
/* An idea much like one already there is probably a duplicate. */
function words(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(w => w.length > 2 && !["the", "and", "for", "with", "one", "new", "set"].includes(w)); }
function similar(a, b) { const A = new Set(words(a)), B = new Set(words(b)); if (!A.size || !B.size) return false; let n = 0; A.forEach(w => { if (B.has(w)) n++; }); return n / Math.min(A.size, B.size) >= 0.6; }
function duplicateOf(viewer, items, item, year) {
  return items.find(i => i.for === item.for && inList(i, year) && canSee(viewer, i) && (similar(i.title, item.title) || (item.link && i.link === item.link))) || null;
}

module.exports = { TARGETS, label, canSee, describe, giftsFor, pastGiftsFor, search, cfgFor, budgetFor, people, brief, quickAnswers, newItem, whereItWent, duplicateOf, visibleOnOwn, isGiven };
