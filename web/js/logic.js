/* The rules of Ribbon: who can see what, how budgets and splits work, who owes whom, birthdays and voting.
   Pure functions over the shared state (no DOM), covered by tests/logic.test.js. */
import { S, PEOPLE, RECIPS, BUDGETED, DEFAULT_CONFIG, APP_START, MONTHS, byId, todayDate, label, poss } from "./state.js";

/* ---------- settings: a history of entries, each applying from a year onwards ---------- */
export function cfgHistory() {
  const c = S.config || {};
  if (Array.isArray(c.history) && c.history.length) return c.history.slice().sort((a, b) => Number(a.fromYear) - Number(b.fromYear));
  return [{ fromYear: 0, budgets: c.budgets || DEFAULT_CONFIG.budgets, splits: c.splits || DEFAULT_CONFIG.splits, carry: !!c.carry }];
}
export function cfgFor(y) {
  const h = cfgHistory(); let best = h[0]; h.forEach(e => { if (Number(e.fromYear) <= y) best = e; });
  if (!(best.splits || {}).Parents) {
    const m = (best.splits || {}).Mum || {}, d = (best.splits || {}).Dad || {}; const par = {};
    PEOPLE.forEach(p => { par[p] = Math.round(((Number(m[p]) || 0) + (Number(d[p]) || 0)) / 2 * 10) / 10; });
    best = Object.assign({}, best, { splits: Object.assign({}, best.splits, { Parents: par }) });
  }
  return best;
}
export const cfg = () => cfgFor(S.year);

/* ---------- who can see what ---------- */
export const isSibling = r => PEOPLE.includes(r);
/* Your own list hides what the others are planning. */
export const hiddenFor = r => !!S.me && S.me === r && isSibling(r);
/* A joint present for Mum & Dad shows on both of their lists. */
export const isFor = (i, r) => i.for === r || (i.for === "Parents" && (r === "Mum" || r === "Dad"));
export function yearItems() { return S.items.filter(i => Number(i.year) === S.year); }
/* Lists: this year's items plus anything from earlier years that was never bought. */
export function listItems() { return S.items.filter(i => Number(i.year) === S.year || (i.status !== "bought" && Number(i.year) < S.year)); }
/* On your own list you only see ideas you added yourself (or imported ones), never others' suggestions or ones you removed. */
export function visibleOnOwn(i) { return !i.hiddenByOwner && (!i.addedBy || i.addedBy === i.for); }
export const isSurprise = i => isSibling(i.for) && !visibleOnOwn(i);
export function shownItems(r) { const all = listItems().filter(i => isFor(i, r)); return hiddenFor(r) ? all.filter(visibleOnOwn) : all; }
export function isGiven(i) { return i.status === "bought" && !!i.given; }
/* Can the signed-in person know this item exists at all? Their own list shows only what they asked for,
   plus anything that has been given to them. */
export function visibleToMe(i) { return !(S.me === i.for && isSibling(i.for)) || visibleOnOwn(i) || isGiven(i); }
/* On my own list I see the wish but none of its progress. */
export const progressHidden = i => hiddenFor(i.for) && !isGiven(i);
/* You can change an idea unless it's a wish someone else wrote for themselves. */
export function canEdit(i) {
  if (!S.me || S.readonly) return false;
  if (i.for === S.me) return visibleOnOwn(i);
  return !isSibling(i.for) || !visibleOnOwn(i) || !i.addedBy;
}
export const canEditProfile = r => r === S.me || !isSibling(r);
export function canRate(i) { return isGiven(i) && (isSibling(i.for) ? S.me === i.for : !!S.me); }

/* ---------- budgets ---------- */
export function shareOf(i, r) { return i.for === r ? 1 : (i.for === "Parents" && (r === "Mum" || r === "Dad")) ? 0.5 : 0; }
export function spentIn(r, y) { return S.items.filter(i => shareOf(i, r) && i.status === "bought" && Number(i.year) === y).reduce((a, i) => a + (Number(i.price) || 0) * shareOf(i, r), 0); }
/* Carry-over (when switched on): an overspend comes off next year's budget straight away, capped at 25%.
   An underspend (including a year with nothing bought) is added in full, from 1 January of the new year. Years before the app started don't carry. */
