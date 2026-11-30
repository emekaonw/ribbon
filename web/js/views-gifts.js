/* Pages for browsing and managing gifts: the people picker, a person's list, a gift, and the add/edit form. */
import { S, PEOPLE, RECIPS, NOW_YEAR, esc, gbp, quid, label, poss, safeUrl, host, byId, store, todayDate } from "./state.js";
import * as L from "./logic.js";
import { ICON, avatar, giftCard, picture, statusChip, stars, openSheet } from "./ui.js";

/* ---------- small shared pieces ---------- */
export function yearSelect() {
  const ys = new Set([NOW_YEAR, NOW_YEAR + 1, S.year]); S.items.forEach(i => ys.add(Number(i.year))); S.payments.forEach(p => ys.add(Number(p.year)));
  return `<label class="yearsel"><span class="sr">Year</span><select id="year">${[...ys].filter(Boolean).sort((a, b) => b - a).map(y => `<option value="${y}" ${y === S.year ? "selected" : ""}>${y}</option>`).join("")}</select>${ICON.down}</label>`;
}
export const bar = (left, title, right) => `<header class="bar">${left || ""}<span class="bartitle">${title || ""}</span>${right || `<span class="iconbtn ghosted"></span>`}</header>`;
export const backBtn = (href, text = "Back") => `<a class="iconbtn" href="${esc(href)}" data-back aria-label="${esc(text)}">${ICON.back}</a>`;
export const empty = (title, body, action = "") => `<div class="empty"><span class="emptyicon">${ICON.gift}</span><b>${title}</b>${body ? `<p>${body}</p>` : ""}${action}</div>`;
export function notFound(msg) { return bar(backBtn("#/"), "") + `<div class="pad">${empty(msg || "That page isn't here", "It may have been removed.", `<a class="btn soft" href="#/">Back to everyone</a>`)}</div>`; }
const dismissed = k => store("ribbon-x-" + k) === "1";

/* ---------- home: who are you shopping for? ---------- */
function personCaption(r, season) {
  const b = L.bdayText(r, true); if (b) return [b, "hot"];
  if (season && L.sortedFor(r)) return ["Sorted for Christmas", "done"];
  const n = L.shownItems(r).filter(i => i.status !== "bought").length;
  return [n ? `${n} idea${n === 1 ? "" : "s"}` : "No ideas yet", ""];
}
function personTile(r, season) {
  const [cap, cls] = personCaption(r, season);
  const tick = season && L.sortedFor(r) ? `<span class="tick">${ICON.check}</span>` : "";
  return `<a class="person" href="#/p/${r}" style="--c:var(--p-${r})">${avatar(r, "xl", tick)}<b>${esc(r)}</b><small class="${cls}">${esc(cap)}</small></a>`;
}
function inboxHtml() {
  const tasks = L.inbox().filter(t => !dismissed(t.k));
  if (S.pushPrompt) tasks.push(S.pushPrompt);
  if (!tasks.length) return "";
  const shown = S.inboxAll ? tasks : tasks.slice(0, 3);
  return `<section class="block"><h2 class="kicker">For you</h2><div class="tasks">${shown.map(t => `<div class="task ${t.tone || ""}">
      ${t.who ? avatar(t.who, "s") : `<span class="taskdot" aria-hidden="true"></span>`}
      <div class="tasktext"><b>${esc(t.title)}</b><span>${esc(t.body)}</span></div>
      ${t.href ? `<a class="btn soft small" href="${esc(t.href)}">${esc(t.act)}</a>` : `<button type="button" class="btn soft small" data-act="${esc(t.action)}">${esc(t.act)}</button>`}
      <button type="button" class="x" data-act="dismiss" data-k="${esc(t.k)}" aria-label="Dismiss">${ICON.close}</button>
    </div>`).join("")}</div>${tasks.length > 3 && !S.inboxAll ? `<button type="button" class="linkbtn" data-act="inboxall">Show ${tasks.length - 3} more</button>` : ""}</section>`;
}
/* extra: the quick question, built by views-questions.js and passed in so this file needn't import it. */
export function viewPeople(extra = "") {
  const others = RECIPS.filter(r => r !== S.me);
  const season = L.inXmasSeason() && todayDate().getMonth() !== 0;
  const mine = L.shownItems(S.me).filter(i => !L.isGiven(i)).length;
  const pg = season ? L.xmasProgress() : null;
  const stages = pg && (pg.post + pg.toWrap + pg.wrapped) ? [pg.post && `${pg.post} on order`, pg.toWrap && `${pg.toWrap} to wrap`, pg.wrapped && `${pg.wrapped} wrapped`].filter(Boolean).join(" · ") : "";
  return `<header class="bar"><span class="brand">${ICON.bow}Ribbon</span><span class="grow"></span>${yearSelect()}<a class="iconbtn" href="#/search" aria-label="Search every list">${ICON.search}</a></header>
  <section class="hero">
    ${L.xmasCountdownOn() ? `<p class="kicker gold">${esc(L.countdownText())}</p>` : ""}
    <h1 class="display">Who are you shopping for?</h1>
  </section>
  <nav class="people" aria-label="Whose list">${others.map(r => personTile(r, season)).join("")}</nav>
  ${pg ? `<p class="progress"><b>${pg.done.length} of ${pg.others.length}</b> sorted for Christmas${stages ? `<span> · ${stages}</span>` : ""}</p>` : ""}
  <a class="merow" href="#/p/${S.me}" style="--c:var(--p-${S.me})">${avatar(S.me, "m")}<span><b>Your wish list</b><small>${mine ? `${mine} idea${mine === 1 ? "" : "s"} for the others to choose from` : "Tell the others what you'd like"}</small></span>${ICON.right}</a>
  ${inboxHtml()}${extra}`;
}

