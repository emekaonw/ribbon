/* Ribbon: routing, rendering and every action. Pages live in views-*.js, the rules in logic.js. */
import { S, PEOPLE, RECIPS, BUDGETED, NOW_YEAR, esc, label, poss, safeUrl, host, stamp, byId, store, todayDate } from "./state.js";
import * as L from "./logic.js";
import { ICON, toast, closeSheet, sheetOpen, takeSkipPop, go, confetti, wrapFx, startSnow } from "./ui.js";
import * as G from "./views-gifts.js";
import * as M from "./views-money.js";
import * as Y from "./views-you.js";
import * as Q from "./questions.js";
import * as QV from "./views-questions.js";

const $ = s => document.querySelector(s);
const RB = () => window.RB;

/* ---------- routes: every page has an address, so the back button and links just work ---------- */
function parse() {
  let h = location.hash.replace(/^#/, ""); if (h === "settings") h = "/money/rules";   /* old notification links */
  const [path, qs] = h.split("?");
  return { hash: location.hash, seg: path.split("/").filter(Boolean).map(s => { try { return decodeURIComponent(s); } catch (e) { return s; } }), q: new URLSearchParams(qs || "") };
}
/* nav: show the bottom tabs. form: don't redraw when data changes underneath, or typing would be lost. */
function resolve({ seg, q }) {
  const [a, b, c] = seg;
  if (!a) return { name: "people", tab: "gifts", nav: true, html: () => G.viewPeople(QV.homeQuestion()) };
  if (a === "p" && b) return { name: "person", who: b, tab: "gifts", nav: true, html: () => G.viewPerson(b, c || "wish") };
  if (a === "item" && b && c === "edit") return { name: "itemform", form: true, html: () => G.viewItemForm(b, q) };
  if (a === "item" && b) return { name: "item", id: b, html: () => G.viewItem(b) };
  if (a === "add") return { name: "itemform", form: true, isNew: true, html: () => G.viewItemForm(null, q) };
  /* Names in an address are checked against the family before they reach a page. */
  if (a === "profile" && RECIPS.includes(b) && c === "edit") return { name: "profileform", form: true, html: () => Y.viewProfileForm(b, q) };
  if (a === "profile" && RECIPS.includes(b)) return { name: "profile", html: () => Y.viewProfile(b) };
  if (a === "money" && b === "rules" && c === "edit") return { name: "rulesform", form: true, html: () => M.viewRulesForm(q) };
  if (a === "money" && b === "rules") return { name: "rules", html: M.viewRules };
  if (a === "money" && b === "activity") return { name: "activity", html: M.viewActivity };
  if (a === "money" && b === "with" && c) return { name: "pair", html: () => M.viewPair(c) };
  if (a === "money" && b === "between" && c && seg[3]) return { name: "pair", html: () => M.viewPair(seg[3], c) };
  if (a === "money") return { name: "money", tab: "money", nav: true, html: M.viewMoney };
  if (a === "you" && b === "password") return { name: "password", form: true, html: Y.viewPassword };
  if (a === "you" && b === "connect") return { name: "connect", html: () => Y.viewConnect(RB().endpoints || { mcp: "", api: "" }) };
  if (a === "you") return { name: "you", tab: "you", nav: true, html: () => Y.viewYou(pushState()) };
  if (a === "questions" && b === "ask") return { name: "askform", form: true, html: QV.viewAsk };
  if (a === "questions" && b === "mine") return { name: "myanswers", html: QV.viewMine };
  if (a === "questions" && b === "q" && c) return { name: "question", html: () => QV.viewDeck(c) };
  if (a === "questions" && !b) return { name: "questions", html: () => QV.viewDeck() };
  if (a === "search") return { name: "search", form: true, html: G.viewSearch };
  if (a === "feedback") return { name: "feedback", form: true, html: Y.viewFeedback };
  return { name: "notfound", html: () => G.notFound() };
}
let lastHash = null, replacing = false; const stack = [], scrollPos = {};
/* Go back to a page we came from if we can, so the history stays tidy; otherwise replace this page with it. */
function leave(hash) {
  if (sheetOpen()) closeSheet(true);
  const at = stack.lastIndexOf(hash), depth = stack.length - 1 - at;
  if (at >= 0 && depth >= 1 && depth <= 2) history.go(-depth); else location.replace(hash);
}

/* ---------- rendering ---------- */
function snapshotInputs(root) {
  const vals = {}; root.querySelectorAll("input[id],textarea[id],select[id]").forEach(el => { if (el.type !== "file") vals[el.id] = el.type === "checkbox" ? el.checked : el.value; });
  const a = document.activeElement; return { vals, focus: a && root.contains(a) && a.id ? { id: a.id, s: a.selectionStart, e: a.selectionEnd } : null };
}
function restoreInputs(root, keep) {
  for (const [id, v] of Object.entries(keep.vals)) { const el = document.getElementById(id); if (!el || !root.contains(el) || el.id === "year") continue; if (el.type === "checkbox") el.checked = v; else el.value = v; }
  if (keep.focus) { const el = document.getElementById(keep.focus.id); if (el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(keep.focus.s, keep.focus.e); } catch (e) { /* not a text field */ } } }
}
function statusText() {
  const all = S.loaded.config && S.loaded.items && S.loaded.payments && S.loaded.profiles;
  if (S.err) return [S.err, "bad"];
  if (!S.me) return ["", ""];
  if (!all && S.stale) return ["Can't reach the shared lists yet. What you see may be out of date.", "bad"];
  if (S.readonly) return ["You can view these lists but not change them.", ""];
  return ["", ""];
}
function pushPrompt() {
  const later = Number(store("ribbon-push-later")) || 0, s = pushState();
  if (!S.me || !(s === "off" || s === "install") || Date.now() - later <= 7 * 864e5) return null;
  return s === "install" ? { k: "push", title: "Add Ribbon to your home screen", body: "In Safari tap Share, then Add to Home Screen. Reminders work from there.", act: "OK", action: "pushlater" }
    : { k: "push", title: "Get birthday and Christmas reminders", body: "30 and 7 days before each birthday, and when someone replies.", act: "Turn on", action: "enablepush" };
}
function render(opts = {}) {
  const view = $("#view"), nav = $("#nav");
  const [msg, cls] = statusText(); const st = $("#status"); st.textContent = msg; st.className = "status " + cls; st.hidden = !msg;
  if (!S.me) {
    const key = ["login", S.authReady, S.login.step, S.login.msg || ""].join("|"); nav.hidden = true; document.body.dataset.page = "login";
    if (view.dataset.key === key) return;
    view.dataset.key = key; view.className = "view login-view"; view.innerHTML = Y.viewLogin(); lastHash = null;
    const f = view.querySelector("input"); if (f) f.focus(); return;
  }
  view.dataset.key = "";
  const rt = parse(), r = resolve(rt), changed = rt.hash !== lastHash;
  nav.hidden = !r.nav; nav.querySelectorAll("a").forEach(a => a.setAttribute("aria-current", a.dataset.tab === r.tab ? "page" : "false"));
  $("#navdot").hidden = !L.needsMyOk(L.openProposal());
  if (!changed && r.form && !opts.force) return;
  S.pushPrompt = pushPrompt();
  if (changed) { S.qNow = null; S.qRedo = null; }   /* a question kept on screen after answering is let go when the page changes */
  const keep = changed ? null : snapshotInputs(view);
  view.innerHTML = r.html();
  view.className = "view v-" + r.name + (changed && !replacing ? " enter" : "");
  document.body.dataset.page = r.name;
  if (keep) restoreInputs(view, keep);
  if (r.name === "person") fillPhotos(S.items.filter(i => i.for === decodeURIComponent(location.hash.split("/")[2] || ""))); /* also once the list finishes loading */
  if (changed) {
    const h = rt.hash;
    if (replacing) { stack[Math.max(0, stack.length - 1)] = h; }
    else if (stack.length > 1 && stack[stack.length - 2] === h) { stack.pop(); window.scrollTo(0, scrollPos[h] || 0); }
    else { const at = stack.lastIndexOf(h); if (at >= 0 && at === stack.length - 3) { stack.length = at + 1; window.scrollTo(0, scrollPos[h] || 0); } else { if (stack[stack.length - 1] !== h) stack.push(h); window.scrollTo(0, 0); } }
    replacing = false; lastHash = h;
    entered(r, rt);
    window.dispatchEvent(new Event("rb-page"));
  }
  setTimeout(maybeIntro, 0);
}
const triedPhoto = new Set();
/* Things to do once when a page opens. */
function entered(r, rt) {
  if (r.name === "rulesform") M.updateSums();
  if (r.name === "search") { const el = $("#srch"); if (el) el.focus(); }
  if (r.name === "itemform" && r.isNew && rt.q.get("link") && !rt.q.get("image")) autofill();
  /* An older idea with a link but no photo or no price: read the shop page quietly, so lists fill in over time. */
  if (r.name === "item") { const i = byId(r.id); if (i) fillPhotos([i]); }
  /* The first look at a present that has just been revealed to me. */
  if (r.name === "item") { const i = byId(r.id); if (i && i.for === S.me && L.justRevealed(i) && store("ribbon-seen-" + i.id) !== "1") { store("ribbon-seen-" + i.id, "1"); confetti(140); } }
}
const photoQueue = [];
let photoBusy = false;
/* On someone's list, fetch missing photos and prices straight away rather than waiting for each gift to be opened.
   Only gaps are filled: never anything someone typed, and never the price of something already bought. */