export function budgetFor(r, y, depth = 0) {
  const base = Number(cfgFor(y).budgets[r]) || 0; let carry = 0, pending = 0;
  if (cfgFor(y).carry && y > APP_START && depth < 30) {
    const prev = budgetFor(r, y - 1, depth + 1); const diff = Math.round((prev.total - spentIn(r, y - 1)) * 100) / 100;
    if (diff < 0) carry = Math.max(diff, -Math.round(0.25 * base * 100) / 100);
    else if (todayDate() >= new Date(y, 0, 1)) carry = diff;
    else pending = diff;
  }
  return { base, carry, pending, total: Math.round((base + carry) * 100) / 100 };
}
export function budgetInfo(r) { return budgetFor(r, S.year, 0); }
/* Up to 10% over is a nudge ("slight"); more than that is "over". */
export function overState(spent, total) { if (!total || spent <= total) return ""; return spent <= total * 1.10 ? "slight" : "over"; }
export function spendFor(r) { let bought = 0, planned = 0; listItems().filter(i => shareOf(i, r)).forEach(i => { const p = (Number(i.price) || 0) * shareOf(i, r); if (i.status === "bought") bought += p; else if (i.status === "claimed") planned += p; }); return { bought, planned }; }

/* ---------- who owes whom ---------- */
export function sharesOf(i) {
  const sp = cfgFor(Number(i.year)).splits[i.for] || {}; const tot = Object.values(sp).reduce((a, b) => a + (Number(b) || 0), 0) || 100;
  return PEOPLE.filter(p => Number(sp[p]) > 0).map(p => ({ p, pct: Number(sp[p]) / tot * 100, amt: (Number(i.price) || 0) * Number(sp[p]) / tot }));
}
export function ledger() {
  const owe = {}; PEOPLE.forEach(a => { owe[a] = {}; PEOPLE.forEach(b => owe[a][b] = 0); });
  const paid = {}, share = {}; PEOPLE.forEach(p => { paid[p] = 0; share[p] = 0; });
  const bought = yearItems().filter(i => i.status === "bought" && PEOPLE.includes(i.paidBy) && Number(i.price) > 0);
  bought.forEach(i => {
    paid[i.paidBy] += Number(i.price);
    sharesOf(i).forEach(({ p, amt }) => { share[p] += amt; if (p !== i.paidBy) owe[p][i.paidBy] += amt; });
  });
  S.payments.filter(p => Number(p.year) === S.year).forEach(p => { if (owe[p.from] && owe[p.from][p.to] !== undefined) owe[p.from][p.to] -= Number(p.amount) || 0; });
  const net = {}; PEOPLE.forEach(x => { net[x] = 0; PEOPLE.forEach(y => { net[x] += owe[y][x] - owe[x][y]; }); });
  /* Fewest payments that clear everything: biggest debtor pays biggest creditor. */
  const cred = PEOPLE.filter(x => net[x] > 0.005).map(x => ({ x, v: net[x] })).sort((a, b) => b.v - a.v);
  const debt = PEOPLE.filter(x => net[x] < -0.005).map(x => ({ x, v: -net[x] })).sort((a, b) => b.v - a.v);
  const transfers = []; let i = 0, j = 0;
  while (i < debt.length && j < cred.length) { const v = Math.min(debt[i].v, cred[j].v); transfers.push({ from: debt[i].x, to: cred[j].x, amt: v }); debt[i].v -= v; cred[j].v -= v; if (debt[i].v < 0.005) i++; if (cred[j].v < 0.005) j++; }
  return { net, transfers, paid, share, bought };
}