/* ---------- switching person without going home ---------- */
export function switcherSheet(current) {
  openSheet(`<h2>Switch list</h2><div class="switch">${RECIPS.map(r => `<a class="switchrow" href="#/p/${r}" data-go ${r === current ? `aria-current="page"` : ""} style="--c:var(--p-${r})">${avatar(r, "m")}<span><b>${r === S.me ? "Your wish list" : esc(r)}</b><small>${esc(personCaption(r, false)[0])}</small></span>${r === current ? ICON.check : ""}</a>`).join("")}</div>`);
}

/* ---------- one person's list ---------- */
function budgetLine(r) {
  const bi = L.budgetInfo(r), sp = L.spendFor(r), b = bi.total, ov = L.overState(sp.bought, b);
  const pct = b ? Math.min(100, sp.bought / b * 100) : 0;
  const text = L.hiddenFor(r) ? `Allowance ${quid(b)} · ${Math.round(pct)}% used`
    : ov ? `<span class="${ov === "over" ? "neg" : "amber"}">${quid(sp.bought - b)} over the ${quid(b)} budget</span>`
    : `${quid(sp.bought)} of ${quid(b)} spent${sp.planned ? ` · ${quid(sp.planned)} claimed` : ""}`;
  return `<a class="budget" href="#/money"><span class="sr">Budget: </span><span>${text}</span><span class="meter ${ov}"><i style="width:${pct}%"></i></span></a>`;
}
const sortForBuying = (a, b) => ({ idea: 0, claimed: 1, bought: 2 }[a.status] - { idea: 0, claimed: 1, bought: 2 }[b.status]) || ((b.mostWanted ? 1 : 0) - (a.mostWanted ? 1 : 0)) || String(a.title).localeCompare(b.title);
function rankRow(r) {
  if (S.readonly || !L.votersFor(r).includes(S.me) || L.votable(r).length < 2) return "";
  const mine = L.myPicks(r).length;
  return `<p class="rankrow">${mine ? `You've ranked your top ${mine}.` : "Which would you pick?"} <button type="button" class="linkbtn" data-act="rankpicks" data-r="${r}">${mine ? "Change" : "Rank your top 3"}</button></p>`;
}
/* Bought and not given yet: kept above the tabs, so handing one over is a tap from the list, then a confirmation. */
function waitingShelf(r) {
  const list = L.waitingFor(r); if (!list.length) return "";
  return `<section class="waiting"><h2 class="kicker">Bought, not given yet</h2><div class="card list">${list.map(i => {
    const can = L.canReveal(i) && !S.readonly, sib = L.isSibling(i.for);
    return `<div class="wrow"><a class="hmain" href="#/item/${esc(i.id)}">${picture(i, "thumb")}<span class="htext"><b>${esc(i.title)}</b><span>${esc(L.occasionText(i))}${can || !sib ? "" : " · can be revealed on the day"}</span></span></a>
      ${can ? `<button type="button" class="btn small" data-act="given" data-id="${esc(i.id)}" aria-label="${sib ? "Reveal" : "Mark as given:"} ${esc(i.title)}${sib ? " to " + esc(i.for) : ""}">${sib ? "Reveal" : "Given"}</button>` : ""}</div>`;
  }).join("")}</div></section>`;
}
export function viewPerson(r, tab) {
  if (!RECIPS.includes(r)) return notFound();
  const mine = L.hiddenFor(r), sib = L.isSibling(r);
  const all = L.shownItems(r).filter(i => !L.isGiven(i)); /* given gifts move to History (or Received) */
  const wish = sib ? all.filter(L.visibleOnOwn) : all;
  const surprises = sib && !mine ? all.filter(i => !L.visibleOnOwn(i)) : [];
  const received = mine ? L.receivedFor(r) : [];
  const tabs = mine ? [["wish", "Wish list", wish.length], ["received", "Received", received.length]]
    : sib ? [["wish", "Wish list", wish.length], ["surprises", "Under wraps", surprises.length], ["ideas", "Ideas"], ["history", "History"]]
    : [["wish", "List", wish.length], ["ideas", "Ideas"], ["history", "History"]];
  if (!tabs.some(t => t[0] === tab)) tab = "wish";
  const bd = L.bdayInfo(r);
  let body = "";
  if (!S.loaded.items) body = `<div class="empty"><p>Loading…</p></div>`;
  else if (tab === "wish" || tab === "surprises") {
    const list = (tab === "wish" ? wish : surprises).slice().sort(mine ? (a, b) => ((b.mostWanted ? 1 : 0) - (a.mostWanted ? 1 : 0)) || String(a.title).localeCompare(b.title) : sortForBuying);
    const intro = mine ? "Everyone can see these. You won't see who's getting what."
      : tab === "surprises" ? `${esc(r)} can't see these. Only you and ${esc(PEOPLE.filter(p => p !== r && p !== S.me).join(" and "))} can.`
      : sib ? `What ${esc(r)} has asked for.` : "";
    const none = mine ? empty("Your wish list is empty", "Add a few things you'd like, so the others aren't guessing.")
      : tab === "surprises" ? empty("Nothing under wraps yet", `Add an idea ${esc(r)} hasn't asked for. It stays hidden from them.`)
      : sib ? empty(`${esc(r)} hasn't asked for anything yet`, "You can still add something under wraps.")
      : empty(`No ideas for ${esc(r)} yet`, "Add the first one.");
    body = `${intro ? `<p class="intro">${tab === "surprises" ? ICON.lock : ""}${intro}</p>` : ""}${list.length ? `<div class="grid">${list.map(i => giftCard(i, mine)).join("")}</div>${mine ? "" : rankRow(r)}` : none}`;
  }
  else if (tab === "ideas") body = ideasTab(r);
  else if (tab === "history") body = historyTab(r);
  else if (tab === "received") body = received.length ? `<p class="intro">Rate what you were given. It helps everyone choose better next time.</p><div class="rows">${received.map(historyRow).join("")}</div>` : empty("Nothing here yet", "Gifts show up here once the others mark them as given.");
  const canAdd = !S.readonly && (tab === "wish" || tab === "surprises");
  return `<header class="bar">${backBtn("#/", "Everyone")}<button type="button" class="switcher" data-act="switch" data-r="${r}">${avatar(r, "xs")}<span class="sr">Switch list. Showing </span><span>${mine ? "You" : esc(r)}</span>${ICON.down}</button><a class="iconbtn" href="#/profile/${r}" aria-label="${mine ? "Your" : esc(r) + "'s"} sizes and likes">${ICON.tag}</a></header>
  <section class="phead" style="--c:var(--p-${r})">
    ${avatar(r, "l")}
    <div><h1 class="display">${mine ? "Your wish list" : esc(r)}</h1>
    ${bd && bd.soon ? `<p class="kicker ${bd.urgent ? "warn" : "gold"}">${esc(L.bdayText(r, true))} · ${esc(bd.label)}</p>` : ""}</div>
  </section>
  ${budgetLine(r)}
  ${waitingShelf(r)}
  <div class="tabs" role="tablist">${tabs.map(([k, l, n]) => `<a role="tab" href="#/p/${r}/${k}" data-replace aria-selected="${k === tab}">${l}${n ? `<span class="count">${n}</span>` : ""}</a>`).join("")}</div>
  <section class="tabbody" style="--c:var(--p-${r})">${body}</section>
  ${canAdd ? `<a class="fab" href="#/add?for=${r}">${ICON.plus}<span>Add idea</span></a>` : ""}`;
}

