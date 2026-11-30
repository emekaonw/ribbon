/* Money: what you owe or are owed first, budgets second, the working-out one tap away. */
import { S, PEOPLE, RECIPS, BUDGETED, NOW_YEAR, esc, gbp, quid, label } from "./state.js";
import * as L from "./logic.js";
import { ICON, avatar, openSheet } from "./ui.js";
import { yearSelect, bar, backBtn } from "./views-gifts.js";

const name = p => p === S.me ? "You" : esc(p);
const fmtDate = d => { const x = new Date(d); return isNaN(x) ? "" : x.toLocaleDateString("en-GB", { day: "numeric", month: "short" }); };

function oweCard(t) {
  const iPay = t.from === S.me, other = iPay ? t.to : t.from;
  return `<a class="owe ${iPay ? "pay" : "get"}" href="#/money/with/${esc(other)}">
    <p class="owewho">${avatar(other, "s")}${iPay ? `You owe ${esc(t.to)}` : `${esc(t.from)} owes you`}</p>
    <p class="amount">${gbp(t.amt)}</p>
    <span class="btn soft small">See what it's for ${ICON.chev || "›"}</span>
  </a>`;
}
/* One line per gift (or lump payment) between two people. */
function pairLine(l, pr) {
  if (l.kind === "pay") return `<div class="pline">${avatar(l.from, "s")}<span class="atext"><b>${name(l.from)} paid ${name(l.to).replace("You", "you")}</b><small>${esc(fmtDate(l.p.date || l.p.createdAt))}${l.p.note ? " · " + esc(l.p.note) : ""}</small></span><span class="aamt neg-ok">−${gbp(l.amt)}</span></div>`;
  const i = l.i, secret = S.me === i.for && L.isSibling(i.for) && !L.isGiven(i);
  const what = secret ? "Something for you" : esc(i.title);
  const occ = i.occasion === "birthday" ? `${esc(label(i.for))}'s birthday` : `${esc(label(i.for))}, Christmas`;
  const who = `${name(l.from)} owe${l.from === S.me ? "" : "s"} ${name(l.to).replace("You", "you")}`;
  const btn = S.readonly ? "" : l.paid
    ? `<button type="button" class="linkbtn" data-act="shareunpaid" data-id="${esc(i.id)}" data-pid="${esc(l.pid)}">Undo</button>`
    : `<button type="button" class="btn small ${l.from === S.me ? "" : "soft"}" data-act="sharepaid" data-id="${esc(i.id)}" data-p="${esc(l.from)}">${l.from === S.me ? "I've paid" : "Paid"}</button>`;
  return `<div class="pline ${l.paid ? "done" : ""}">${secret ? `<span class="avatar s" style="--c:var(--p-${esc(i.for)})">?</span>` : avatar(i.for, "s")}<span class="atext">${secret ? `<b>${what}</b>` : `<a href="#/item/${esc(i.id)}"><b>${what}</b></a>`}<small>${occ} · ${who}</small></span><span class="pright"><span class="aamt">${l.paid ? `<s>${gbp(l.amt)}</s>` : gbp(l.amt)}</span>${l.paid ? `<small class="ok">Paid ✓</small>` : ""}${btn}</span></div>`;
}
export function viewPair(other, me) {
  me = me || S.me;
  if (!PEOPLE.includes(other) || !PEOPLE.includes(me) || other === me) return bar(backBtn("#/money"), "") + `<div class="pad"><p class="hint">That page isn't here.</p></div>`;
  const pr = L.pairOf(me, other), mineView = me === S.me;
  const head = bar(backBtn("#/money"), mineView ? `You and ${esc(other)}` : `${esc(me)} and ${esc(other)}`);
  if (!pr) return head + `<div class="pad"><p class="hint">Nothing between you and ${esc(other)} for ${S.year}.</p></div>`;
  const iPay = pr.from === me, square = pr.amt < 0.005, Me = mineView ? "You" : esc(me), owesTxt = mineView ? "owe" : "owes";
  const open = pr.lines.filter(l => l.kind === "item" && !l.paid), done = pr.lines.filter(l => l.kind === "pay" || l.paid);
  return head + `<div class="pad">
    <section class="owe ${square ? "square" : iPay ? "pay" : "get"}"><p class="owewho">${avatar(other, "s")}${square ? `${Me} and ${esc(other)} are square` : iPay ? `${Me} ${owesTxt} ${esc(other)}` : `${esc(other)} owes ${mineView ? "you" : esc(me)}`}</p>${square ? "" : `<p class="amount">${gbp(pr.amt)}</p>`}
    ${square || S.readonly ? "" : `<button type="button" class="btn soft small" data-act="pairall" data-o="${esc(other)}" data-me="${esc(me)}">Mark everything as paid</button>`}</section>
    <section class="block"><h2 class="kicker">Still to pay</h2>${open.length ? `<div class="card list">${open.map(l => pairLine(l, pr)).join("")}</div>` : `<p class="hint">Nothing left to pay.</p>`}</section>
    ${done.length ? `<section class="block"><h2 class="kicker">Paid</h2><div class="card list">${done.map(l => pairLine(l, pr)).join("")}</div></section>` : ""}
    <p class="hint">Mark a gift as paid once it's settled, for example when it's gone into your Monzo split. If you each owe the other something, the total above is the difference.</p>
  </div>`;
}
function budgetRow(r) {
  const bi = L.budgetInfo(r), sp = L.spendFor(r), mine = r === S.me, ov = L.overState(sp.bought, bi.total), left = bi.total - sp.bought;
  const pct = bi.total ? Math.min(100, sp.bought / bi.total * 100) : 0;
  const right = mine ? `${Math.round(bi.total ? sp.bought / bi.total * 100 : 0)}% used` : left >= 0 ? `${quid(left)} left` : `<span class="${ov === "over" ? "neg" : "amber"}">${quid(-left)} over</span>`;
  return `<a class="brow" href="#/p/${r}" style="--c:var(--p-${r})">${avatar(r, "s")}<span class="bmain"><span class="btop"><b>${mine ? "You" : esc(r)}</b><span>${right}</span></span><span class="meter ${ov}"><i style="width:${pct}%"></i></span><small>${mine ? `Your allowance is ${quid(bi.total)}` : `${quid(sp.bought)} of ${quid(bi.total)} spent${sp.planned ? ` · ${quid(sp.planned)} claimed` : ""}`}</small></span></a>`;
}
function activity() {
  const buys = L.ledger().bought.map(i => ({ at: i.updatedAt || "", kind: "buy", i }));
  const pays = S.payments.filter(p => Number(p.year) === S.year).map(p => ({ at: p.createdAt || p.date || "", kind: "pay", p }));
  return buys.concat(pays).sort((a, b) => String(b.at).localeCompare(String(a.at)));
}
function activityRow(a) {
  if (a.kind === "pay") { const p = a.p; return `<div class="arow">${avatar(p.from, "s")}<span class="atext"><b>${name(p.from)} paid ${name(p.to).replace("You", "you")}</b><small>${esc(fmtDate(p.date || p.createdAt))}${p.note ? " · " + esc(p.note) : ""}</small></span><span class="aamt">${gbp(p.amount)}</span>${S.readonly ? "" : `<button type="button" class="x" data-act="delpay" data-id="${esc(p.id)}" aria-label="Remove this payment">${ICON.close}</button>`}</div>`; }
  const i = a.i, secret = S.me === i.for && L.isSibling(i.for) && !L.isGiven(i), mine = L.sharesOf(i).find(s => s.p === S.me);
  return `<div class="arow">${avatar(i.paidBy, "s")}<span class="atext"><b>${secret ? `${name(i.paidBy)} bought you something` : `${name(i.paidBy)} bought ${esc(i.title)}`}</b><small>${secret ? "It's a surprise" : `For ${esc(label(i.for))}${mine ? ` · your share ${gbp(mine.amt)}` : ""}`}</small></span><span class="aamt">${secret ? "" : gbp(i.price)}</span></div>`;
}
export function viewMoney() {
  const Lg = L.ledger(), all = L.pairs().filter(p => p.amt >= 0.005);
  Lg.transfers = all;
  const mine = all.filter(t => t.from === S.me || t.to === S.me), rest = all.filter(t => !mine.includes(t));
  const acts = activity(), pr = L.openProposal();
  let hero;
  if (!S.loaded.items || !S.loaded.payments) hero = `<section class="owe square"><p class="owewho">Loading…</p></section>`;
  else if (mine.length) hero = mine.map(oweCard).join("");
  else hero = `<section class="owe square"><span class="squareicon">${ICON.check}</span><p class="amount small">${Lg.transfers.length ? "You're square" : "Everyone's square"}</p><p class="owewho">${Lg.transfers.length ? "You don't owe anything, and nobody owes you." : `Nobody owes anyone anything for ${S.year}.`}</p></section>`;
  return `<header class="bar"><h1 class="bartitle left">Money</h1><span class="grow"></span>${yearSelect()}</header>
  <div class="pad">
  ${hero}
  ${rest.length ? `<div class="others">${rest.map(t => `<p>${avatar(t.from, "xs")}<span>${esc(t.from)} owes ${esc(t.to)} <b>${gbp(t.amt)}</b></span>${S.readonly ? "" : `<a class="linkbtn" href="#/money/between/${esc(t.from)}/${esc(t.to)}">See</a>`}</p>`).join("")}</div>` : ""}
  <section class="block"><h2 class="kicker">Budgets for ${S.year}</h2><div class="card list">${BUDGETED.map(budgetRow).join("")}</div>
    <a class="navrow" href="#/money/rules"><span><b>Budgets and who pays what</b><small>${L.needsMyOk(pr) ? `${esc(pr.by)} has suggested a change` : pr ? "A change is waiting for the others" : "How costs are shared between you"}</small></span>${L.needsMyOk(pr) ? `<span class="dot" aria-label="Needs your answer"></span>` : ""}${ICON.right}</a></section>
  <section class="block"><div class="blockhead"><h2 class="kicker">Latest</h2>${acts.length ? `<a class="linkbtn" href="#/money/activity">See all</a>` : ""}</div>
    ${acts.length ? `<div class="card list">${acts.slice(0, 3).map(activityRow).join("")}</div>` : `<p class="hint">Nothing bought or paid yet for ${S.year}.</p>`}
    ${S.readonly ? "" : `<button type="button" class="btn soft wide" data-act="pay">Record a payment</button>`}</section>
  </div>`;
}
export function viewActivity() {
  const acts = activity(), buys = acts.filter(a => a.kind === "buy"), pays = acts.filter(a => a.kind === "pay");
  const total = buys.reduce((a, x) => a + Number(x.i.price), 0);
  return bar(backBtn("#/money"), `Activity ${S.year}`) + `<div class="pad">
  <section class="block"><div class="blockhead"><h2 class="kicker">Gifts bought</h2><span class="muted">${buys.length ? gbp(total) + " in total" : ""}</span></div>${buys.length ? `<div class="card list">${buys.map(activityRow).join("")}</div>` : `<p class="hint">Nothing marked as bought yet.</p>`}</section>
  <section class="block"><div class="blockhead"><h2 class="kicker">Payments between you</h2>${S.readonly ? "" : `<button type="button" class="linkbtn" data-act="pay">Record one</button>`}</div>${pays.length ? `<div class="card list">${pays.map(activityRow).join("")}</div>` : `<p class="hint">No payments recorded for ${S.year}.</p>`}</section>
  <section class="block"><button type="button" class="btn soft wide" data-act="export">Download as a spreadsheet</button><p class="hint">Gifts, payments, who owes whom and budgets. Anything that's still a surprise for you is left out.</p></section></div>`;
}