/* ---------- seasons and birthdays ---------- */
export const BDAY_WINDOW = 30, BDAY_URGENT = 7;
/* Christmas look runs 1 November to 6 January; the countdown runs 1 November to Christmas Day. */
export function inXmasSeason() { const t = todayDate(), m = t.getMonth(); return m === 10 || m === 11 || (m === 0 && t.getDate() <= 6); }
export function xmasCountdownOn() { const t = todayDate(); return t.getMonth() === 10 || (t.getMonth() === 11 && t.getDate() <= 25); }
export function daysToXmas() { const t = todayDate(); let x = new Date(t.getFullYear(), 11, 25); if (t > x) x = new Date(t.getFullYear() + 1, 11, 25); return Math.round((x - t) / 864e5); }
export function countdownText() {
  const t = todayDate();
  if (t.getMonth() === 11 && t.getDate() > 25) return "Hope it was a good one";
  const d = daysToXmas();
  if (d === 0) return "Merry Christmas!"; if (d === 1) return "Christmas Eve. One sleep to go";
  return d + " sleeps till Christmas";
}
export function bdayParts(r) { const b = (S.prefs[r] || {}).birthday; if (!b || !/^\d{2}-\d{2}$/.test(b)) return null; const [mm, dd] = b.split("-").map(Number); return { mm, dd }; }
export function bdayInfo(r) {
  const b = bdayParts(r); if (!b) return null; const t = todayDate();
  let next = new Date(t.getFullYear(), b.mm - 1, b.dd); if (next < t) next = new Date(t.getFullYear() + 1, b.mm - 1, b.dd);
  const days = Math.round((next - t) / 864e5);
  return { days, year: next.getFullYear(), label: next.getDate() + " " + MONTHS[next.getMonth()], soon: days <= BDAY_WINDOW, urgent: days <= BDAY_URGENT };
}
export function bdayText(r, short) {
  const b = bdayInfo(r); if (!b || !b.soon) return "";
  const who = r === S.me ? "Your" : r + "'s";
  if (b.days === 0) return r === S.me ? "Happy birthday!" : short ? "Birthday today" : `It's ${r}'s birthday today`;
  if (short) return b.days === 1 ? "Birthday tomorrow" : `Birthday in ${b.days} days`;
  return b.days === 1 ? `${who} birthday is tomorrow` : `${who} birthday is in ${b.days} days`;
}
/* The day a gift is meant for: the birthday in its year, or Christmas Day. */
export function giftDay(i) { if (i.occasion === "birthday") { const b = bdayParts(i.for); if (b) return new Date(Number(i.year), b.mm - 1, b.dd); } return new Date(Number(i.year), 11, 25); }
const dayText = d => d.getDate() + " " + MONTHS[d.getMonth()];
export const giftDayText = i => dayText(giftDay(i)) + (giftDay(i).getFullYear() === todayDate().getFullYear() ? "" : " " + giftDay(i).getFullYear());
/* What a purchase was for, in words. */
export function occasionText(i) { return i.occasion === "birthday" && bdayParts(i.for) ? `${i.for}'s birthday, ${giftDayText(i)}` : "Christmas " + Number(i.year); }
/* A sibling's present stays hidden from them until one of the other two reveals it, which can be done from its day
   onwards. Parents don't use the app, so theirs can be marked as given at any time. */
export function canReveal(i) { return !!S.me && i.status === "bought" && !i.given && i.for !== S.me && (!isSibling(i.for) || todayDate() >= giftDay(i)); }
/* Bought and not yet handed over, soonest day first: shown at the top of a person's page. Never on your own. */
export function waitingFor(r) { return hiddenFor(r) ? [] : S.items.filter(i => isFor(i, r) && i.status === "bought" && !i.given).sort((a, b) => giftDay(a) - giftDay(b) || String(a.title).localeCompare(b.title)); }
/* Gifts past their day that are waiting on me: any present for one of my siblings, or one I bought for a parent. */
export function toMarkGiven() { return S.items.filter(i => i.status === "bought" && !i.given && i.for !== S.me && (isSibling(i.for) || (i.paidBy || i.claimedBy) === S.me) && todayDate() > giftDay(i)).sort((a, b) => giftDay(a) - giftDay(b)); }
/* Presents revealed to me in the last month that I haven't rated: these get a congratulations, older ones a quieter nudge. */
export function justRevealed(i) { return isGiven(i) && !!i.givenAt && todayDate() - new Date(i.givenAt) < 30 * 864e5; }