/* ---------- ideas from Claude ---------- */
function ideasTab(r) {
  const t = L.tasteFor(r), ai = S.ai && S.ai.r === r ? S.ai : null, sib = L.isSibling(r);
  let h = `<div class="aihead"><span class="aiicon">${ICON.spark}</span><div><h2>Stuck for ideas?</h2><p>Claude reads ${esc(r)}'s list, sizes and likes, and how past gifts were rated, then suggests things ${esc(r)} doesn't already have.</p></div></div>`;
  if (S.sample === null) return h + `<p class="hint">Ideas aren't available right now.</p>`;
  h += `<form id="aiForm" data-r="${r}" class="aiform"><label class="sr" for="ai-hint">Anything in mind?</label><input id="ai-hint" name="hint" maxlength="120" autocomplete="off" placeholder="Anything in mind? e.g. under £40, for the new flat" value="${esc((ai && ai.hint) || "")}"><button class="btn" type="submit" ${ai && ai.loading ? "disabled" : ""}>${ai && ai.loading ? "Thinking…" : ai && ai.ideas ? "Try again" : "Suggest ideas"}</button></form>`;
  if (ai && ai.err) h += `<p class="err">${esc(ai.err)}</p>`;
  if (ai && ai.loading) h += `<div class="idealist">${[0, 1, 2].map(() => `<div class="idea skeleton"><span></span><span></span></div>`).join("")}</div>`;
  if (ai && ai.ideas) h += `<div class="idealist">${ai.ideas.map((x, k) => `<article class="idea">
      <div class="ideatop"><h3>${esc(x.title)}</h3>${x.price_gbp ? `<span class="price">about ${quid(x.price_gbp)}</span>` : ""}</div>
      <p>${esc(x.why || "")}</p>
      <div class="ideaact"><button type="button" class="btn small ${x.added ? "soft" : ""}" data-act="aiadd" data-k="${k}" ${x.added ? "disabled" : ""}>${x.added ? "Saved" : sib ? "Save under wraps" : "Add to list"}</button><a class="btn small ghost" target="_blank" rel="noopener" href="https://www.google.com/search?tbm=shop&q=${encodeURIComponent(x.title + (x.where && x.where !== "experience" ? " " + x.where : ""))}">Find it ${ICON.out}</a>${x.where ? `<span class="where">${esc(x.where)}</span>` : ""}</div>
    </article>`).join("")}</div><p class="hint">Prices are rough guesses. Check them before buying.</p>`;
  if (t.rated.length) h += `<section class="taste"><h2 class="kicker">What ${esc(r)} has loved</h2>
    ${t.loved.length ? `<p>${t.loved.slice(0, 4).map(i => `${esc(i.title)} ${stars(i.rating.stars)}`).join(" · ")}</p>` : ""}
    ${t.missed.length ? `<p class="muted">Didn't land: ${t.missed.slice(0, 3).map(i => esc(i.title) + ((i.rating.tags || []).length ? ` (${esc(i.rating.tags.join(", ").toLowerCase())})` : "")).join(", ")}</p>` : ""}</section>`;
  return h + `<a class="aside" href="#/you/connect">${ICON.plug}<span><b>Prefer to ask Claude yourself?</b> Connect Ribbon to Claude and it can read these lists and save ideas for you.</span>${ICON.right}</a>`;
}