function fillPhotos(list) {
  if (S.readonly || !RB() || !RB().linkPreview) return;
  list.filter(i => safeUrl(i.link) && L.missingFromLink(i).length && !triedPhoto.has(i.id)).slice(0, 12).forEach(i => { triedPhoto.add(i.id); photoQueue.push(i); });
  pumpPhotos();
}
/* Two at a time, so a long list doesn't fire a burst of requests. What is found is saved, and the live update redraws the card. */
function pumpPhotos() {
  while (!photoBusy && photoQueue.length) {
    photoBusy = true;
    const batch = photoQueue.splice(0, 2);
    Promise.all(batch.map(i => RB().linkPreview(i.link).then(p => { const got = L.fillFromPreview(i, p); if (got) return S.db.collection("items").doc(i.id).update(got); }).catch(() => {})))
      .finally(() => { photoBusy = false; pumpPhotos(); });
  }
}
function route() {
  if (lastHash !== null && lastHash !== location.hash) scrollPos[lastHash] = window.scrollY;
  render();
}
window.addEventListener("hashchange", route);
window.addEventListener("popstate", () => {
  if (takeSkipPop()) return;
  if (sheetOpen()) { closeSheet(true); return; }
  if (introOn) { endIntro(); return; }
  if (location.hash !== lastHash) route();
});

/* ---------- sign-in ---------- */
function signOut() { endIntro(true); maybeIntro.done = false; S.me = null; S.login = { step: "signin", msg: "", email: S.email || "" }; closeSheet(); if (RB()) RB().signOut(); render(); }
function authMsg(e) {
  const c = (e && e.code) || "";
  if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return "That email or password isn't right.";
  if (/email-already-in-use/.test(c)) return "There's already an account with that email. Sign in instead.";
  if (/weak-password/.test(c)) return "Use at least 6 characters.";
  if (/invalid-email|missing-email/.test(c)) return "That email doesn't look right.";
  if (/too-many-requests/.test(c)) return "Too many tries. Wait a few minutes and try again.";
  if (/network/.test(c)) return "No connection. Check your internet and try again.";
  if (/requires-recent-login/.test(c)) return "Sign out and back in, then try again.";
  return "Something went wrong. Try again.";
}

/* ---------- the short intro, shown once ---------- */
let introOn = false, introAt = 0;
function drawIntro() { $("#intro").innerHTML = introOn ? Y.introHtml(introAt) : ""; const b = $("#intro button"); if (b) b.focus(); }
function startIntro() { closeSheet(); introOn = true; introAt = 0; drawIntro(); }
function endIntro(quiet) {
  const was = introOn; introOn = false; $("#intro").innerHTML = ""; if (!was || quiet) return;
  const p = S.profiles[S.me] || {}; if (S.db && !p.tutorialDone) { S.profiles[S.me] = Object.assign({}, p, { tutorialDone: true }); S.db.doc("profiles/" + S.me).set({ tutorialDone: true }, { merge: true }).catch(() => {}); }
}
function maybeIntro() {
  if (introOn || !S.me || !S.loaded.profiles || !S.loaded.prefs) return; const p = S.profiles[S.me] || {};
  if (p.tutorialDone || maybeIntro.done) return;
  if (!(S.prefs[S.me] || {}).profileDone && !S.onboardDone) { if (!S.profilePrompted) { S.profilePrompted = true; location.hash = "#/profile/" + S.me + "/edit?welcome"; } return; }
  if (sheetOpen()) return;
  maybeIntro.done = true; setTimeout(startIntro, 300);
}
document.addEventListener("click", ev => {
  const t = ev.target.closest("[data-intro]"); if (!t || !introOn) return;
  if (t.dataset.intro === "next" && introAt < Y.INTRO.length - 1) { introAt++; drawIntro(); return; }
  const finished = t.dataset.intro === "next"; endIntro(); if (finished) { confetti(120); toast("You're all set. Happy gifting!"); }
});

/* ---------- reading a shop page to fill in the form ---------- */
function setPhoto(url) {
  const im = $("#f-image"), box = $("#f-preview"), rm = $("#f-nophoto"); if (!im || !box) return;
  im.value = url || ""; box.classList.toggle("none", !url);
  const old = box.querySelector("img"); if (old) old.remove();
  if (url) { const el = document.createElement("img"); el.src = url; el.alt = ""; el.referrerPolicy = "no-referrer"; box.appendChild(el); }
  if (rm) rm.hidden = !url;
}
async function autofill() {
  const li = $("#f-link"), box = $("#f-auto"); if (!li || !box || !RB() || !RB().linkPreview) return;
  const u = safeUrl((li.value || "").trim()); if (!u || box.dataset.for === u) return; box.dataset.for = u;
  box.textContent = `Getting the details from ${host(u)}…`;
  try {
    const r = await RB().linkPreview(u); if (box.dataset.for !== u) return;
    const t = $("#f-title"), pr = $("#f-price"), got = [];
    if (r.title && t && !t.value.trim()) { t.value = r.title; got.push("name"); }
    if (r.price && pr && !pr.value) { pr.value = r.price; got.push("price"); }
    if (r.image && safeUrl(r.image)) { setPhoto(safeUrl(r.image)); got.push("photo"); }
    box.textContent = got.length ? `Filled in the ${got.join(", ")}. Check they're right.` : "Couldn't find any details on that page. Fill them in yourself.";
  } catch (e) { if (box.dataset.for === u) box.textContent = "Couldn't read that page. Fill in the details yourself."; }
}
async function shrinkImage(file) {
  const img = await new Promise((ok, no) => { const u = URL.createObjectURL(file); const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = u; });
  const s = Math.min(1, 1600 / Math.max(img.width, img.height)); const c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); return await new Promise(ok => c.toBlob(ok, "image/jpeg", 0.85));
}

/* ---------- ideas from Claude ---------- */
async function aiIdeas(r, hint) {
  if (!S.sample) return;
  S.ai = { r, loading: true, hint }; render();
  const t = L.tasteFor(r);
  const wish = S.items.filter(i => i.for === r && i.status !== "bought" && !i.hiddenByOwner).map(i => ({ item: i.title, note: i.note || undefined, price: i.price || undefined, mostWanted: !!i.mostWanted }));
  const past = S.items.filter(i => i.for === r && i.status === "bought").map(i => ({ year: i.year, item: i.title, price: i.price, rating: i.rating ? { stars: i.rating.stars, notes: i.rating.tags, comment: i.rating.comment } : "not rated" }));
  const bi = L.budgetInfo(r), sp = L.spendFor(r), bd = L.bdayInfo(r);
  const prompt = `You help a UK family pick presents. Suggest 6 specific gift ideas for ${r} (${L.isSibling(r) ? "an adult sibling" : "a parent"}).
Use their sizes and favourites, their wish list, and especially how they rated past gifts: lean towards what scored 4-5 stars and away from what scored 1-2 or was tagged "Not my style", "Wrong size" or "Already had one".
Respect their quick answers about taste, most of all the ones marked as mattering a lot. Avoid anything in their "Not keen on" list. Do not repeat anything already on the wish list or already given.${bd && bd.soon ? ` Their birthday is in ${bd.days} days, so birthday-appropriate ideas are welcome.` : ""} Mix price points, mostly within the budget left. Prices in GBP, rough.${hint ? `\nThe person asking added this steer, which takes priority: "${hint.replace(/["\n]/g, " ")}"` : ""}
Return ONLY a JSON array of 6 objects: {"title": short product or experience name, "why": one sentence linking it to their tastes, "price_gbp": number, "where": a UK shop or "experience"}.