/* ---------- gift profiles, history and taste ---------- */
export const SIZE_FIELDS = [["tops", "Tops / shirts"], ["trousers", "Trousers (waist / leg)"], ["shoes", "Shoes (UK)"], ["dress", "Dress / suit"], ["otherSizes", "Other sizes (ring, watch, hat…)"]];
export const FAV_FIELDS = [["colours", "Favourite colours"], ["brands", "Favourite brands or shops"], ["hobbies", "Hobbies & interests"], ["scents", "Scents / fragrances"]];
export const profileOf = r => S.prefs[r] || {};
export function profileSummary(r) {
  const p = profileOf(r), s = p.sizes || {}, f = p.favs || {}; const out = [];
  const sz = SIZE_FIELDS.filter(([k]) => s[k]).map(([k, l]) => `${l.split(" (")[0]}: ${s[k]}`);
  if (sz.length) out.push(["Sizes", sz.join(" · ")]);
  const fv = FAV_FIELDS.filter(([k]) => f[k]).map(([k, l]) => `${l.replace("Favourite ", "").replace(" or shops", "")}: ${f[k]}`);
  if (fv.length) out.push(["Likes", fv.join(" · ")]);
  if (p.dislikes) out.push(["Not keen on", p.dislikes]);
  if (p.text) out.push(["Notes", p.text]);
  const b = bdayParts(r); if (b) out.push(["Birthday", b.dd + " " + MONTHS[b.mm - 1]]);
  return out;
}
export function profileText(r) { const s = profileSummary(r); return s.length ? s.map(([k, v]) => k + ": " + v).join("; ") : "none noted"; }
export function receivedFor(r) { return S.items.filter(i => i.for === r && isGiven(i)).sort((a, b) => Number(b.year) - Number(a.year) || String(a.title).localeCompare(b.title)); }
export function tasteFor(r) {
  const rated = S.items.filter(i => i.for === r && i.rating && i.rating.stars);
  const avg = rated.length ? rated.reduce((a, i) => a + Number(i.rating.stars), 0) / rated.length : 0;
  const tagCount = {}; rated.forEach(i => (i.rating.tags || []).forEach(t => { tagCount[t] = (tagCount[t] || 0) + 1; }));
  return { rated, avg, loved: rated.filter(i => i.rating.stars >= 4), missed: rated.filter(i => i.rating.stars <= 2), tags: Object.entries(tagCount).sort((a, b) => b[1] - a[1]) };
}

/* ---------- Christmas progress ---------- */
export const STAGES = [["ordered", "Ordered"], ["arrived", "Arrived"], ["wrapped", "Wrapped"]];
export function sortedFor(r) { return S.items.some(i => i.status === "bought" && Number(i.year) === S.year && i.occasion !== "birthday" && isFor(i, r)); }
export function xmasProgress() {
  const others = BUDGETED.filter(r => r !== S.me);
  const bought = S.items.filter(i => i.status === "bought" && Number(i.year) === S.year && i.occasion !== "birthday" && i.for !== S.me);
  return { others, done: others.filter(sortedFor), post: bought.filter(i => (i.stage || "ordered") === "ordered").length, toWrap: bought.filter(i => i.stage === "arrived").length, wrapped: bought.filter(i => i.stage === "wrapped").length };
}

/* ---------- old ideas carried over from earlier years ---------- */
export function oldIdeas() { return S.items.filter(i => i.status !== "bought" && Number(i.year) < S.year && Number(i.reviewedYear) !== S.year && (i.for !== S.me || !isSibling(i.for) || visibleOnOwn(i))); }