/* ---------- history ---------- */
function historyRow(i) {
  const rt = i.rating, mine = L.canRate(i);
  return `<article class="hrow"><a class="hmain" href="#/item/${esc(i.id)}">${picture(i, "thumb")}<span class="htext"><b>${esc(i.title)}</b>
      <span>${rt && rt.stars ? stars(rt.stars) + (rt.comment ? ` “${esc(rt.comment)}”` : "") : L.isGiven(i) ? "Not rated yet" : statusChip(i)}</span>
      ${(rt && (rt.tags || []).length) ? `<span class="tags">${rt.tags.map(t => `<span class="tagchip">${esc(t)}</span>`).join("")}</span>` : ""}</span></a>
    ${i.thanks ? `<div class="thanks">${i.thanks.photo ? `<img src="${esc(i.thanks.photo)}" alt="Photo of ${esc(i.title)}" loading="lazy">` : ""}${i.thanks.text ? `<p>“${esc(i.thanks.text)}” <span class="muted">${esc(label(i.thanks.by || i.for))}</span></p>` : ""}</div>` : ""}
    ${mine ? `<div class="hact"><button type="button" class="btn small ${rt && rt.stars ? "soft" : ""}" data-act="rate" data-id="${esc(i.id)}">${rt && rt.stars ? "Change rating" : L.isSibling(i.for) ? "Rate it" : "Rate for " + esc(i.for)}</button><button type="button" class="btn small soft" data-act="thanks" data-id="${esc(i.id)}">${i.thanks ? "Edit thank-you" : L.isSibling(i.for) ? "Say thanks" : "Add a note or photo"}</button></div>` : ""}</article>`;
}
function historyTab(r) {
  const hist = S.items.filter(i => i.for === r && i.status === "bought").sort((a, b) => Number(b.year) - Number(a.year) || String(a.title).localeCompare(b.title));
  if (!hist.length) return empty(`Nothing bought for ${esc(r)} yet`, "Gifts move here once they're marked as given.");
  const t = L.tasteFor(r); const years = [...new Set(hist.map(i => Number(i.year)))];
  return `${t.rated.length ? `<p class="intro">${t.rated.length} rated, ${t.avg.toFixed(1)} out of 5 on average.</p>` : ""}${years.map(y => `<h2 class="kicker yearhead">${y}</h2><div class="rows">${hist.filter(i => Number(i.year) === y).map(historyRow).join("")}</div>`).join("")}`;
}