Profile (sizes, likes, dislikes, birthday): ${L.profileText(r)}
Quick answers about their taste: ${Q.answersText(r)}
Budget left this year: £${Math.max(0, bi.total - sp.bought).toFixed(0)} of £${bi.total.toFixed(0)}
Wish list: ${JSON.stringify(wish).slice(0, 4000)}
Past gifts and ratings: ${JSON.stringify(past).slice(0, 4000)}
Average rating so far: ${t.rated.length ? t.avg.toFixed(1) : "no ratings yet"}`;
  try {
    let v = typeof S.sample.json === "function" ? await S.sample.json(prompt) : null;
    if (!v) { const res = await S.sample(prompt); const m = String(res.text || "").match(/\[[\s\S]*\]/); v = m ? JSON.parse(m[0]) : null; }
    if (v && !Array.isArray(v) && Array.isArray(v.ideas)) v = v.ideas;
    if (!Array.isArray(v) || !v.length) throw { code: "empty" };
    S.ai = { r, hint, ideas: v.slice(0, 6).filter(x => x && x.title) };
  } catch (e) {
    const c = e && e.code;
    S.ai = { r, hint, err: c === "not_granted" ? "Ideas aren't available for your account." : c === "rate_limited" ? "That's a lot of ideas for one day. Try again later." : "Couldn't get ideas this time. Try again." };
    if (c === "not_granted") S.sample = null;
  }
  render();
}

/* ---------- spreadsheet export ---------- */
function loadXLSX() { return window.XLSX ? Promise.resolve(window.XLSX) : new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"; s.onload = () => ok(window.XLSX); s.onerror = () => no(new Error("load")); document.head.appendChild(s); }); }
async function exportExcel(btn) {
  if (!S.downloads) { toast("Downloads aren't available here."); return; }
  btn.disabled = true; const text = btn.textContent; btn.textContent = "Preparing…";
  try {
    const X = await loadXLSX(); const Lg = L.ledger();
    const gifts = S.items.filter(L.exportable).sort((a, b) => Number(a.year) - Number(b.year) || String(a.for).localeCompare(b.for)).map(i => {
      const hideStatus = S.me === i.for && L.isSibling(i.for) && !L.isGiven(i);
      return { "Year": Number(i.year), "Occasion": i.occasion === "birthday" ? "Birthday" : "Christmas", "For": label(i.for), "Gift": i.title, "Status": hideStatus ? "On my wish list" : i.status === "bought" ? (L.isGiven(i) ? "Given" : "Bought") : i.status === "claimed" ? "Claimed" : "Idea", "Price (£)": i.price == null ? "" : Number(i.price), "Paid by": hideStatus ? "" : (i.paidBy || ""), "Rating (out of 5)": i.rating && i.rating.stars ? i.rating.stars : "", "Rating notes": i.rating ? [(i.rating.tags || []).join(", "), i.rating.comment || ""].filter(Boolean).join(" · ") : "", "Notes": i.note || "", "Link": i.link || "" };
    });
    const pays = S.payments.slice().sort((a, b) => String(a.date).localeCompare(String(b.date))).map(p => ({ "Year": Number(p.year), "Date": p.date || "", "From": p.from, "To": p.to, "Amount (£)": Number(p.amount), "Note": p.note || "" }));
    const bal = [...Lg.transfers.map(t => ({ "Year": S.year, "Who pays": t.from, "Who gets paid": t.to, "Amount (£)": Math.round(t.amt * 100) / 100 })), ...(Lg.transfers.length ? [] : [{ "Year": S.year, "Who pays": "Everyone's square", "Who gets paid": "", "Amount (£)": 0 }])];
    const budgets = BUDGETED.map(r => { const bi = L.budgetInfo(r), sp = L.spendFor(r); const hideIt = S.me === r && L.isSibling(r); return { "Year": S.year, "Person": r, "Budget (£)": bi.total, "Spent (£)": hideIt ? "Hidden" : Math.round(sp.bought * 100) / 100 }; });
    const wb = X.utils.book_new();
    [["Gifts", gifts], ["Payments", pays], ["Who owes whom", bal], ["Budgets", budgets]].forEach(([n, rows]) => { const ws = X.utils.json_to_sheet(rows.length ? rows : [{ "Note": "Nothing yet" }]); ws["!cols"] = Object.keys(rows[0] || { Note: 1 }).map(k => ({ wch: Math.min(48, Math.max(10, k.length + 2)) })); X.utils.book_append_sheet(wb, ws, n); });
    const buf = X.write(wb, { bookType: "xlsx", type: "array" });
    await S.downloads.save({ filename: `Ribbon gifts ${S.year}.xlsx`, data: new Blob([buf]) });
    toast("Spreadsheet saved");
  } catch (e) { const c = e && e.code; if (c !== "declined") toast(c === "unavailable" || c === "not_granted" ? "Downloads aren't available here." : "Couldn't make the spreadsheet. Try again."); }
  btn.disabled = false; btn.textContent = text;
}

/* ---------- writes ---------- */
async function write(fn, errEl) {
  if (!S.db) { if (errEl) errEl.textContent = "Not connected yet. Try again in a moment."; return false; }
  try { await fn(); return true; }
  catch (e) {
    const code = e && e.code; let msg = "That didn't save. Check your connection and try again.";
    if (code === "invalid_argument") { msg = "You don't have permission to change these lists."; S.readonly = true; }
    else if (code === "quota_exceeded") msg = "The app's storage is full. Delete some old items and try again.";
    else if (code === "resource_exhausted") msg = "Too many changes at once. Wait a few seconds and try again.";
    if (errEl) errEl.textContent = msg; else toast(msg); return false;
  }
}
const items = () => S.db.collection("items");
/* Destructive actions ask twice, in place, rather than opening a dialog. */
const confirmTap = (t, text) => { if (t.dataset.step === "2") return true; t.dataset.step = "2"; t.textContent = text; return false; };
const applying = new Set();
async function applyIfAgreed(pr) {
  if (!S.db || !S.me || applying.has(pr.id) || !PEOPLE.every(x => (pr.approvals || {})[x])) return;
  applying.add(pr.id);
  try {
    const fy = Number(pr.fromYear); const hist = L.cfgHistory().filter(x => Number(x.fromYear) < fy);
    hist.push({ fromYear: fy, budgets: pr.budgets, splits: pr.splits, carry: !!pr.carry, proposalId: pr.id, agreedAt: stamp() });
    await S.db.doc("config/main").set({ history: hist, updatedAt: stamp() });
    await S.db.collection("proposals").doc(pr.id).update({ status: "applied", appliedAt: stamp() });
  } catch (e) { applying.delete(pr.id); }
}

/* ---------- clicks ---------- */
document.addEventListener("click", async ev => {
  const link = ev.target.closest("a[href]");
  if (link) {
    const href = link.getAttribute("href");
    if (link.hasAttribute("data-back")) { ev.preventDefault(); leave(href); }
    else if (link.hasAttribute("data-replace")) { ev.preventDefault(); if (href !== location.hash) { replacing = true; history.replaceState(history.state, "", href); render(); } }
    else if (link.hasAttribute("data-go")) { ev.preventDefault(); go(href); }
    return;
  }
  const t = ev.target.closest("[data-act]"); if (!t) return;
  const a = t.dataset.act, id = t.dataset.id, it = id && byId(id);
  if (a === "scrim") { if (ev.target === t) closeSheet(); return; }
  if (a === "close") { closeSheet(); return; }
  if (a === "dismiss") { if (t.dataset.k === "push") store("ribbon-push-later", String(Date.now())); else store("ribbon-x-" + t.dataset.k, "1"); render(); return; }
  if (a === "inboxall") { S.inboxAll = true; render(); return; }
  if (a === "switch") { G.switcherSheet(t.dataset.r); return; }
  if (a === "lstep") { const em = (document.querySelector("#view input[type=email]") || {}).value; S.login = { step: t.dataset.s, msg: "", email: em || S.login.email || "" }; render(); return; }
  if (a === "signout") { signOut(); return; }

  /* reminders, updates, account */
  if (a === "enablepush") { t.disabled = true; const r = await RB().enablePush(S.me).catch(e => ({ ok: false, err: e })); t.disabled = false; toast(r.ok ? "Reminders are on for this phone" : r.denied ? "Notifications are blocked. Turn them on for Ribbon in your phone's settings." : "Couldn't turn on reminders. Try again."); render(); return; }
  if (a === "disablepush") { await RB().disablePush().catch(() => {}); toast("Reminders are off for this phone"); render(); return; }
  if (a === "pushlater") { store("ribbon-push-later", String(Date.now())); render(); return; }
  if (a === "checkupdate") { const v = await checkUpdate(true); if (!v) toast("You're on the latest version"); return; }
  if (a === "doupdate") { doUpdate(); return; }
  if (a === "updlater") { $("#updBar").innerHTML = ""; return; }
  if (a === "importold") { const fi = $("#importFile"); if (fi) { fi.onchange = () => importOld(fi.files[0]); fi.click(); } return; }
  if (a === "replaytour") { startIntro(); return; }
  if (a === "skipprofile") { S.onboardDone = true; leave("#/"); setTimeout(maybeIntro, 300); return; }
  if (a === "exportribbon") {
    if (!S.downloads) { toast("Downloads aren't available here."); return; }
    try {
      const out = { exportedAt: stamp(), from: "ribbon", collections: {} };
      for (const c of ["items", "payments", "prefs", "proposals", "picks", "comments", "feedback", "profiles", "questions", "answers"]) { const s = await S.db.collection(c).get(); out.collections[c] = s.docs.map(d => ({ id: d.id, data: d.data() })); }
      const cfgDoc = await S.db.doc("config/main").get(); out.collections.config = cfgDoc.exists ? [{ id: "main", data: cfgDoc.data() }] : [];
      await S.downloads.save({ filename: "ribbon-backup-" + stamp().slice(0, 10) + ".json", data: JSON.stringify(out, null, 1) });
      toast("Backup saved");
    } catch (e) { if (!(e && e.code === "declined")) toast("The backup didn't work. Try again."); }
    return;
  }
  if (a === "export") { exportExcel(t); return; }

  /* connections */
  if (a === "newkey") { t.disabled = true; try { const r = await RB().createToken(t.dataset.label); S.newToken = { token: r.token, label: t.dataset.label }; render(); window.scrollTo(0, 0); } catch (e) { $("#keyErr").textContent = "Couldn't create a key. Try again."; t.disabled = false; } return; }
  if (a === "copykey") { const v = ($("#keyval") || {}).textContent || ""; try { await navigator.clipboard.writeText(v); toast("Copied"); } catch (e) { toast("Couldn't copy. Select it and copy by hand."); } return; }
  if (a === "donekey") { S.newToken = null; render(); return; }
  if (a === "revokekey") { if (!confirmTap(t, "Tap again to revoke")) return; try { await RB().revokeToken(id); toast("Key revoked"); } catch (e) { $("#keyErr").textContent = "Couldn't revoke that key. Try again."; } return; }

  /* a gift's progress */
  if (a === "claim" && it) { if (await write(() => items().doc(id).update({ status: "claimed", claimedBy: S.me, updatedAt: stamp() }))) { toast("It's yours to get. Nobody else will buy it."); confetti(40); } return; }
  if (a === "unclaim" && it) { await write(() => items().doc(id).update({ status: "idea", claimedBy: "", paidBy: "", updatedAt: stamp() })); return; }
  if (a === "bought" && it) { G.boughtSheet(it); return; }
  if (a === "given" && it) { if (L.canReveal(it)) G.givenSheet(it); return; }
  if (a === "givenyes" && it) {
    if (!L.canReveal(it)) { closeSheet(); return; } t.disabled = true;
    if (await write(() => items().doc(id).update({ given: true, givenAt: stamp(), givenBy: S.me, updatedAt: stamp() }))) {
      closeSheet();
      if (L.isSibling(it.for)) toast(`Revealed. ${it.for} can now see it and rate it.`);
      /* A parent doesn't rate it themselves, so whoever handed it over is asked how it went down. */
      else { toast("Marked as given. How did " + label(it.for) + " find it?"); setTimeout(() => { const i2 = byId(id); if (i2 && L.canRate(i2)) G.rateSheet(i2); }, 500); }
    } else t.disabled = false;
    return;
  }
  if (a === "sharepaid" && it) { const sh = L.sharesOf(it).find(s => s.p === t.dataset.p); if (!sh || !it.paidBy) return; t.disabled = true;
    if (await write(() => S.db.collection("payments").add({ year: Number(it.year), from: sh.p, to: it.paidBy, amount: Math.round(sh.amt * 100) / 100, itemId: it.id, note: "Share of " + it.title, date: stamp().slice(0, 10), by: S.me || "", createdAt: stamp() }))) toast((sh.p === S.me ? "Your" : sh.p + "'s") + " share is marked as paid"); else t.disabled = false; return; }
  if (a === "shareunpaid" && it) { if (await write(() => S.db.collection("payments").doc(t.dataset.pid).delete())) toast("Payment removed"); return; }
  if (a === "unbuy" && it) {
    if (!confirmTap(t, "Tap again to undo")) return;
    const before = { status: it.status, claimedBy: it.claimedBy || "", paidBy: it.paidBy || "", stage: it.stage || "", given: !!it.given, occasion: it.occasion || "", year: it.year };
    if (await write(() => items().doc(id).update({ status: "idea", claimedBy: "", paidBy: "", stage: "", given: false, occasion: "", updatedAt: stamp() })))
      toast("Purchase undone", "Undo", async () => { if (await write(() => items().doc(id).update(Object.assign(before, { updatedAt: stamp() })))) toast("Put back as bought"); });
    return;
  }
  if (a === "stage" && it) { const k = t.dataset.k; if (await write(() => items().doc(id).update({ stage: k, updatedAt: stamp() })) && k === "wrapped") confetti(50); return; }
  if (a === "del" && it) {
    if (!confirmTap(t, it.for === S.me ? "Tap again to remove" : "Tap again to delete for everyone")) return;
    /* If someone is already getting your wish, removing it only hides it from you. */
    const ownAndTaken = S.me === it.for && L.isSibling(it.for) && it.status !== "idea";
    const snapshot = Object.assign({}, it); delete snapshot.id; const ref = items().doc(id);
    if (await write(ownAndTaken ? () => ref.update({ hiddenByOwner: true, updatedAt: stamp() }) : () => ref.delete(), $("#itemErr"))) {
      leave("#/p/" + (it.for === "Parents" ? "Mum" : it.for));
      toast(S.me === it.for ? "Removed from your list" : `Deleted “${it.title}”`, "Undo", async () => { if (await write(() => ownAndTaken ? ref.update({ hiddenByOwner: false, updatedAt: stamp() }) : ref.set(snapshot))) toast("Brought back"); });
    }
    return;
  }
  if (a === "clearphoto") { setPhoto(""); return; }

  /* ratings, thanks, voting */
  if (a === "rate" && it) { G.rateSheet(it); return; }
  if (a === "thanks" && it) { G.thanksSheet(it); return; }
  if (a === "star") { S.rateDraft.stars = Number(t.dataset.n); document.querySelectorAll(".starpick button").forEach(b => { const n = Number(b.dataset.n); b.classList.toggle("on", n <= S.rateDraft.stars); b.setAttribute("aria-checked", String(n === S.rateDraft.stars)); }); return; }
  if (a === "ratetag") { const tg = t.dataset.t, k = S.rateDraft.tags.indexOf(tg); if (k >= 0) S.rateDraft.tags.splice(k, 1); else S.rateDraft.tags.push(tg); t.setAttribute("aria-pressed", String(k < 0)); return; }
  if (a === "rankpicks") { G.rankSheet(t.dataset.r); return; }
  if (a === "rankpick") {
    const k = S.rankDraft.indexOf(id), e = $("#rkErr");
    if (k >= 0) S.rankDraft.splice(k, 1); else if (S.rankDraft.length < 3) S.rankDraft.push(id); else { e.textContent = "You've picked 3. Tap one to remove it first."; return; }
    e.textContent = ""; document.querySelectorAll(".rankopt").forEach(b => { const n = S.rankDraft.indexOf(b.dataset.id); b.classList.toggle("on", n >= 0); b.querySelector(".rk").textContent = n >= 0 ? n + 1 : ""; }); return;
  }
  if (a === "rankclear") { const r = t.dataset.r; if (await write(() => S.db.doc("picks/" + L.pickDocId(r, S.me)).delete())) { S.picks = S.picks.filter(x => x.id !== L.pickDocId(r, S.me)); closeSheet(); render(); toast("Your votes are cleared"); } return; }
  if (a === "aiadd") {
    const x = S.ai && S.ai.ideas && S.ai.ideas[Number(t.dataset.k)]; if (!x || x.added) return; const r = S.ai.r;
    const body = { year: S.year, for: r, title: String(x.title).slice(0, 200), link: "", price: Number(x.price_gbp) > 0 ? Math.round(Number(x.price_gbp) * 100) / 100 : null, note: String(x.why || "").slice(0, 200), mostWanted: false, status: "idea", claimedBy: "", paidBy: "", addedBy: S.me || "", createdAt: stamp(), updatedAt: stamp() };
    if (await write(() => items().add(body))) { x.added = true; render(); toast(L.isSibling(r) ? `Saved under wraps. ${r} won't see it.` : `Added to ${r}'s list`); }
    return;
  }

  /* carried-over ideas */
  if (a === "tidy") { G.tidySheet(); return; }
  const retidy = () => { if (L.oldIdeas().length) G.tidySheet(); else { closeSheet(); toast("All tidy"); } render(); };
  if (a === "tidykeep") { if (await write(() => items().doc(id).update({ reviewedYear: S.year }))) { if (it) it.reviewedYear = S.year; retidy(); } return; }
  if (a === "tidydrop" && it) { const ownTaken = S.me === it.for && L.isSibling(it.for) && it.status !== "idea"; if (await write(() => ownTaken ? items().doc(id).update({ hiddenByOwner: true }) : items().doc(id).delete())) { if (ownTaken) it.hiddenByOwner = true; else S.items = S.items.filter(x => x.id !== id); retidy(); } return; }
  if (a === "tidykeepall") { const ids = L.oldIdeas().map(i => i.id); for (const x of ids) { await write(() => items().doc(x).update({ reviewedYear: S.year })); const i2 = byId(x); if (i2) i2.reviewedYear = S.year; } closeSheet(); toast("Kept all " + ids.length); render(); return; }

  /* money */
  if (a === "pairall") { const pr = L.pairOf(t.dataset.me || S.me, t.dataset.o); if (!pr) return; if (!confirmTap(t, "Tap again to mark all as paid")) return;
    const open = pr.lines.filter(l => l.kind === "item" && !l.paid);
    let ok = true; for (const l of open) { ok = await write(() => S.db.collection("payments").add({ year: Number(l.i.year), from: l.from, to: l.to, amount: Math.round(l.amt * 100) / 100, itemId: l.i.id, note: "Share of " + l.i.title, date: stamp().slice(0, 10), by: S.me || "", createdAt: stamp() })) && ok; }
    if (ok) toast("All marked as paid"); return; }
  if (a === "pay") { M.paySheet(t.dataset.from, t.dataset.to, t.dataset.amt); return; }
  if (a === "delpay") { if (!t.dataset.step) { t.dataset.step = "2"; t.classList.add("armed"); t.setAttribute("aria-label", "Tap again to remove this payment"); toast("Tap the cross again to remove it"); return; } await write(() => S.db.collection("payments").doc(id).delete()); return; }
  if (a === "withdraw") { if (!confirmTap(t, "Tap again to withdraw")) return; await write(() => S.db.collection("proposals").doc(id).update({ status: "withdrawn", updatedAt: stamp() }), $("#propErr")); return; }
  if (a === "accept") {
    const pr = S.proposals.find(x => x.id === id); if (!pr) return; t.disabled = true;
    const all = PEOPLE.every(x => Object.assign({}, pr.approvals || {}, { [S.me]: true })[x]);
    const ok = await write(() => S.db.collection("proposals").doc(pr.id).update({ approvals: { [S.me]: true }, updatedAt: stamp() }), $("#propErr"));
    if (ok && all) confetti(160);
    if (ok) toast(all ? "Everyone agreed. The new settings apply from " + pr.fromYear + "." : "Accepted. Waiting for the others."); else t.disabled = false;
    return;
  }

  /* quick questions */
  const focusOn = sel => { const el = $(sel); if (el) el.focus({ preventScroll: true }); };
  const nextIn = () => { render(); const c = $(".qcard"); if (c) c.classList.add("qin"); focusOn("#qText"); };
  if (a === "qpick") {
    const qu = Q.questionById(t.dataset.q), n = Number(t.dataset.n); if (!qu || !qu.options[n] || S.readonly) return;
    const aid = Q.answerId(qu.id, S.me), body = Q.newAnswer(qu, n, stamp());
    S.qNow = qu.id; S.qRedo = null;   /* stay on this question to show what the others said */
    if (await write(() => S.db.doc("answers/" + aid).set(body))) { S.answers = S.answers.filter(x => x.id !== aid).concat([Object.assign({ id: aid }, body)]); render(); focusOn("#qNext"); }
    return;
  }
  if (a === "qweight") {
    const cur = Q.myAnswer(t.dataset.q); if (!cur || S.readonly) return; const w = cur.weight === t.dataset.w ? "" : t.dataset.w;
    if (await write(() => S.db.doc("answers/" + cur.id).update({ weight: w, updatedAt: stamp() }))) { cur.weight = w; render(); focusOn("#qw-" + t.dataset.w); }
    return;
  }
  if (a === "qnext") { S.qNow = null; S.qRedo = null; nextIn(); return; }
  if (a === "qskip") { QV.skip(t.dataset.q); S.qNow = null; nextIn(); return; }
  if (a === "qredo") { S.qNow = S.qRedo = t.dataset.q; render(); focusOn(".qopt[aria-pressed=true], .qopt"); return; }
  if (a === "qcancel") { S.qRedo = null; render(); focusOn("#qRedo"); return; }
  if (a === "qhide") { QV.hideToday(); S.qNow = null; render(); toast("Hidden for today. They're always under You."); return; }
  if (a === "askkind") { S.askKind = t.dataset.k; document.querySelectorAll('[data-act="askkind"]').forEach(b => b.setAttribute("aria-checked", String(b.dataset.k === S.askKind))); $("#askOwn").hidden = S.askKind !== "own"; if (S.askKind === "own") focusOn("#ask-o1"); return; }
  if (a === "qdel") {
    const qu = Q.questionById(id); if (!Q.canWithdraw(qu)) return; if (!confirmTap(t, "Tap again to withdraw")) return;
    const aid = Q.answerId(id, S.me);
    if (await write(async () => { await S.db.collection("questions").doc(id).delete(); if (Q.myAnswer(id)) await S.db.doc("answers/" + aid).delete(); })) { S.questions = S.questions.filter(x => x.id !== id); S.answers = S.answers.filter(x => x.id !== aid); render(); toast("Question withdrawn"); }
    return;
  }

  /* feedback */
  if (a === "fbkind") { S.fbKind = t.dataset.k; document.querySelectorAll('[data-act="fbkind"]').forEach(b => b.setAttribute("aria-checked", String(b.dataset.k === S.fbKind))); return; }
  const refb = () => { const el = $("#fbList"); if (el) el.innerHTML = Y.feedbackList(); };
  if (a === "fbvote") { const x = S.feedback.find(f => f.id === id); if (!x) return; const on = !(x.votes || {})[S.me]; if (await write(() => S.db.collection("feedback").doc(x.id).update({ votes: { [S.me]: on } }))) { x.votes = Object.assign({}, x.votes, { [S.me]: on }); refb(); } return; }
  if (a === "fbdel") { if (!confirmTap(t, "Tap again to delete")) return; if (await write(() => S.db.collection("feedback").doc(id).delete())) { S.feedback = S.feedback.filter(f => f.id !== id); refb(); } return; }
});

/* ---------- typing and picking ---------- */
document.addEventListener("input", ev => {
  const el = ev.target;
  if (el.id && el.id.startsWith("s-")) M.updateSums();
  if (el.id === "srch") $("#srchRes").innerHTML = G.searchResults(el.value);
  if (el.id === "f-title") { const fm = $("#itemForm"); if (fm) delete fm.dataset.dupOk; }
});
document.addEventListener("paste", ev => { if (ev.target.id === "f-link") setTimeout(autofill, 50); });
document.addEventListener("change", async ev => {
  const el = ev.target;
  if (el.id === "year") { S.year = Number(el.value); store("gift-year", String(S.year)); render({ force: true }); return; }
  if (el.id === "snowToggle") { store("gift-snow", el.checked ? "on" : "off"); if (restartSnow) restartSnow(); return; }
  if (el.id === "f-link") { autofill(); return; }
  if (el.name === "for" && el.type === "radio") { const h = $("#forHint"); if (h) h.textContent = G.forHint(el.value); const fm = $("#itemForm"); if (fm) delete fm.dataset.dupOk; const pv = $("#f-preview"); if (pv) pv.style.setProperty("--c", `var(--p-${el.value})`); return; }
  if (el.id === "th-p" && el.files && el.files[0]) {
    const prev = $("#th-prev"), e = $("#thErr"); prev.innerHTML = `<p class="hint">Uploading…</p>`;
    try { const res = await S.assets.upload(await shrinkImage(el.files[0])); S.thanksPhoto = res.url; S.thanksPhotoId = res.id; prev.innerHTML = `<img src="${esc(S.thanksPhoto)}" alt="" class="photo">`; }
    catch (err) { prev.innerHTML = ""; if (e) e.textContent = "That photo couldn't be uploaded. Try a smaller one."; }
    return;
  }
  if (el.id === "f-photo" && el.files && el.files[0]) {
    const e = $("#itemErr"), lab = el.closest("label").querySelector("span"); lab.textContent = "Uploading…";
    try { const res = await S.assets.upload(await shrinkImage(el.files[0])); setPhoto(res.url); lab.textContent = "Change photo"; }
    catch (err) { lab.textContent = "Add a photo"; if (e) e.textContent = "That photo couldn't be uploaded. Try a smaller one."; }
  }
});

/* ---------- forms ---------- */
document.addEventListener("submit", async ev => {
  ev.preventDefault(); const f = ev.target; const d = Object.fromEntries(new FormData(f).entries());
  const btn = f.querySelector("button[type=submit]");
  if (["signinForm", "createForm", "resetForm", "pwForm"].includes(f.id)) {
    const err = f.querySelector(".err");
    if (!RB()) { err.textContent = "Still connecting. Try again in a moment."; return; }
    const email = (d.email || "").trim(); btn.disabled = true; err.textContent = "";
    try {
      if (f.id === "signinForm") { S.login.email = email; S.justSignedIn = true; await RB().signIn(email, d.pw || ""); return; }
      if (f.id === "resetForm") { await RB().resetPassword(email); S.login = { step: "signin", email, msg: "" }; render(); toast("Reset link sent to " + email + ". Check your inbox (and junk)."); return; }
      const pw = d.pw || "";
      if (pw.length < 6) { err.textContent = "Use at least 6 characters."; btn.disabled = false; return; }
      if (f.id === "createForm") { if (pw !== d.pw2) { err.textContent = "The two passwords don't match."; btn.disabled = false; return; } S.login.email = email; S.justSignedIn = true; await RB().signUp(email, pw); return; }
      if (f.id === "pwForm") { await RB().changePassword(d.old || "", pw); leave(f.dataset.back); toast("Password changed"); return; }
    } catch (e) { err.textContent = f.id === "pwForm" && /invalid-credential|wrong-password/.test((e && e.code) || "") ? "Your current password isn't right." : authMsg(e); btn.disabled = false; }
    return;
  }
  if (f.id === "itemForm") {
    const err = $("#itemErr"), title = (d.title || "").trim(); if (!title) { err.textContent = "Give it a name."; $("#f-title").focus(); return; }
    const link = (d.link || "").trim(); if (link && !safeUrl(link)) { err.textContent = "That link doesn't look right. It should start with https://"; return; }
    const price = d.price === "" || d.price == null ? null : Math.round(Number(d.price) * 100) / 100;
    const body = { for: d.for, title, link, price, note: (d.note || "").trim(), mostWanted: d.mostWanted === "on", image: safeUrl(d.image || "") || "", updatedAt: stamp() };
    if (f.dataset.id) { if (await write(() => items().doc(f.dataset.id).update(body), err)) { leave(f.dataset.back); toast("Saved"); } return; }
    if (!f.dataset.dupOk) {
      const pool = (d.for === S.me && L.isSibling(d.for)) ? L.shownItems(d.for) : L.listItems().filter(x => x.for === d.for); const dup = pool.find(x => L.similar(x.title, title));
      if (dup) { f.dataset.dupOk = "1"; err.textContent = `This looks like “${dup.title}”, which is already on ${d.for === S.me ? "your" : poss(d.for)} list. Tap Add again to add it anyway.`; return; }
    }
    Object.assign(body, { year: S.year, status: "idea", claimedBy: "", paidBy: "", addedBy: S.me || "", createdAt: stamp() });
    if (await write(() => items().add(body), err)) {
      const surprise = L.isSibling(d.for) && d.for !== S.me, home = "#/p/" + (d.for === "Parents" ? "Mum" : d.for) + (surprise ? "/surprises" : "");
      location.replace(home); toast(d.for === S.me ? "Added to your wish list" : surprise ? `Saved under wraps for ${d.for}` : `Added to ${poss(d.for)} list`);
    }
    return;
  }
  if (f.id === "cmtForm") {
    const it = byId(f.dataset.id), inp = $("#cmt-t"), text = (inp.value || "").trim(); if (!it || !text) return;
    const body = { itemId: it.id, for: it.for, by: S.me, text, at: stamp() }; inp.value = "";
    if (!(await write(() => S.db.collection("comments").add(body)))) inp.value = text;
    return;
  }
  if (f.id === "aiForm") { aiIdeas(f.dataset.r, (d.hint || "").trim()); return; }
  if (f.id === "rankForm") {
    const r = f.dataset.r, err = $("#rkErr"); if (!S.rankDraft.length) { err.textContent = "Tap at least one idea."; return; }
    const body = { year: S.year, for: r, voter: S.me, ids: S.rankDraft.slice(0, 3), at: stamp() }, pid = L.pickDocId(r, S.me);
    if (await write(() => S.db.doc("picks/" + pid).set(body), err)) { S.picks = S.picks.filter(x => x.id !== pid).concat([Object.assign({ id: pid }, body)]); closeSheet(); render(); const tp = L.topPickId(r); toast(tp ? "Saved. Top pick: " + (byId(tp) || {}).title : "Saved your top 3"); }
    return;
  }
  if (f.id === "askForm") {
    const err = $("#askErr"); let nq;
    try { nq = Q.newQuestion(d.text, S.askKind === "own" ? [d.o1, d.o2, d.o3, d.o4] : ["Yes", "No"]); } catch (e) { err.textContent = e.message; return; }
    if (await write(() => S.db.collection("questions").add(Object.assign(nq, { by: S.me, createdAt: stamp() })), err)) { S.askKind = "yesno"; leave(f.dataset.back); toast("Asked. Answer it yourself to see what the others say."); }
    return;
  }
  if (f.id === "fbForm") {
    const err = $("#fbErr"), text = (d.text || "").trim(); if (!text) { err.textContent = "Write a few words first."; return; }
    const body = { kind: S.fbKind || "idea", text, by: S.me || "", at: stamp(), status: "new", votes: {}, view: location.hash, year: S.year };
    if (await write(() => S.db.collection("feedback").add(body), err)) { S.fbKind = "idea"; f.reset(); render({ force: true }); toast("Thanks. Feedback sent."); }
    return;
  }
  if (f.id === "thanksForm") {
    const err = $("#thErr"), text = (d.text || "").trim(); if (!text && !S.thanksPhoto) { err.textContent = "Add a message or a photo."; return; }
    const it = byId(f.dataset.id); if (!it || !L.canRate(it)) return;
    if (await write(() => items().doc(it.id).update({ thanks: { text, photo: S.thanksPhoto || "", photoId: S.thanksPhotoId || "", by: S.me, at: stamp() }, updatedAt: stamp() }), err)) { closeSheet(); confetti(60); toast(L.isSibling(it.for) ? "Thanks sent. The others will see it." : "Saved"); }
    return;
  }
  if (f.id === "rateForm") {
    const err = $("#rtErr"); if (!S.rateDraft.stars) { err.textContent = "Tap the stars to give it a score."; return; }
    const it = byId(f.dataset.id); if (!it || !L.canRate(it)) { err.textContent = "You can't rate this one."; return; }
    if (await write(() => items().doc(it.id).update({ rating: { stars: S.rateDraft.stars, tags: S.rateDraft.tags, comment: (d.comment || "").trim(), by: S.me, at: stamp() }, updatedAt: stamp() }), err)) { closeSheet(); if (S.rateDraft.stars >= 4) confetti(70); toast("Thanks. That helps everyone choose better."); }
    return;
  }
  if (f.id === "prefsForm") {
    const err = $("#pfErr"), r = f.dataset.r; if (!RECIPS.includes(r) || !L.canEditProfile(r)) return;
    if ((d.bd && !d.bm) || (!d.bd && d.bm)) { err.textContent = "Pick both the day and the month for the birthday, or leave both blank."; return; }
    if (d.bd && d.bm) { const test = new Date(2024, Number(d.bm) - 1, Number(d.bd)); if (test.getMonth() !== Number(d.bm) - 1) { err.textContent = "That date doesn't exist. Check the day and month."; return; } }
    const sizes = {}, favs = {}; L.SIZE_FIELDS.forEach(([k]) => { const v = (d["s_" + k] || "").trim(); if (v) sizes[k] = v; }); L.FAV_FIELDS.forEach(([k]) => { const v = (d["f_" + k] || "").trim(); if (v) favs[k] = v; });
    const body = { sizes, favs, dislikes: (d.dislikes || "").trim(), text: (d.text || "").trim(), birthday: d.bd && d.bm ? String(d.bm).padStart(2, "0") + "-" + String(d.bd).padStart(2, "0") : "", updatedAt: stamp(), by: S.me };
    if (r === S.me || (S.prefs[r] || {}).profileDone) body.profileDone = true;
    if (await write(() => S.db.doc("prefs/" + r).set(body), err)) { S.prefs[r] = body; if (f.dataset.onboarding) S.onboardDone = true; leave(f.dataset.back); toast(f.dataset.onboarding ? "Thanks. Now a quick look around." : "Profile saved"); if (f.dataset.onboarding) setTimeout(maybeIntro, 400); }
    return;
  }
  if (f.id === "boughtForm") {
    const err = $("#mErr"), price = Math.round(Number(d.price) * 100) / 100, it = byId(f.dataset.id); if (!it) return; if (!(price > 0)) { err.textContent = "Enter what was paid."; return; }
    const was = it.status === "bought";
    const body = Object.assign({ status: "bought", price, paidBy: d.paidBy, claimedBy: d.paidBy, updatedAt: stamp() }, L.parseOcc(d.occasion, was ? Number(it.year) : S.year));
    if (await write(() => items().doc(it.id).update(body), err)) {
      if (d.monzo === "on") {
        const after = Object.assign({}, it, body);
        for (const s of L.sharesOf(after)) {
          if (s.p === after.paidBy) continue;
          const amt = Math.round(s.amt * 100) / 100, pm = L.sharePayment(after, s.p);
          if (pm && pm.to === after.paidBy && Math.abs(Number(pm.amount) - amt) < 0.005) continue;
          if (pm) await write(() => S.db.collection("payments").doc(pm.id).delete());
          await write(() => S.db.collection("payments").add({ year: Number(after.year), from: s.p, to: after.paidBy, amount: amt, itemId: it.id, note: "Monzo split · " + it.title, date: stamp().slice(0, 10), by: S.me || "", createdAt: stamp() }));
        }
      }
      closeSheet(); if (was) toast("Saved"); else wrapFx(it.for === "Parents" ? "Mum" : it.for, "Wrapped for " + label(it.for));
    }
    return;
  }
  if (f.id === "payForm") {
    const err = $("#pErr"), amount = Math.round(Number(d.amount) * 100) / 100;
    if (d.from === d.to) { err.textContent = "Pick two different people."; return; } if (!(amount > 0)) { err.textContent = "Enter an amount."; return; }
    if (await write(() => S.db.collection("payments").add({ year: S.year, from: d.from, to: d.to, amount, date: d.date || "", note: (d.note || "").trim(), createdAt: stamp() }), err)) { closeSheet(); setTimeout(() => { if (!L.ledger().transfers.length) { confetti(160); toast("Everyone's square. Nice."); } else toast("Payment saved"); }, 400); }
    return;
  }
  if (f.id === "cfgForm") {
    const err = $("#cfgErr"), budgets = {}, splits = {};
    for (const r of RECIPS) { budgets[r] = Math.max(0, Number(d["b-" + r]) || 0); splits[r] = {}; let s = 0; for (const p of PEOPLE) { if (p === r) continue; const v = Number(d[`s-${r}-${p}`]) || 0; if (v < 0) { err.textContent = "Shares can't be negative."; return; } splits[r][p] = v; s += v; } if (Math.abs(s - 100) > 0.01) { err.textContent = `${poss(r)} shares add up to ${Math.round(s * 100) / 100}%. Make them 100%.`; return; } }
    const replaces = f.dataset.replaces, op = L.openProposal();
    if (op && op.id !== replaces) { err.textContent = "Someone has already suggested a change. Answer that one first."; return; }
    const body = { status: "open", by: S.me, createdAt: stamp(), fromYear: Number(d.fromYear) || NOW_YEAR, budgets, splits, carry: d.carry === "on", note: (d.note || "").trim(), approvals: { [S.me]: true }, replaces: replaces || "" };
    if (await write(async () => { await S.db.collection("proposals").add(body); if (replaces) await S.db.collection("proposals").doc(replaces).update({ status: "replaced", updatedAt: stamp() }); }, err)) { leave(f.dataset.back); toast("Sent. The others will be asked to accept it."); }
  }
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && sheetOpen()) closeSheet(); });

/* ---------- touch: drag a sheet down to close it; swipe from the left edge to go back (installed iPhone app) ---------- */
(function gestures() {
  let sx = 0, sy = 0, edge = false, el = null, y0 = 0, dy = 0;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  document.addEventListener("touchstart", e => {
    if (e.touches.length !== 1) { el = null; edge = false; return; }
    const t = e.touches[0]; sx = t.clientX; sy = t.clientY; edge = ios && sx < 24;
    const s = e.target.closest(".sheet"); el = s && s.scrollTop <= 0 ? s : null; y0 = sy; dy = 0;
  }, { passive: true });
  document.addEventListener("touchmove", e => { if (!el) return; dy = Math.max(0, e.touches[0].clientY - y0); if (dy > 8) { el.style.transform = `translateY(${dy}px)`; el.style.transition = "none"; } }, { passive: true });
  document.addEventListener("touchend", e => {
    if (el) { const s = el; el = null; s.style.transition = "transform .2s ease"; if (dy > 110) { s.style.transform = "translateY(100%)"; setTimeout(() => closeSheet(), 180); } else s.style.transform = ""; return; }
    const t = e.changedTouches[0]; if (edge && t.clientX - sx > 70 && Math.abs(t.clientY - sy) < 60 && (sheetOpen() || stack.length > 1)) history.back();
  }, { passive: true });
})();

/* ---------- updates ---------- */
let lastUpdCheck = "";
async function checkUpdate(manual) {
  lastUpdCheck = todayDate().toDateString();
  try {
    const r = await fetch("version.json?t=" + Date.now(), { cache: "no-store" }); if (!r.ok) return null;
    const v = await r.json();
    if (v && v.version && !Y.IS_DEV && v.version !== Y.APP_VERSION) { $("#updBar").innerHTML = `<div class="updbar" role="alert"><span><b>A new version of Ribbon is ready</b>${v.notes ? `<small>${esc(v.notes)}</small>` : ""}</span><button type="button" class="btn small" data-act="doupdate">Update</button><button type="button" class="x" data-act="updlater" aria-label="Later">${ICON.close}</button></div>`; return v; }
  } catch (e) { if (manual) toast("Couldn't check for updates. Check your connection."); return "err"; }
  return null;
}
async function doUpdate() { try { const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (reg) await reg.update(); } catch (e) { /* reload anyway */ } location.reload(); }
function scheduleMidnight() { const n = new Date(), next = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 0, 5); setTimeout(() => { checkUpdate(false); scheduleMidnight(); }, next - n); }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && lastUpdCheck !== todayDate().toDateString()) checkUpdate(false); });

/* ---------- reminders on this phone ---------- */
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
function pushState() {
  if (!RB()) return "loading";
  if (isIOS() && !standalone()) return "install";
  if (!RB().pushSupported) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  if (Notification.permission === "granted" && store("ribbon-push-token")) return "on";
  return "off";
}

/* ---------- one-time import from the old app ---------- */
async function importOld(file) {
  if (!file) return;
  try {
    const j = JSON.parse(await file.text());
    if (!j || !j.collections || !Array.isArray(j.collections.items)) throw new Error("shape");
    const n = Object.values(j.collections).reduce((a, c) => a + (Array.isArray(c) ? c.length : 0), 0);
    toast("Importing " + n + " records…"); await RB().importAll(j, S.me);
    confetti(120); toast("Imported " + n + " records from the old app");
  } catch (e) { toast(e && e.message === "shape" ? "That file isn't an export from the old app." : "The import didn't work. Try again."); }
}

/* ---------- something shared to Ribbon (Android share menu, or the Chrome extension's fallback) ---------- */
let pendingShare = null;
try {
  const q = new URLSearchParams(location.search);
  if (q.has("share")) {
    const title = q.get("title") || "", text = q.get("text") || "", url = q.get("url") || "";
    const m = [url, text, title].filter(Boolean).join(" ").match(/https?:\/\/[^\s<>"']+/i); const link = m ? m[0].replace(/[).,]+$/, "") : "";
    let t = title.trim(); const rest = text.replace(link, "").trim(); if (!t || /^https?:/i.test(t)) t = rest;
    pendingShare = { link, title: t.replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim().slice(0, 140) };
    history.replaceState(null, "", location.pathname);
  }
} catch (e) { /* nothing shared */ }
function openPendingShare() {
  if (!pendingShare || !S.me) return; const p = pendingShare; pendingShare = null;
  if (!p.link && !p.title) { toast("Nothing to add from that share."); return; }
  location.hash = "#/add?" + new URLSearchParams(Object.fromEntries(Object.entries({ link: p.link, title: p.title }).filter(([, v]) => v))).toString();
}

/* ---------- connect ---------- */
const restartSnow = startSnow();
render();
(async function connect() {
  const ok = await new Promise(res => { if (RB()) return res(true); window.addEventListener("rb-ready", () => res(true), { once: true }); window.addEventListener("rb-failed", () => res(false), { once: true }); setTimeout(() => res(!!RB()), 20000); });
  if (!ok) { S.err = "Couldn't start Ribbon. Check your connection, then close and reopen the app."; S.authReady = true; render(); return; }
  const db = RB().db; S.db = db; S.sample = RB().sample; S.downloads = RB().downloads; S.assets = RB().assets;
  document.documentElement.classList.toggle("demo", !!RB().demo);
  checkUpdate(false); scheduleMidnight();
  let subs = [], timer = null;
  const stop = () => { subs.forEach(u => { try { u(); } catch (e) { /* already stopped */ } }); subs = []; clearTimeout(timer); };
  const KEYS = ["config", "items", "payments", "profiles", "proposals", "prefs"];
  const done = () => { if (KEYS.every(k => S.loaded[k])) { clearTimeout(timer); S.stale = false; } render(); };
  const asList = s => s.docs.map(d => Object.assign({ id: d.id }, d.data()));
  const asMap = s => { const m = {}; s.docs.forEach(d => { m[d.id] = d.data(); }); return m; };
  const H = {
    config: s => { S.config = s.exists ? s.data() : null; S.loaded.config = true; if (S.loaded.proposals) S.proposals.forEach(applyIfAgreed); },
    items: s => { S.items = asList(s); S.loaded.items = true; },
    payments: s => { S.payments = asList(s); S.loaded.payments = true; },
    proposals: s => { S.proposals = asList(s); S.loaded.proposals = true; if (S.loaded.config) S.proposals.forEach(applyIfAgreed); },
    prefs: s => { S.prefs = asMap(s); S.loaded.prefs = true; },
    profiles: s => { S.profiles = asMap(s); S.loaded.profiles = true; }
  };
  const REF = { config: () => db.doc("config/main"), items: () => db.collection("items"), payments: () => db.collection("payments"), proposals: () => db.collection("proposals").where("status", "==", "open"), prefs: () => db.collection("prefs"), profiles: () => db.collection("profiles") };
  function start() {
    stop(); S.stale = false; S.err = "";
    timer = setTimeout(() => { S.stale = true; render(); }, 12000);
    const soft = (ref, cb) => { try { subs.push(ref.onSnapshot(cb, () => {})); } catch (e) { /* optional data */ } };
    soft(db.collection("comments"), s => { S.comments = asList(s); render(); });
    soft(db.collection("picks"), s => { S.picks = asList(s); render(); });
    soft(db.collection("feedback"), s => { S.feedback = asList(s); render(); });
    soft(db.collection("questions"), s => { S.questions = asList(s); render(); });
    soft(db.collection("answers"), s => { S.answers = asList(s); render(); });
    soft(db.collection("accessTokens").where("uid", "==", S.uid), s => { S.tokens = asList(s); render(); });
    soft(db.doc("meta/import"), s => { S.importDone = !!s.exists; });
    KEYS.forEach(k => { try { subs.push(REF[k]().onSnapshot(s => { try { H[k](s); } catch (err) { /* keep the last good data */ } done(); }, e => { S.err = "Lost connection to the shared lists (" + ((e && e.code) || "unknown") + "). Close and reopen the app to try again."; render(); })); } catch (err) { /* keep going */ } });
  }
  RB().onAuth(async user => {
    if (!user) { stop(); S.me = null; S.uid = null; S.authReady = true; Object.keys(S.loaded).forEach(k => { S.loaded[k] = false; }); render(); return; }
    S.uid = user.uid; S.email = user.email || "";
    let name = null;
    try { name = await RB().memberName(); } catch (e) { S.authReady = true; S.login = { step: "signin", email: S.email, msg: e && e.code === "unavailable" ? "No connection. Check your internet and try again." : "Couldn't finish signing in. Try again." }; RB().signOut(); render(); return; }
    S.authReady = true;
    if (!name) { S.me = null; S.login = { step: "notallowed", msg: "" }; render(); return; }
    S.me = name; if (S.justSignedIn) { S.justSignedIn = false; toast("Welcome, " + name); }
    start(); render(); setTimeout(openPendingShare, 400);
    if (pushState() === "on") RB().refreshPush(name).catch(() => {});
  });
})();