/* ---------- top-3 voting: each buyer ranks up to 3 gifts per person (3, 2, 1 points) ---------- */
export function votersFor(r) { return PEOPLE.filter(p => p !== r); }
export function pickDocId(r, voter) { return S.year + "_" + r + "_" + voter; }
export function myPicks(r) { const d = S.picks.find(x => x.id === pickDocId(r, S.me)); return d && Array.isArray(d.ids) ? d.ids : []; }
export function votable(r) { return listItems().filter(i => i.for === r && i.status !== "bought" && !i.hiddenByOwner); }
export function pickScores(r) {
  const ok = new Set(votable(r).map(i => i.id)); const sc = {};
  S.picks.filter(x => Number(x.year) === S.year && x.for === r && votersFor(r).includes(x.voter)).forEach(x => (x.ids || []).slice(0, 3).forEach((id, k) => { if (!ok.has(id)) return; sc[id] = sc[id] || { id, pts: 0, firsts: 0, votes: [] }; sc[id].pts += 3 - k; if (k === 0) sc[id].firsts++; sc[id].votes.push({ voter: x.voter, rank: k + 1 }); }));
  return Object.values(sc).sort((a, b) => b.pts - a.pts || b.firsts - a.firsts || String((byId(a.id) || {}).title).localeCompare((byId(b.id) || {}).title));
}
export function topPickId(r) { const s = pickScores(r); if (!s.length) return null; if (s[1] && s[1].pts === s[0].pts && s[1].firsts === s[0].firsts) return null; return s[0].id; }

/* ---------- suggested changes to budgets and splits ---------- */
export function openProposal() { return S.proposals.filter(p => p.status === "open").sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0] || null; }
export function needsMyOk(p) { return !!(p && S.me && !(p.approvals || {})[S.me]); }
/* What a proposal would change, as plain data: [{kind, who, from, to}] */
export function proposalDiff(p) {
  const cur = cfgFor(Number(p.fromYear)); const out = [];
  BUDGETED.forEach(r => { const a = Number(cur.budgets[r]) || 0, b = Number((p.budgets || {})[r]) || 0; if (a !== b) out.push({ kind: "budget", who: r, from: a, to: b }); });
  RECIPS.forEach(r => { const a = cur.splits[r] || {}, b = (p.splits || {})[r] || {}; const payers = PEOPLE.filter(x => x !== r); if (payers.some(x => (Number(a[x]) || 0) !== (Number(b[x]) || 0))) out.push({ kind: "split", who: r, from: payers.map(x => [x, Number(a[x]) || 0]), to: payers.map(x => [x, Number(b[x]) || 0]) }); });
  if (!!cur.carry !== !!p.carry) out.push({ kind: "carry", from: !!cur.carry, to: !!p.carry });
  return out;
}