/* ---------- one gift ---------- */
function stepper(i) {
  const at = L.isGiven(i) ? 3 : i.status === "bought" ? 2 : i.status === "claimed" ? 1 : 0;
  const steps = ["Idea", "Claimed", "Bought", "Given"];
  return `<ol class="steps" aria-label="Progress">${steps.map((s, k) => `<li class="${k < at ? "done" : k === at ? "now" : ""}" ${k === at ? `aria-current="step"` : ""}><span class="dot">${k < at ? ICON.check : ""}</span>${s}</li>`).join("")}</ol>`;
}
function statusText(i) {
  const who = n => n === S.me ? "You" : esc(n || "Someone");
  if (L.isGiven(i)) return `Given to ${i.for === S.me ? "you" : esc(label(i.for))}${i.paidBy ? `, bought by ${who(i.paidBy).toLowerCase() === "you" ? "you" : who(i.paidBy)}` : ""}.`;
  if (i.status === "bought") return `${who(i.paidBy || i.claimedBy)} bought this${i.occasion === "birthday" ? " for the birthday" : " for Christmas"}.${!L.isSibling(i.for) ? "" : L.canReveal(i) ? ` ${esc(i.for)} can't see it until one of you reveals it.` : ` It stays hidden from ${esc(i.for)} until one of you reveals it, from ${esc(L.giftDayText(i))}.`}`;
  if (i.status === "claimed") return `${i.claimedBy === S.me ? "You're" : who(i.claimedBy) + " is"} getting this, so nobody else buys it too.`;
  return "Nobody's getting this yet.";
}
export function commentsHtml(i) {
  const cs = S.comments.filter(c => c.itemId === i.id).sort((a, b) => String(a.at).localeCompare(String(b.at)));
  return cs.length ? cs.map(c => `<div class="cmt ${c.by === S.me ? "mine" : ""}">${c.by === S.me ? "" : avatar(c.by, "xs")}<div><span class="cmtmeta">${esc(c.by === S.me ? "You" : c.by)} · ${esc(new Date(c.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" }))}</span><p>${esc(c.text)}</p></div></div>`).join("") : `<p class="hint">No messages yet. Ask if it's too pricey, or share where it's cheaper.</p>`;
}
export function viewItem(id) {
  const i = byId(id);
  if (!i) return S.loaded.items ? notFound("That gift isn't here any more") : bar(backBtn("#/"), "") + `<div class="empty"><p>Loading…</p></div>`;
  if (!L.visibleToMe(i)) return notFound();
  const hide = L.progressHidden(i), u = safeUrl(i.link), img = safeUrl(i.image), sib = L.isSibling(i.for), mineList = i.for === S.me;
  const backTo = "#/p/" + (i.for === "Parents" ? "Mum" : i.for);
  const kicker = mineList ? (L.isGiven(i) ? "A gift you received" : "On your wish list")
    : L.isSurprise(i) ? `Under wraps for ${esc(i.for)}` : i.for === "Parents" ? "A joint gift for Mum & Dad" : sib ? `On ${esc(i.for)}'s wish list` : `For ${esc(i.for)}`;
  let h = `<header class="bar over">${backBtn(backTo)}<span class="grow"></span>${L.canEdit(i) ? `<a class="btn soft small" href="#/item/${esc(i.id)}/edit">${ICON.edit}Edit</a>` : ""}</header>
  <div class="itemhero ${img ? "" : "none"}" style="--c:var(--p-${esc(i.for)})"><span class="phicon">${ICON.gift}</span>${img ? `<img src="${esc(img)}" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add('none');this.remove()">` : ""}</div>
  <section class="itemmain">
    <p class="kicker">${avatar(i.for, "xs")}${kicker}${i.mostWanted ? `<span class="wanted">${ICON.star}Most wanted</span>` : ""}</p>
    <h1 class="display">${esc(i.title)}</h1>
    ${i.price ? `<p class="bigprice">${gbp(i.price)}</p>` : ""}
    ${i.note ? `<p class="note">${esc(i.note)}</p>` : ""}
    ${u ? `<a class="btn soft shoplink" href="${esc(u)}" target="_blank" rel="noopener">View at ${esc(host(u))}${ICON.out}</a>` : ""}
    <p class="meta">${[i.addedBy && i.addedBy !== i.for ? `Suggested by ${esc(i.addedBy === S.me ? "you" : i.addedBy)}` : "", Number(i.year) < S.year && i.status !== "bought" ? `Carried over from ${esc(i.year)}` : "", !hide && i.hiddenByOwner ? `${esc(i.for)} has since removed this from their list` : ""].filter(Boolean).join(" · ")}</p>
  </section>`;
  if (hide) return h + `<section class="panel"><p class="quiet">${ICON.lock}You won't see whether someone's getting this. That's the surprise.</p></section>`;
  h += `<section class="panel">${stepper(i)}<p class="statustext">${statusText(i)}</p>`;
  if (i.status === "bought") {
    const st = i.stage || "ordered", shares = L.sharesOf(i);
    h += `${L.isGiven(i) ? "" : `<div class="stagepick" role="radiogroup" aria-label="Where is it?">${L.STAGES.map(([k, l]) => `<button type="button" role="radio" aria-checked="${st === k}" data-act="stage" data-id="${esc(i.id)}" data-k="${k}" ${S.readonly ? "disabled" : ""}>${l}</button>`).join("")}</div>`}
      <dl class="facts"><div><dt>Paid</dt><dd>${gbp(i.price)}${i.paidBy ? ` by ${esc(i.paidBy === S.me ? "you" : i.paidBy)}` : ""}</dd></div><div><dt>For</dt><dd>${esc(L.occasionText(i))}</dd></div>
      ${shares.map(s => { const nm = esc(s.p === S.me ? "You" : s.p);
        if (s.p === i.paidBy || !i.paidBy) return `<div><dt>${nm}</dt><dd>${gbp(s.amt)}${s.p === i.paidBy ? " · paid it" : ""}</dd></div>`;
        const pm = L.sharePayment(i, s.p);
        return `<div><dt>${nm}</dt><dd>${gbp(s.amt)} · ${pm ? `paid back ✓ ${S.readonly ? "" : `<button type="button" class="linkbtn" data-act="shareunpaid" data-id="${esc(i.id)}" data-pid="${esc(pm.id)}">Undo</button>`}` : S.readonly ? "owes " + esc(i.paidBy) : `<button type="button" class="linkbtn" data-act="sharepaid" data-id="${esc(i.id)}" data-p="${esc(s.p)}">${s.p === S.me ? "I've paid " + esc(i.paidBy) : "Mark as paid"}</button>`}</dd></div>`; }).join("")}</dl>`;
    if (L.isGiven(i) && i.rating && i.rating.stars) h += `<p class="rated">${stars(i.rating.stars)}${i.rating.comment ? ` “${esc(i.rating.comment)}”` : ""}</p>`;
    if (i.thanks && (i.thanks.text || i.thanks.photo)) h += `<div class="thanks">${i.thanks.photo ? `<img src="${esc(i.thanks.photo)}" alt="Photo of ${esc(i.title)}" loading="lazy">` : ""}${i.thanks.text ? `<p>“${esc(i.thanks.text)}” <span class="muted">${esc(label(i.thanks.by || i.for))}</span></p>` : ""}</div>`;
    if (!S.readonly) h += `<p class="minor"><button type="button" class="linkbtn" data-act="bought" data-id="${esc(i.id)}">Change price, who paid or occasion</button>${L.isGiven(i) ? "" : `<button type="button" class="linkbtn danger" data-act="unbuy" data-id="${esc(i.id)}">Undo purchase</button>`}</p>`;
  }
  h += `</section>`;
  const pk = L.pickScores(i.for).find(s => s.id === i.id);
  if (pk && i.status !== "bought") h += `<section class="panel slim"><p>${L.topPickId(i.for) === i.id ? `<span class="chip top">Top pick</span> ` : ""}${pk.votes.map(v => `${esc(v.voter === S.me ? "You" : v.voter)} ranked it #${v.rank}`).join(" · ")}</p></section>`;
  h += `<section class="panel"><h2 class="kicker">${ICON.chat}Talk it over${sib ? ` <span class="muted">· ${esc(i.for)} can't see this</span>` : ""}</h2><div id="cmts" class="cmts">${commentsHtml(i)}</div>
    ${S.readonly ? "" : `<form id="cmtForm" data-id="${esc(i.id)}" class="cmtform"><input id="cmt-t" name="text" aria-label="Write a message" maxlength="300" autocomplete="off" placeholder="Write a message"><button class="btn small" type="submit">Send</button></form>`}</section>`;
  /* One clear next step, pinned to the bottom of the screen. */
  let cta = "";
  if (!S.readonly) {
    const id2 = esc(i.id);
    if (i.status === "idea") cta = `<button type="button" class="btn big" data-act="claim" data-id="${id2}">I'll get this</button><button type="button" class="btn big soft" data-act="bought" data-id="${id2}">Already bought it</button>`;
    else if (i.status === "claimed") cta = `<button type="button" class="btn big" data-act="bought" data-id="${id2}">Mark as bought</button>${i.claimedBy === S.me ? `<button type="button" class="btn big soft" data-act="unclaim" data-id="${id2}">I'm not getting it</button>` : ""}`;
    else if (L.canReveal(i)) cta = `<button type="button" class="btn big" data-act="given" data-id="${id2}">${sib ? "Reveal to " + esc(i.for) : "Mark as given"}</button>`;
    else if (L.canRate(i)) cta = `<button type="button" class="btn big ${i.rating && i.rating.stars ? "soft" : ""}" data-act="rate" data-id="${id2}">${i.rating && i.rating.stars ? "Change rating" : L.isSibling(i.for) ? "Rate it" : "Rate for " + esc(i.for)}</button><button type="button" class="btn big soft" data-act="thanks" data-id="${id2}">${i.thanks ? "Edit thank-you" : L.isSibling(i.for) ? "Say thanks" : "Add a note or photo"}</button>`;
  }
  return h + (cta ? `<div class="cta"><div class="ctain">${cta}</div></div>` : "");
}

