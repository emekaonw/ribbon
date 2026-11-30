/* Quick questions: the card on the home page, the deck, your answers, asking your own, and the answers on a gift profile. */
import { S, PEOPLE, esc, store, todayDate } from "./state.js";
import * as Q from "./questions.js";
import { ICON, avatar } from "./ui.js";
import { bar, backBtn, empty, notFound } from "./views-gifts.js";

/* ---------- skipping costs nothing: it goes to the back of this phone's queue ---------- */
const skipKey = () => "ribbon-qskip-" + S.me;
export function skipped() { try { const v = JSON.parse(store(skipKey()) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
export function skip(id) { const l = skipped().filter(x => x !== id); l.push(id); store(skipKey(), JSON.stringify(l.slice(-200))); }
const dayKey = () => { const t = todayDate(); return [t.getFullYear(), t.getMonth() + 1, t.getDate()].join("-"); };
export const hideToday = () => store("ribbon-qhide-" + S.me, dayKey());
const hiddenToday = () => store("ribbon-qhide-" + S.me) === dayKey();

/* The question on show: the one just answered stays put until "Next", otherwise the front of the queue. */
const current = () => (S.qNow && Q.questionById(S.qNow)) || Q.queue(skipped())[0] || null;
const weightChip = w => Q.weightText(w) ? `<span class="chip qw ${w === "lot" ? "lot" : ""}">${Q.weightText(w)}</span>` : "";

/* ---------- one question: pick an answer, say how much it matters, see what the others said ---------- */
function card(qu, { fixed = false } = {}) {
  const id = esc(qu.id), mine = Q.myAnswer(qu.id), redo = S.qRedo === qu.id;
  const head = `<h2 class="qtext" id="qText" tabindex="-1">${esc(qu.text)}</h2>`;
  if (!mine || redo) {
    const picked = n => mine && Q.shown(mine).answer === qu.options[n];
    return `<div class="card qcard" data-q="${id}">${head}
    <div class="qopts" role="group" aria-labelledby="qText">${qu.options.map((o, n) => `<button type="button" class="qopt" id="qo-${n}" data-act="qpick" data-q="${id}" data-n="${n}"${picked(n) ? ` aria-pressed="true"` : ""}>${esc(o)}</button>`).join("")}</div>
    <div class="qfoot">${mine ? `<button type="button" class="btn small ghost" id="qCancel" data-act="qcancel">Cancel</button>` : `<button type="button" class="btn small ghost" id="qSkip" data-act="qskip" data-q="${id}">Skip</button>`}</div></div>`;
  }
  const more = Q.queue(skipped()).length;
  return `<div class="card qcard done" data-q="${id}">${head}
    <p class="qmine"><span class="qtick">${ICON.check}</span><b>${esc(Q.shown(mine).answer)}</b><button type="button" class="linkbtn" id="qRedo" data-act="qredo" data-q="${id}">Change</button></p>
    <div class="qweight"><span class="flabel" id="qwl">How much does this matter to you?</span>
      <div class="chips" role="group" aria-labelledby="qwl">${Q.WEIGHTS.map(([k, l]) => `<button type="button" id="qw-${k}" data-act="qweight" data-q="${id}" data-w="${k}" aria-pressed="${mine.weight === k}">${l}</button>`).join("")}</div></div>
    <ul class="qothers" aria-label="What the others said">${Q.othersOn(qu.id).map(({ who, a }) => `<li>${avatar(who, "s")}<span><b>${esc(who)}</b>${a ? `${esc(Q.shown(a).answer)}${weightChip(a.weight)}` : `<i>Hasn't answered yet</i>`}</span></li>`).join("")}</ul>
    <div class="qfoot">${fixed ? `<a class="btn soft" id="qNext" href="#/questions/mine" data-back>Done</a>` : `<button type="button" class="btn" id="qNext" data-act="qnext">${more ? "Next question" : "Done"}</button>`}</div></div>`;
}

/* ---------- home: one question, answered in place ---------- */
export function homeQuestion() {
  if (!S.me || S.readonly || hiddenToday()) return "";
  const qu = current(); if (!qu) return "";
  return `<section class="block qhome"><div class="blockhead"><h2 class="kicker">A quick question</h2><button type="button" class="x" data-act="qhide" aria-label="Hide questions for today">${ICON.close}</button></div>
  ${card(qu)}${Q.myAnswers().length < 3 ? `<p class="hint">Your answers help the others choose for you. They see one once they've answered it too.</p>` : ""}</section>`;
}

/* ---------- the deck: as many as you like ---------- */
const row = (href, title, sub) => `<a class="navrow" href="${href}"><span><b>${title}</b>${sub ? `<small>${sub}</small>` : ""}</span>${ICON.right}</a>`;
export function viewDeck(id) {
  const fixed = id ? Q.questionById(id) : null;
  if (id && !(fixed && Q.myAnswer(fixed.id))) return notFound();
  const qu = fixed || current(), n = Q.myAnswers().length;
  if (fixed) return bar(backBtn("#/questions/mine"), "Your answer") + `<div class="pad">${card(qu, { fixed: true })}</div>`;
  return bar(backBtn("#/you"), "Questions", S.readonly ? "" : `<a class="btn soft small" href="#/questions/ask">${ICON.plus}Ask</a>`) + `<div class="pad">
  <p class="intro">Quick ones about what you like. The others see an answer once they've answered the same question.</p>
  ${S.readonly ? "" : qu ? card(qu) : empty("You've answered them all", "Ask one of your own. All three of you will get it.", `<a class="btn soft" href="#/questions/ask">Ask a question</a>`)}
  <section class="block"><div class="card list">
    ${row("#/questions/mine", "Your answers", n ? `${n} so far` : "None yet")}
    ${S.readonly ? "" : row("#/questions/ask", "Ask your own question", "All three of you get it, with no name on it")}
  </div></section></div>`;
}

/* ---------- what you've answered, and what you've asked ---------- */
export function viewMine() {
  const mine = Q.myAnswers(), asked = Q.askedByMe();
  const names = l => l.join(" and ");
  const others = a => Q.othersOn(a.q).filter(o => o.a).map(o => `${esc(o.who)}: ${esc(Q.shown(o.a).answer)}`).join(" · ");
  const answer = a => {
    const s = Q.shown(a), inner = `<span><small>${esc(s.text)}</small><b>${esc(s.answer)}${weightChip(a.weight)}</b>${others(a) ? `<small>${others(a)}</small>` : ""}</span>`;
    return Q.questionById(a.q) ? `<a class="card qrow" href="#/questions/q/${encodeURIComponent(a.q)}">${inner}${ICON.right}</a>` : `<div class="card qrow">${inner}</div>`;
  };
  return bar(backBtn("#/questions"), "Your answers") + `<div class="pad">
  ${mine.length ? `<p class="intro">Tap one to change it, or to say how much it matters.</p><div class="rows">${mine.map(answer).join("")}</div>` : empty("No answers yet", "Answer a few and they'll show up here.", `<a class="btn soft" href="#/questions" data-back>See the questions</a>`)}
  ${asked.length ? `<section class="block"><h2 class="kicker">Asked by you</h2><div class="rows">${asked.map(x => `<div class="card qrow"><span><b>${esc(x.text)}</b><small>${esc(x.options.join(" · "))}</small><small>${x.answeredBy.length ? `Answered by ${esc(names(x.answeredBy))}.` : "Nobody else has answered it yet."}${Q.myAnswer(x.id) ? "" : " Answer it yourself to see what they say."}</small></span>${Q.canWithdraw(x) && !S.readonly ? `<button type="button" class="btn small ghost danger" data-act="qdel" data-id="${esc(x.id)}">Withdraw</button>` : ""}</div>`).join("")}</div>
    <p class="hint">Only you can see which questions are yours.</p></section>` : ""}</div>`;
}

/* ---------- asking your own ---------- */
export function viewAsk() {
  const own = S.askKind === "own";
  return `<form id="askForm" data-back="#/questions" class="formpage" novalidate>
  <header class="bar"><a class="iconbtn" href="#/questions" data-back aria-label="Cancel">${ICON.close}</a><span class="bartitle">Ask a question</span><button class="btn small" type="submit">Ask</button></header>
  <div class="fields">
  <p class="hint">All three of you get it, with no name on it. It turns up among the other questions a little later, so the timing doesn't give you away.</p>
  <div class="field"><label for="ask-t">Your question</label><input id="ask-t" name="text" maxlength="140" autocomplete="off" placeholder="e.g. How do you listen to music at home?">
    <p class="hint">Ask about taste, not the present. “Do you own a record player?” says what you're planning.</p></div>
  <fieldset class="field"><legend>Answers</legend>
    <div class="chips" role="radiogroup" aria-label="Kind of answers"><button type="button" role="radio" data-act="askkind" data-k="yesno" aria-checked="${!own}">Yes or no</button><button type="button" role="radio" data-act="askkind" data-k="own" aria-checked="${own}">Your own</button></div>
    <div class="askopts" id="askOwn"${own ? "" : " hidden"}>${[1, 2, 3, 4].map(k => `<input id="ask-o${k}" name="o${k}" maxlength="60" autocomplete="off" aria-label="Answer ${k}${k > 2 ? ", optional" : ""}" placeholder="Answer ${k}${k > 2 ? " (optional)" : ""}">`).join("")}</div></fieldset>
  <p id="askErr" class="err" role="alert"></p></div></form>`;
}

/* ---------- on a gift profile: the answers you've unlocked ---------- */
export function profileAnswers(r) {
  if (!PEOPLE.includes(r)) return "";
  const me = r === S.me, seen = Q.seenAnswers(r), locked = Q.lockedCount(r);
  if (!seen.length && !locked && !me) return "";
  const facts = seen.length ? `<div class="card qfacts">${seen.map(a => { const s = Q.shown(a); return `<div><span>${esc(s.text)}</span><b>${esc(s.answer)}${weightChip(a.weight)}</b></div>`; }).join("")}</div>` : "";
  const foot = me ? `<a class="aside" href="#/questions">${ICON.chat}<span>${seen.length ? "Answer a few more. The others see each one once they've answered it too." : "Answer a few quick questions, so the others know what you like."}</span>${ICON.right}</a>`
    : locked ? `<a class="aside" href="#/questions">${ICON.lock}<span><b>${locked} more answer${locked === 1 ? "" : "s"} from ${esc(r)}.</b> You'll see each one once you've answered the same question.</span>${ICON.right}</a>` : "";
  return `<section class="block qprofile"><h2 class="kicker">Quick answers</h2>${facts}${foot}</section>`;
}