/* ---------- things waiting for the signed-in person (the "For you" list on the home page) ---------- */
export function inbox() {
  const out = []; if (!S.me) return out;
  const pr = openProposal();
  if (needsMyOk(pr)) out.push({ k: "prop-" + pr.id, tone: "gold", title: `${pr.by} suggested new budgets or splits`, body: "It only applies once all three of you accept.", act: "Review", href: "#/money/rules" });
  const unrated = receivedFor(S.me).filter(i => !(i.rating && i.rating.stars)), fresh = unrated.filter(justRevealed);
  if (fresh.length) out.push({ k: "got-" + fresh.map(i => i.id).join("."), tone: "gold", title: fresh.length === 1 ? "Congratulations on your present" : `Congratulations on your ${fresh.length} presents`, body: fresh.length === 1 ? `${fresh[0].title}. See it and say how it went down.` : "See them and say how they went down.", act: fresh.length === 1 ? "See it" : "See them", href: fresh.length === 1 ? "#/item/" + fresh[0].id : "#/p/" + S.me + "/received" });
  const tmg = toMarkGiven(), g = tmg[0];
  if (g) out.push({ k: "mg-" + tmg.map(i => i.id).join("."), who: tmg.length === 1 ? (g.for === "Parents" ? "Mum" : g.for) : undefined,
    title: tmg.length > 1 ? `${tmg.length} gifts are past their day` : isSibling(g.for) ? `Reveal ${g.title} to ${g.for}?` : `Has ${g.title} been given?`,
    body: tmg.length > 1 ? "Reveal them so they can be seen and rated." : isSibling(g.for) ? `Its day has been. Once one of you reveals it, ${g.for} can see it and rate it.` : `Mark it as given so it goes into ${poss(g.for)} history.`, act: "Open", href: "#/item/" + g.id });
  const toRate = unrated.length - fresh.length;
  if (toRate) out.push({ k: "rate-" + toRate, title: toRate === 1 ? "You've got a gift to rate" : `You've got ${toRate} gifts to rate`, body: "It helps everyone choose better next time.", act: "Rate", href: "#/p/" + S.me + "/received" });
  RECIPS.map(x => ({ x, b: bdayInfo(x) })).filter(o => o.b && o.b.soon).sort((a, b) => a.b.days - b.b.days).forEach(({ x, b }) => {
    const claimed = listItems().filter(i => i.for === x && (i.status === "claimed" || (i.status === "bought" && i.occasion === "birthday" && Number(i.year) === b.year))).length;
    out.push({ k: "bd-" + x + "-" + b.year + "-" + (b.days === 0 ? "day" : b.urgent ? "wk" : "mo"), who: x, tone: b.urgent ? "warn" : "", title: bdayText(x), body: x === S.me ? "Make sure your wish list is up to date." : claimed ? `${b.label}. ${claimed} gift${claimed === 1 ? "" : "s"} claimed so far.` : `${b.label}. Nothing claimed yet.`, act: x === S.me ? "My list" : "See list", href: "#/p/" + x });
  });
  if (S.loaded.prefs && !(S.prefs[S.me] || {}).profileDone) out.push({ k: "fillprofile", title: "Add your sizes, likes and birthday", body: "So the others can get your presents right.", act: "Add", href: "#/profile/" + S.me + "/edit" });
  const old = oldIdeas().length;
  if (old) out.push({ k: "tidy-" + S.year, title: `${old} idea${old === 1 ? " is" : "s are"} carried over from earlier years`, body: "Keep the ones that are still wanted.", act: "Review", action: "tidy" });
  return out;
}

/* ---------- filling gaps from a shop link ---------- */
const httpUrl = u => { try { const x = new URL(u); return x.protocol === "https:" || x.protocol === "http:" ? x.href : ""; } catch (e) { return ""; } };
/* What an idea is missing that its link might supply. A bought gift's price is what was paid, so it is left alone. */
export function missingFromLink(i) { return [!httpUrl(i.image) && "image", i.status !== "bought" && !(Number(i.price) > 0) && "price"].filter(Boolean); }
/* The changes to save after reading the shop page, or null if it added nothing. */
export function fillFromPreview(i, p) {
  const out = {}, miss = missingFromLink(i); if (!p) return null;
  if (miss.includes("image") && httpUrl(p.image)) out.image = httpUrl(p.image);
  if (miss.includes("price") && Number(p.price) > 0) out.price = Math.round(Number(p.price) * 100) / 100;
  return Object.keys(out).length ? out : null;
}

/* ---------- duplicates ---------- */
function words(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(w => w.length > 2 && !["the", "and", "for", "with", "one", "new", "set"].includes(w)); }
export function similar(a, b) { const A = new Set(words(a)), B = new Set(words(b)); if (!A.size || !B.size) return false; let n = 0; A.forEach(w => { if (B.has(w)) n++; }); return n / Math.min(A.size, B.size) >= 0.6; }

/* ---------- search and export: never leak a surprise ---------- */
export function searchItems(q) {
  q = String(q || "").trim().toLowerCase(); if (q.length < 2) return [];
  return S.items.filter(i => visibleToMe(i) && [i.title, i.note, i.link].join(" ").toLowerCase().includes(q)).sort((a, b) => Number(b.year) - Number(a.year)).slice(0, 40);
}
export function exportable(i) { if (!(S.me === i.for && isSibling(i.for))) return true; return isGiven(i) || (visibleOnOwn(i) && i.status !== "bought"); }