/* ---------- add or edit a gift ---------- */
export function forHint(r) {
  if (r === S.me) return "Goes on your own wish list. Everyone can see it, but you won't see who buys it.";
  if (L.isSibling(r)) return `Under wraps. ${r} won't see it; only the other two will.`;
  if (r === "Parents") return "A joint present for Mum and Dad. It counts half towards each of their budgets.";
  return `Everyone can see ideas for ${r}.`;
}
export function viewItemForm(id, q) {
  const editing = !!id; let i = editing ? byId(id) : null;
  if (editing && !i) return notFound("That gift isn't here any more");
  if (editing && !L.canEdit(i)) return notFound("You can't change this one");
  const forDefault = RECIPS.includes(q.get("for")) || q.get("for") === "Parents" ? q.get("for") : "Mum";
  i = i || { for: forDefault, title: q.get("title") || "", link: safeUrl(q.get("link") || ""), price: Number(q.get("price")) > 0 ? Number(q.get("price")) : "", note: "", image: safeUrl(q.get("image") || "") };
  const backTo = editing ? "#/item/" + esc(id) : "#/p/" + esc(i.for === "Parents" ? "Mum" : i.for);
  const img = safeUrl(i.image);
  return `<form id="itemForm" data-id="${esc(id || "")}" data-back="${backTo}" class="formpage" novalidate>
  <header class="bar"><a class="iconbtn" href="${backTo}" data-back aria-label="Cancel">${ICON.close}</a><span class="bartitle">${editing ? "Edit gift" : "Add an idea"}</span><button class="btn small" type="submit">${editing ? "Save" : "Add"}</button></header>
  <div class="fields">
    ${editing ? `<input type="hidden" name="for" value="${esc(i.for)}">` : `<fieldset class="field"><legend>Who's it for?</legend><div class="whopick">${RECIPS.concat(["Parents"]).map(r => `<label style="--c:var(--p-${r})"><input type="radio" name="for" value="${r}" ${r === i.for ? "checked" : ""}>${avatar(r, "s")}<span>${r === S.me ? "Me" : esc(label(r))}</span></label>`).join("")}</div><p class="hint" id="forHint">${esc(forHint(i.for))}</p></fieldset>`}
    <div class="field"><label for="f-link">Link</label><input id="f-link" name="link" type="url" inputmode="url" autocomplete="off" value="${esc(i.link || "")}" placeholder="Paste a shop link and we'll fill in the rest"><p class="hint" id="f-auto" aria-live="polite"></p></div>
    <div class="field"><label for="f-title">What is it?</label><input id="f-title" name="title" required maxlength="200" value="${esc(i.title)}" placeholder="e.g. Brass desk lamp"></div>
    <div class="two"><div class="field"><label for="f-price">Price (£)</label><input id="f-price" name="price" type="number" inputmode="decimal" min="0" step="0.01" value="${i.price === null || i.price === undefined ? "" : esc(i.price)}" placeholder="Optional"></div>
    <div class="field"><label for="f-note">Size, colour, notes</label><input id="f-note" name="note" maxlength="200" value="${esc(i.note || "")}" placeholder="Optional"></div></div>
    <div class="field"><span class="flabel">Photo</span><div class="photopick"><span class="ph thumb ${img ? "" : "none"}" id="f-preview" style="--c:var(--p-${esc(i.for)})"><span class="phicon">${ICON.gift}</span>${img ? `<img src="${esc(img)}" alt="" referrerpolicy="no-referrer">` : ""}</span>
      <div><input type="hidden" name="image" id="f-image" value="${esc(img)}">${S.assets ? `<label class="btn soft small filebtn">${ICON.camera}<span>${img ? "Change photo" : "Add a photo"}</span><input type="file" id="f-photo" accept="image/*"></label>` : ""}<button type="button" class="linkbtn" id="f-nophoto" data-act="clearphoto" ${img ? "" : "hidden"}>Remove</button><p class="hint">A link usually brings its own photo.</p></div></div></div>
    <label class="toggle"><input type="checkbox" name="mostWanted" ${i.mostWanted ? "checked" : ""}><span class="track" aria-hidden="true"></span><span><b>Most wanted</b><small>Shows first, with a star.</small></span></label>
    <p id="itemErr" class="err" role="alert"></p>
    ${editing ? `<button class="btn danger wide" type="button" data-act="del" data-id="${esc(id)}">${i.for === S.me ? "Remove from my list" : "Delete this idea"}</button>` : ""}
  </div></form>`;
}

/* ---------- search ---------- */
export function searchResults(q) {
  q = String(q || "").trim();
  if (q.length < 2) return `<p class="hint">Search ideas, notes and links across every list.</p>`;
  const hits = L.searchItems(q);
  return hits.length ? `<div class="rows">${hits.map(i => { const own = S.me === i.for && L.isSibling(i.for) && !L.isGiven(i); return `<a class="hrow hmain" href="#/item/${esc(i.id)}">${picture(i, "thumb")}<span class="htext"><b>${esc(i.title)}</b><span>${esc(i.for === S.me ? "Your list" : label(i.for))} · ${esc(i.year)}${own ? "" : " · " + (L.isGiven(i) ? "given" : esc(i.status))}</span></span>${i.price ? `<span class="price">${quid(i.price)}</span>` : ""}</a>`; }).join("")}</div>` : `<p class="hint">Nothing matches “${esc(q)}”.</p>`;
}
export function viewSearch() {
  return bar(backBtn("#/"), "Search") + `<div class="pad"><div class="searchbox">${ICON.search}<input id="srch" type="search" autocomplete="off" aria-label="Search every list" placeholder="perfume, Lululemon, size 12…" autofocus></div><div id="srchRes">${searchResults("")}</div></div>`;
}

/* ---------- sheets for quick actions on a gift ---------- */
export function boughtSheet(i) {
  const def = i.status === "bought" && i.paidBy ? i.paidBy : PEOPLE.includes(i.claimedBy) && i.claimedBy !== i.for ? i.claimedBy : (S.me && S.me !== i.for ? S.me : PEOPLE.find(p => p !== i.for));
  const was = i.status === "bought", sib = L.isSibling(i.for);
  const occ = L.occOptions(i.for), cur = L.occDefault(i); if (!occ.some(x => x.v === cur)) occ.push({ v: cur, l: (cur.startsWith("birthday") ? label(i.for) + "'s birthday " : "Christmas ") + cur.split(":")[1] });
  openSheet(`<form id="boughtForm" data-id="${esc(i.id)}" class="sheetform"><h2>${was ? "Update purchase" : "Mark as bought"}</h2><p class="hint">${esc(i.title)}, for ${esc(label(i.for))}</p>
  <div class="two"><div class="field"><label for="m-price">Price paid (£)</label><input id="m-price" name="price" type="number" inputmode="decimal" min="0.01" step="0.01" required value="${i.price || ""}"></div>
  <div class="field"><label for="m-paid">Paid by</label><select id="m-paid" name="paidBy">${PEOPLE.filter(p => p !== i.for).map(p => `<option ${p === def ? "selected" : ""}>${p}</option>`).join("")}</select></div></div>
  <fieldset class="field"><legend>What's it for?</legend><div class="occpick">${occ.map(x => `<label><input type="radio" name="occasion" value="${esc(x.v)}" ${x.v === cur ? "checked" : ""}><span>${esc(x.l)}</span></label>`).join("")}</div>
    <p class="hint">${occ.length > 1 ? (sib ? `This sets when it can be revealed to ${esc(i.for)}, and which year's budget it counts towards.` : "This sets which year's budget it counts towards.") : i.for === "Parents" ? "A joint present counts as a Christmas one." : `No birthday is saved for ${esc(i.for)}, so it counts as a Christmas present.`}</p></fieldset>
  ${(() => { const owed = L.sharesOf(i).filter(s => s.p !== (i.paidBy || def)); const allPaid = i.status === "bought" && owed.length && owed.every(s => L.sharePayment(i, s.p)); const on = i.status === "bought" ? allPaid : false; /* unticked by default for new purchases */
    return `<label class="check monzo"><input type="checkbox" name="monzo" ${on ? "checked" : ""}><span><b>Added to the Monzo split</b><small>Tick once it's in the split. It marks everyone's share as paid, so it won't show as owed.</small></span></label>`; })()}
  <p class="hint">The cost is split between you straight away.</p><p id="mErr" class="err" role="alert"></p>
  <div class="actions"><button class="btn big" type="submit">${was ? "Save" : "Save as bought"}</button><button class="btn big soft" type="button" data-act="close">Cancel</button></div></form>`, i.for);
}
/* Handing a present over can't be undone and, for a sibling, tells them straight away, so it is confirmed first. */
export function givenSheet(i) {
  const sib = L.isSibling(i.for), who = esc(label(i.for));
  openSheet(`<div class="sheetform"><h2>${sib ? `Reveal this to ${who}?` : "Mark this as given?"}</h2>
  <div class="hrow tidy">${picture(i, "thumb")}<span class="htext"><b>${esc(i.title)}</b><span>${esc(L.occasionText(i))}</span></span></div>
  <p class="hint">${sib ? `${who} is told straight away, and can see what it was, who bought it and what it cost. This can't be undone.` : `It moves into ${esc(poss(i.for))} history, where it can be rated. This can't be undone.`}</p>
  <div class="actions"><button type="button" class="btn big" data-act="givenyes" data-id="${esc(i.id)}">${sib ? "Reveal to " + who : "Mark as given"}</button><button type="button" class="btn big soft" data-act="close">Not yet</button></div></div>`, i.for === "Parents" ? "Mum" : i.for);
}
export const RATE_TAGS = ["Loved it", "Use it a lot", "Good quality", "Not my style", "Wrong size", "Already had one"];
export function rateSheet(i) {
  const rt = i.rating || {}; S.rateDraft = { stars: Number(rt.stars) || 0, tags: (rt.tags || []).slice() };
  openSheet(`<form id="rateForm" data-id="${esc(i.id)}" class="sheetform"><h2>How did it go down?</h2><p class="hint">${esc(i.title)} · ${esc(i.year)}</p>
  <div class="starpick" role="radiogroup" aria-label="Rating out of 5">${[1, 2, 3, 4, 5].map(n => `<button type="button" role="radio" aria-checked="${S.rateDraft.stars === n}" aria-label="${n} star${n > 1 ? "s" : ""}" class="${n <= S.rateDraft.stars ? "on" : ""}" data-act="star" data-n="${n}">★</button>`).join("")}</div>
  <div class="chips" role="group" aria-label="Quick notes">${RATE_TAGS.map(t => `<button type="button" data-act="ratetag" data-t="${esc(t)}" aria-pressed="${S.rateDraft.tags.includes(t)}">${esc(t)}</button>`).join("")}</div>
  <div class="field"><label for="rt-c">Anything else?</label><input id="rt-c" name="comment" maxlength="200" value="${esc(rt.comment || "")}" placeholder="e.g. Wear it every week"></div>
  <p id="rtErr" class="err" role="alert"></p>
  <div class="actions"><button class="btn big" type="submit">Save rating</button><button class="btn big soft" type="button" data-act="close">Cancel</button></div></form>`, i.for);
}
export function thanksSheet(i) {
  const t = i.thanks || {}; S.thanksPhoto = t.photo || ""; S.thanksPhotoId = t.photoId || "";
  const sib = L.isSibling(i.for);
  openSheet(`<form id="thanksForm" data-id="${esc(i.id)}" class="sheetform"><h2>${sib ? "Say thanks" : "A note or photo"}</h2>
  <p class="hint">${esc(i.title)} · ${esc(i.year)}. ${sib ? "The others will see this." : "Keep a memory of how it went down."}</p>
  <div class="field"><label for="th-t">Message</label><textarea id="th-t" name="text" rows="3" maxlength="400" placeholder="${sib ? "Thank you! I've worn it every week" : "Mum loved it"}">${esc(t.text || "")}</textarea></div>
  ${S.assets ? `<div class="field"><span class="flabel">Photo</span><label class="btn soft small filebtn" style="justify-self:start">${ICON.camera}<span>${t.photo ? "Change photo" : "Add a photo"}</span><input id="th-p" type="file" accept="image/*"></label><div id="th-prev">${t.photo ? `<img src="${esc(t.photo)}" alt="" class="photo">` : ""}</div></div>` : ""}
  <p id="thErr" class="err" role="alert"></p>
  <div class="actions"><button class="btn big" type="submit">Save</button><button class="btn big soft" type="button" data-act="close">Cancel</button></div></form>`, i.for);
}
export function rankSheet(r) {
  S.rankDraft = L.myPicks(r).filter(id => L.votable(r).some(i => i.id === id)).slice(0, 3);
  const list = L.votable(r).slice().sort((a, b) => ((b.mostWanted ? 1 : 0) - (a.mostWanted ? 1 : 0)) || String(a.title).localeCompare(b.title));
  openSheet(`<form id="rankForm" data-r="${esc(r)}" class="sheetform"><h2>Your top 3 for ${esc(r)}</h2>
  <p class="hint">Tap your favourite first, then your second and third. The idea with the most votes between you becomes the top pick.${L.isSibling(r) ? ` ${esc(r)} never sees this.` : ""}</p>
  <div class="ranklist">${list.map(i => { const k = S.rankDraft.indexOf(i.id); return `<button type="button" class="rankopt ${k >= 0 ? "on" : ""}" data-act="rankpick" data-id="${esc(i.id)}"><span class="rk">${k >= 0 ? k + 1 : ""}</span>${picture(i, "thumb")}<span class="htext"><b>${esc(i.title)}</b>${i.price ? `<span>${quid(i.price)}</span>` : ""}</span></button>`; }).join("")}</div>
  <p id="rkErr" class="err" role="alert"></p>
  <div class="actions"><button class="btn big" type="submit">Save</button>${L.myPicks(r).length ? `<button class="btn big soft" type="button" data-act="rankclear" data-r="${esc(r)}">Clear my votes</button>` : `<button class="btn big soft" type="button" data-act="close">Cancel</button>`}</div></form>`, r);
}
export function tidySheet() {
  const list = L.oldIdeas().sort((a, b) => String(a.for).localeCompare(b.for) || Number(a.year) - Number(b.year));
  openSheet(`<div class="sheetform"><h2>Still wanted?</h2><p class="hint">These ideas are from earlier years. Keep the good ones and remove the rest.</p>
  <div class="rows">${list.map(i => `<div class="hrow tidy">${picture(i, "thumb")}<span class="htext"><b>${esc(i.title)}</b><span>${esc(label(i.for))} · ${esc(i.year)}</span></span><button type="button" class="btn small soft" data-act="tidykeep" data-id="${esc(i.id)}">Keep</button><button type="button" class="btn small ghost danger" data-act="tidydrop" data-id="${esc(i.id)}">Remove</button></div>`).join("")}</div>
  <div class="actions"><button type="button" class="btn big soft" data-act="tidykeepall">Keep all</button><button type="button" class="btn big" data-act="close">Done</button></div></div>`);
}
