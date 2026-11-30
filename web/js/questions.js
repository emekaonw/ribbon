/* Quick questions about what people like: the question bank, and the rules for who is asked what, when, and who sees an answer.
   Pure functions over the shared state (no DOM), covered by tests/questions.test.js.
   Two rules matter. You see someone's answer only once you've answered the same question yourself. And a question
   one of the family wrote looks and arrives like any other: no name on it, and not straight away. */
import { S, PEOPLE } from "./state.js";

const q = (id, text, ...options) => ({ id, text, options });
/* In the order they're asked, the broadest first. Everyone gets the same order, so the three of you answer the
   same questions early and unlock each other's answers quickly. Ids are stored with answers: don't reuse one. */
export const BANK = [
  q("unwrap-or-do", "Something to unwrap, or something to do?", "Something to unwrap", "Something to do", "Either"),
  q("surprise-or-list", "Be surprised, or get what you asked for?", "Surprise me", "Stick to my list", "A bit of both"),
  q("big-or-small", "One big present or a few small ones?", "One big one", "A few small ones", "Don't mind"),
  q("useful-or-treat", "Something useful, or a treat you wouldn't buy yourself?", "Something I'd use every day", "A treat"),
  q("clothes", "Clothes as a present?", "Yes, I trust you", "Only ones I've picked", "Please don't"),
  q("home-space", "Is there room at home for more things?", "Plenty", "For the right thing", "Nothing bigger than a book"),
  q("scented", "Scented things: candles, perfume, bath stuff?", "Yes please", "Only scents I already know", "No thanks"),
  q("food-drink", "Food and drink as a present?", "Always welcome", "If it's something special", "I'd rather something that lasts"),
  q("gift-cards", "Are gift cards a good present?", "Yes, happily", "Only for somewhere I love", "I'd rather not"),
  q("lasts-or-now", "Something that lasts for years, or something to enjoy now?", "Lasts for years", "Enjoy it now"),
  q("handmade", "Something handmade or personalised?", "Love it", "Depends what it is", "Not for me"),
  q("second-hand", "Second-hand or vintage?", "Even better", "If it's in good nick", "I'd rather new"),
  q("home-or-me", "Something for the home, or something just for you?", "For the home", "Just for me"),
  q("tech", "Tech and gadgets?", "Love a gadget", "Only if it solves a problem", "I've got enough chargers"),
  q("book-picked", "Would you read a book someone picked for you?", "Yes", "If they know my taste", "I've got a pile already"),
  q("book-format", "Paper books, an e-reader or audiobooks?", "Paper", "E-reader", "Audiobooks", "I'm not much of a reader"),
  q("cook", "Do you cook for fun?", "Yes, often", "Now and then", "I cook to eat"),
  q("tea-coffee", "Tea or coffee?", "Tea", "Coffee", "Both", "Neither"),
  q("alcohol", "Do you drink alcohol?", "Yes", "Now and then", "No"),
  q("sweet-savoury", "Sweet or savoury?", "Sweet", "Savoury", "Both"),
  q("jewellery", "Jewellery: gold or silver?", "Gold", "Silver", "Either", "I don't wear much"),
  q("spa", "Would you use a spa day or a massage?", "Tomorrow, please", "Maybe", "Not my thing"),
  q("night-out", "A night out: gig, theatre or dinner?", "Gig", "Theatre", "Dinner", "I'd rather a night in"),
  q("weekend-away", "A weekend away: city, countryside or coast?", "City", "Countryside", "Coast", "I'd rather stay home"),
  q("class", "Would you take a class to learn something new?", "Sign me up", "With someone else", "Not really"),
  q("hobby", "Something for a hobby you have, or one you'd like to start?", "One I have", "One I'd like to start"),
  q("plants", "Can you keep a plant alive?", "Yes, more please", "The hardy ones", "They come here to die"),
  q("games", "Board games and puzzles?", "Yes", "At Christmas only", "No"),
  q("subscription", "Would a subscription make a good present? Coffee, flowers, a magazine.", "Yes", "For a few months", "I'd forget to cancel it"),
  q("fitness", "Fitness and outdoor kit?", "Yes", "Only if I asked for it", "No"),
  q("stationery", "Notebooks and stationery?", "Can't have too many", "Only nice ones", "I have a drawer full"),
  q("colours", "Bright colours or neutrals?", "Bright", "Neutral", "Depends on the thing"),
  q("socks", "Socks and pants: fair game?", "Always useful", "Nice ones only", "Never"),
  q("charity", "A donation to charity in your name?", "I'd love that", "Alongside a present", "I'd rather a present"),
  q("joint", "One joint present from the others, or one from each?", "One joint present", "One from each", "Don't mind"),
  q("receipt", "If a present isn't quite right, would you swap it?", "Yes, put the receipt in", "Only clothes", "No, I'd keep it")
];
/* How much an answer matters to the person who gave it. Optional: most answers have none. */
export const WEIGHTS = [["little", "Not much"], ["lot", "A lot"]];
export const weightText = w => w === "lot" ? "Matters a lot" : w === "little" ? "Not fussed" : "";