/* ---------- budgets and splits ---------- */
function splitBar(r, splits) {
  const sp = splits[r] || {}; const payers = PEOPLE.filter(p => p !== r && Number(sp[p]) > 0);
  return `<div class="split" role="img" aria-label="${payers.map(p => `${p} ${sp[p]}%`).join(", ")}">${payers.map(p => `<i style="flex:${Number(sp[p])};--c:var(--p-${p})"></i>`).join("")}</div><p class="splitkey">${payers.map(p => `<span style="--c:var(--p-${p})"><i></i>${name(p)} ${Number(sp[p])}%</span>`).join("")}</p>`;
}
function diffLine(d) {
  if (d.kind === "budget") return `${esc(d.who)}'s budget: ${quid(d.from)} → <b>${quid(d.to)}</b>`;
  if (d.kind === "split") return `Who pays for ${esc(d.who)}: ${d.to.map(([p, v], k) => `${esc(p)} ${d.from[k][1]}% → <b>${v}%</b>`).join(", ")}`;
  return `Carry-over: ${d.from ? "on" : "off"} → <b>${d.to ? "on" : "off"}</b>`;
}
function proposalCard(p) {
  const ap = p.approvals || {}, diff = L.proposalDiff(p);
  return `<section class="card proposal"><p class="kicker gold">Waiting for everyone</p><h2>${p.by === S.me ? "You" : esc(p.by)} suggested a change</h2>
    <p class="muted">From ${esc(p.fromYear)}${p.note ? ` · “${esc(p.note)}”` : ""}</p>
    ${diff.length ? `<ul class="diff">${diff.map(d => `<li>${diffLine(d)}</li>`).join("")}</ul>` : `<p class="hint">It's the same as the current settings.</p>`}
    <p class="approvals">${PEOPLE.map(x => `<span class="${ap[x] ? "yes" : ""}">${avatar(x, "xs", ap[x] ? `<span class="tick">${ICON.check}</span>` : "")}${name(x)}</span>`).join("")}</p>
    ${S.readonly ? "" : `<div class="actions">${L.needsMyOk(p) ? `<button type="button" class="btn" data-act="accept" data-id="${esc(p.id)}">Accept</button>` : ""}<a class="btn soft" href="#/money/rules/edit?from=${esc(p.id)}">${L.needsMyOk(p) ? "Suggest something else" : "Change it"}</a>${p.by === S.me ? `<button type="button" class="btn ghost danger" data-act="withdraw" data-id="${esc(p.id)}">Withdraw</button>` : ""}</div>`}
    <p id="propErr" class="err" role="alert"></p></section>`;
}
export function viewRules() {
  const c = L.cfg(), op = L.openProposal();
  return bar(backBtn("#/money"), "Budgets & splits") + `<div class="pad">
  ${op ? proposalCard(op) : ""}
  <p class="intro">Everyone has a yearly gift budget. When someone buys a present, the cost is shared between the others like this.</p>
  <div class="rules">${RECIPS.map(r => { const bi = L.budgetInfo(r); return `<section class="card rule">${avatar(r, "m")}<div class="rulemain"><div class="btop"><b>Gifts for ${r === S.me ? "you" : esc(r)}</b><span>${quid(bi.base)} a year</span></div>${bi.carry ? `<small>${bi.carry > 0 ? "Plus" : "Less"} ${quid(Math.abs(bi.carry))} carried over, so ${quid(bi.total)} for ${S.year}</small>` : ""}${splitBar(r, c.splits)}</div></section>`; }).join("")}</div>
  <section class="card facts2"><p><b>Carry-over is ${c.carry ? "on" : "off"}.</b> ${c.carry ? "Anything left unspent is added to next year's budget. Overspending comes off it, but never more than a quarter." : "Each year starts fresh."}</p><p>A joint present for Mum and Dad counts half towards each of their budgets. Up to 10% over a budget shows amber; more shows red.</p></section>
  ${!op && !S.readonly ? `<a class="btn wide" href="#/money/rules/edit">Suggest a change</a>` : ""}
  <p class="hint center">Changes only apply once all three of you accept.</p></div>`;
}
export function viewRulesForm(q) {
  const from = q.get("from"), base = from ? S.proposals.find(p => p.id === from) : null, c = base || L.cfg();
  return `<form id="cfgForm" data-replaces="${esc(base ? base.id : "")}" data-back="#/money/rules" class="formpage" novalidate>
  <header class="bar"><a class="iconbtn" href="#/money/rules" data-back aria-label="Cancel">${ICON.close}</a><span class="bartitle">Suggest a change</span><button class="btn small" type="submit">Send</button></header>
  <div class="fields">
  <p class="hint">The others are asked to accept it or suggest something else. Nothing changes until all three of you agree.</p>
  <fieldset class="field"><legend>Yearly budget (£)</legend><div class="card list">${BUDGETED.map(r => `<label class="inrow">${avatar(r, "s")}<span>${r === S.me ? "You" : esc(r)}</span><input name="b-${r}" type="number" inputmode="decimal" min="0" step="any" value="${Number(c.budgets[r]) || 0}" aria-label="${esc(r)}'s budget"></label>`).join("")}</div></fieldset>
  <fieldset class="field"><legend>Who pays, in %</legend><p class="hint">Each row is the person receiving. Each row must add up to 100.</p>
    <div class="card splitgrid"><span></span>${PEOPLE.map(p => `<b>${name(p)}</b>`).join("")}<span></span>
    ${RECIPS.map(r => `<span class="rowlab">${avatar(r, "xs")}${r === S.me ? "You" : esc(label(r))}</span>${PEOPLE.map(p => p === r ? `<span class="na">–</span>` : `<input aria-label="${esc(p)}'s share of ${esc(label(r))}'s gifts" id="s-${r}-${p}" name="s-${r}-${p}" type="number" inputmode="decimal" min="0" max="100" step="any" value="${Number((c.splits[r] || {})[p]) || 0}">`).join("")}<span class="sum" id="sum-${r}"></span>`).join("")}</div></fieldset>
  <label class="toggle"><input type="checkbox" name="carry" ${c.carry ? "checked" : ""}><span class="track" aria-hidden="true"></span><span><b>Carry budgets over between years</b><small>Unspent money is added to next year. Overspending comes off it, by a quarter at most.</small></span></label>
  <div class="two"><div class="field"><label for="p-from">Starts from</label><select id="p-from" name="fromYear">${[NOW_YEAR, NOW_YEAR + 1].map(y => `<option value="${y}" ${Number(c.fromYear) === y || (!c.fromYear && y === NOW_YEAR) ? "selected" : ""}>${y}${y === NOW_YEAR ? " (this year)" : ""}</option>`).join("")}</select></div>
  <div class="field"><label for="p-note">Reason</label><input id="p-note" name="note" maxlength="140" value="${esc((base && base.note) || "")}" placeholder="Optional"></div></div>
  <p id="cfgErr" class="err" role="alert"></p></div></form>`;
}
export function updateSums() {
  RECIPS.forEach(r => { const el = document.getElementById("sum-" + r); if (!el) return; let s = 0; PEOPLE.forEach(p => { const i = document.getElementById(`s-${r}-${p}`); if (i) s += Number(i.value) || 0; }); el.textContent = (Math.round(s * 100) / 100) + "%"; el.className = "sum " + (Math.abs(s - 100) < 0.01 ? "pos" : "neg"); });
}
export function paySheet(from, to, amt) {
  from = from || S.me || PEOPLE[0]; to = to || PEOPLE.find(p => p !== from);
  const today = new Date().toISOString().slice(0, 10), o = (list, sel) => list.map(x => `<option ${x === sel ? "selected" : ""}>${x}</option>`).join("");
  openSheet(`<form id="payForm" class="sheetform"><h2>Record a payment</h2>
  <div class="two"><div class="field"><label for="p-from">From</label><select id="p-from" name="from">${o(PEOPLE, from)}</select></div><div class="field"><label for="p-to">To</label><select id="p-to" name="to">${o(PEOPLE, to)}</select></div></div>
  <div class="two"><div class="field"><label for="p-amt">Amount (£)</label><input id="p-amt" name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" required value="${amt || ""}"></div><div class="field"><label for="p-date">Date</label><input id="p-date" name="date" type="date" value="${today}"></div></div>
  <div class="field"><label for="p-note2">Note</label><input id="p-note2" name="note" maxlength="140" placeholder="e.g. bank transfer"></div>
  <p id="pErr" class="err" role="alert"></p>
  <div class="actions"><button class="btn big" type="submit">Save payment</button><button class="btn big soft" type="button" data-act="close">Cancel</button></div></form>`);
}