/* What a bought gift was for: Christmas, a birthday that has just gone, or the next birthday. */
export function occOptions(r) {
  const out = [{ v: "christmas:" + S.year, l: "Christmas " + S.year }]; const b = bdayParts(r); if (!b) return out;
  const t = todayDate(), y = t.getFullYear(), d = new Date(y, b.mm - 1, b.dd);
  const lab = (dt, suf) => `${label(r)}'s birthday (${dt.getDate()} ${MONTHS[dt.getMonth()]} ${dt.getFullYear()}${suf || ""})`;
  if (d < t) { out.push({ v: "birthday:" + y, l: lab(d, Math.round((t - d) / 864e5) <= 60 ? ", just gone" : "") }); out.push({ v: "birthday:" + (y + 1), l: lab(new Date(y + 1, b.mm - 1, b.dd)) }); }
  else out.push({ v: "birthday:" + y, l: lab(d) });
  return out;
}
export function occDefault(i) {
  /* Something already bought keeps its own year, including older purchases saved before occasions existed. */
  if (i.status === "bought") return (i.occasion === "birthday" ? "birthday" : "christmas") + ":" + i.year;
  const b = bdayParts(i.for);
  if (b) {
    const t = todayDate(), ago = Math.round((t - new Date(t.getFullYear(), b.mm - 1, b.dd)) / 864e5);
    if (ago >= 0 && ago <= 14) return "birthday:" + t.getFullYear();
    const bi = bdayInfo(i.for); if (bi && bi.soon && !(xmasCountdownOn() && bi.days > daysToXmas())) return "birthday:" + bi.year;
  }
  return "christmas:" + S.year;
}
export function parseOcc(v, fallbackYear) { const [o, y] = String(v || "").split(":"); return { occasion: o === "birthday" ? "birthday" : "christmas", year: Number(y) || fallbackYear || S.year }; }
/* A payment recorded against one person's share of one gift. */
export function sharePayment(i, p) { return S.payments.find(x => x.itemId === i.id && x.from === p); }

/* What each pair of you owes the other, gift by gift. No routing through a third person,
   so every amount traces back to a purchase (handy for a shared Monzo split). */
export function pairs() {
  const bought = ledger().bought, pays = S.payments.filter(p => Number(p.year) === S.year), out = [];
  for (let x = 0; x < PEOPLE.length; x++) for (let y = x + 1; y < PEOPLE.length; y++) {
    const a = PEOPLE[x], b = PEOPLE[y], lines = []; let bal = 0; /* bal > 0 means a owes b */
    bought.forEach(i => {
      [[a, b, 1], [b, a, -1]].forEach(([debtor, payer, sign]) => {
        if (i.paidBy !== payer) return; const sh = sharesOf(i).find(s => s.p === debtor); if (!sh || sh.amt < 0.005) return;
        const pm = S.payments.find(p => p.itemId === i.id && p.from === debtor);
        lines.push({ kind: "item", i, from: debtor, to: payer, amt: sh.amt, paid: !!pm, pid: pm && pm.id });
        bal += sign * sh.amt;
      });
    });
    pays.forEach(p => {
      if (!((p.from === a && p.to === b) || (p.from === b && p.to === a))) return;
      bal += (p.from === a ? -1 : 1) * (Number(p.amount) || 0);
      if (!p.itemId) lines.push({ kind: "pay", p, from: p.from, to: p.to, amt: Number(p.amount) || 0 });
    });
    if (!lines.length) continue;
    out.push({ a, b, from: bal >= 0 ? a : b, to: bal >= 0 ? b : a, amt: Math.abs(bal), lines });
  }
  return out;
}
export const pairOf = (p, q) => pairs().find(x => (x.a === p && x.b === q) || (x.a === q && x.b === p));