const tidy = (s, max) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, max);
/* Questions the family wrote. Anything malformed is dropped rather than shown. */
export function asked() {
  return (S.questions || []).map(d => ({ id: d.id, text: tidy(d.text, 140), options: (Array.isArray(d.options) ? d.options : []).map(o => tidy(o, 60)).filter(Boolean).slice(0, 4), by: d.by || "", createdAt: d.createdAt || "" }))
    .filter(x => x.id && x.text && x.options.length >= 2 && PEOPLE.includes(x.by));
}
export const allQuestions = () => BANK.concat(asked());
export const questionById = id => allQuestions().find(x => x.id === id) || null;

/* ---------- answers: one per person per question ---------- */
const real = a => !!a && Number.isInteger(a.pick) && PEOPLE.includes(a.by);
export const answerId = (qid, who) => qid + "__" + who;
export function answerOf(qid, who) { return (S.answers || []).find(a => real(a) && a.q === qid && a.by === who) || null; }
export const myAnswer = qid => answerOf(qid, S.me);
const newest = (a, b) => String(b.at).localeCompare(String(a.at));
export function myAnswers() { return (S.answers || []).filter(a => real(a) && a.by === S.me).sort(newest); }
/* An answer keeps the wording it was given to, so it still reads right if the question is reworded or withdrawn. */
export function shown(a) { const qu = questionById(a.q); return { text: a.text || (qu && qu.text) || "", answer: a.answer || (qu && qu.options[a.pick]) || "" }; }
/* What to store when someone picks an answer. Changing your mind keeps how much it matters and when you first answered. */
export function newAnswer(qu, pick, now) {
  const prev = myAnswer(qu.id);
  return { q: qu.id, by: S.me, pick, text: qu.text, answer: qu.options[pick], weight: prev ? prev.weight || "" : "", at: prev ? prev.at : now, updatedAt: now };
}

/* ---------- who sees an answer ---------- */
export const canSee = a => a.by === S.me || !!myAnswer(a.q);
const answersBy = r => (S.answers || []).filter(a => real(a) && a.by === r);
const rank = a => a.weight === "lot" ? 0 : a.weight === "little" ? 2 : 1;
/* One person's answers as the signed-in person may see them: what matters most to them first. */
export function seenAnswers(r) { return answersBy(r).filter(canSee).sort((a, b) => rank(a) - rank(b) || newest(a, b)); }
export function lockedCount(r) { return answersBy(r).filter(a => !canSee(a)).length; }
/* What the other two said to a question, or null for each if I haven't answered it yet. */
export function othersOn(qid) { const open = !!myAnswer(qid); return PEOPLE.filter(p => p !== S.me).map(p => ({ who: p, a: open ? answerOf(qid, p) : null })); }
/* For Claude: the same answers the signed-in person can see, as one line. */
export function answersText(r) {
  const list = seenAnswers(r).map(a => { const s = shown(a); return `${s.text} ${s.answer}${a.weight === "lot" ? " (matters a lot to them)" : a.weight === "little" ? " (doesn't matter much to them)" : ""}`; });
  return list.length ? list.join("; ").slice(0, 3000) : "none yet";
}

/* ---------- what to ask next ---------- */
const HOLD_MS = 864e5;
function hash(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
/* A question someone else wrote is held back, so that when it turns up says nothing about what they were doing:
   it joins your queue once you've answered one to three others since it was asked, or a day later, whichever is first. */
export function released(qu, now = Date.now()) {
  if (!qu.by || qu.by === S.me) return true;
  const since = (S.answers || []).filter(a => real(a) && a.by === S.me && String(a.at) > String(qu.createdAt)).length;
  return since >= 1 + hash(S.me + qu.id) % 3 || now - new Date(qu.createdAt).getTime() >= HOLD_MS;
}
/* Unanswered questions in the order to ask them: my own first, then the family's that are due, then the bank.
   Skipped ones go to the back and come round again. */
export function queue(skipped = [], now = Date.now()) {
  const open = x => !myAnswer(x.id), fam = asked().filter(open), bank = BANK.filter(open);
  const oldest = (a, b) => String(a.createdAt).localeCompare(String(b.createdAt));
  const mine = fam.filter(x => x.by === S.me).sort(oldest);
  const due = fam.filter(x => x.by !== S.me && (released(x, now) || !bank.length)).sort(oldest);
  const all = mine.concat(due, bank), at = x => skipped.indexOf(x.id);
  return all.filter(x => at(x) < 0).concat(all.filter(x => at(x) >= 0).sort((a, b) => at(a) - at(b)));
}

/* ---------- asking your own ---------- */
export function askedByMe() {
  return asked().filter(x => x.by === S.me).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .map(x => Object.assign({}, x, { answeredBy: PEOPLE.filter(p => p !== S.me && answerOf(x.id, p)) }));
}
/* A question can be withdrawn until one of the others has answered it. */
export function canWithdraw(qu) { return !!qu && qu.by === S.me && !PEOPLE.some(p => p !== S.me && answerOf(qu.id, p)); }
/* Checks a new question and returns what to store, or throws an Error with a message fit to show. */
export function newQuestion(text, options) {
  const t = tidy(text, 140); if (t.length < 8) throw new Error("Write the question out in full.");
  const opts = []; (options || []).map(o => tidy(o, 60)).filter(Boolean).forEach(o => { if (!opts.some(x => x.toLowerCase() === o.toLowerCase())) opts.push(o); });
  if (opts.length < 2) throw new Error("Give at least two different answers to choose from.");
  const same = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "");
  if (allQuestions().some(x => same(x.text) === same(t))) throw new Error("That question is already being asked.");
  return { text: t, options: opts.slice(0, 4) };
}
