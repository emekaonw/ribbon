/* Quick questions: an answer is seen only by those who've answered the same question, and a question one of the
   family wrote arrives without a name and not straight away. */
const test = require("node:test");
const assert = require("node:assert");
const path = require("node:path");
const web = path.join(__dirname, "..", "web", "js");

let S, Q;
test.before(async () => { ({ S } = await import(path.join(web, "state.js"))); Q = await import(path.join(web, "questions.js")); });

const NOW = new Date("2026-11-29T10:00:00Z").getTime(), ago = h => new Date(NOW - h * 36e5).toISOString();
const ans = (q, by, pick, o = {}) => Object.assign({ id: q + "__" + by, q, by, pick, text: "Q " + q, answer: "A" + pick, weight: "", at: ago(48) }, o);
const ask = (id, by, hours) => ({ id, by, text: "How do you listen to music at home?", options: ["Speaker", "Records"], createdAt: ago(hours) });
function setup(me, answers = [], questions = []) { Object.assign(S, { me, answers, questions, readonly: false }); }

test("the bank is well formed: unique ids, two to four answers each", () => {
  assert.ok(Q.BANK.length >= 30);
  assert.strictEqual(new Set(Q.BANK.map(q => q.id)).size, Q.BANK.length);
  for (const q of Q.BANK) { assert.ok(q.options.length >= 2 && q.options.length <= 4, q.id); assert.strictEqual(new Set(q.options).size, q.options.length, q.id); assert.ok(!q.id.includes("__"), q.id); }
});

test("you see someone's answer only once you've answered the same question", () => {
  setup("Emeka", [ans("clothes", "Chioma", 1, { weight: "lot" }), ans("plants", "Chioma", 0), ans("tech", "Chioma", 2, { weight: "little" }), ans("clothes", "Emeka", 0), ans("tech", "Emeka", 0)]);
  assert.deepStrictEqual(Q.seenAnswers("Chioma").map(a => a.q), ["clothes", "tech"], "what matters a lot comes first, what doesn't comes last");
  assert.strictEqual(Q.lockedCount("Chioma"), 1);
  assert.deepStrictEqual(Q.othersOn("clothes").map(o => [o.who, o.a && o.a.answer]), [["Dube", null], ["Chioma", "A1"]]);
  assert.deepStrictEqual(Q.othersOn("plants").map(o => o.a), [null, null], "nothing is shown for a question I haven't answered");
  assert.match(Q.answersText("Chioma"), /Q clothes A1 \(matters a lot to them\)/); assert.doesNotMatch(Q.answersText("Chioma"), /plants/, "Claude is told no more than I can see");
  S.me = "Chioma"; assert.strictEqual(Q.seenAnswers("Chioma").length, 3, "your own answers are always yours to see"); assert.strictEqual(Q.lockedCount("Chioma"), 0);
  S.me = "Dube"; assert.strictEqual(Q.seenAnswers("Chioma").length, 0); assert.strictEqual(Q.lockedCount("Chioma"), 3);
});

test("the queue: the bank in order, minus what I've answered, with skipped ones at the back", () => {
  setup("Emeka", [ans(Q.BANK[0].id, "Emeka", 0), ans(Q.BANK[1].id, "Dube", 0)]);
  const ids = Q.queue().map(q => q.id);
  assert.strictEqual(ids.length, Q.BANK.length - 1); assert.strictEqual(ids[0], Q.BANK[1].id, "someone else's answer doesn't take a question off my list");
  const skipped = Q.queue([Q.BANK[2].id, Q.BANK[1].id]).map(q => q.id);
  assert.strictEqual(skipped[0], Q.BANK[3].id); assert.deepStrictEqual(skipped.slice(-2), [Q.BANK[2].id, Q.BANK[1].id], "skipped questions come round again, oldest skip first");
});

test("a question a sibling wrote is held back, then turns up like any other", () => {
  setup("Emeka", [], [ask("ask1", "Chioma", 1)]);
  assert.ok(!Q.queue([], NOW).some(q => q.id === "ask1"), "not straight after it was asked");
  for (let k = 0; k < 3; k++) S.answers.push(ans(Q.BANK[k].id, "Emeka", 0, { at: ago(0.5) }));
  assert.strictEqual(Q.queue([], NOW)[0].id, "ask1", "after a few more answers it's next");
  setup("Emeka", [], [ask("ask1", "Chioma", 25)]);
  assert.strictEqual(Q.queue([], NOW)[0].id, "ask1", "or a day later, whichever comes first");
  setup("Chioma", [], [ask("ask1", "Chioma", 0)]);
  assert.strictEqual(Q.queue([], NOW)[0].id, "ask1", "the person who asked gets it first");
  setup("Emeka", Q.BANK.map(q => ans(q.id, "Emeka", 0)), [ask("ask1", "Chioma", 1)]);
  assert.deepStrictEqual(Q.queue([], NOW).map(q => q.id), ["ask1"], "with nothing else left to ask, there's nothing to hide it among");
});

test("asking: checked before it's stored, and withdrawable until someone else answers", () => {
  setup("Chioma", [], [ask("ask1", "Chioma", 1), { id: "bad", by: "Chioma", text: "Broken", options: ["One"] }, { id: "stranger", by: "Nobody", text: "Who asked this one?", options: ["A", "B"] }]);
  assert.deepStrictEqual(Q.asked().map(q => q.id), ["ask1"], "malformed questions are dropped");
  assert.deepStrictEqual(Q.newQuestion("  Do you  like jazz? ", ["Yes", "No", "yes", " "]), { text: "Do you like jazz?", options: ["Yes", "No"] });
  assert.throws(() => Q.newQuestion("Jazz?", ["Yes", "No"]), /in full/);
  assert.throws(() => Q.newQuestion("Do you like jazz?", ["Yes", "yes"]), /two different answers/);
  assert.throws(() => Q.newQuestion("how do you listen to music at home", ["A", "B"]), /already being asked/);
  assert.throws(() => Q.newQuestion(Q.BANK[0].text, ["A", "B"]), /already being asked/);
  assert.strictEqual(Q.canWithdraw(Q.questionById("ask1")), true);
  S.answers.push(ans("ask1", "Chioma", 1)); assert.strictEqual(Q.canWithdraw(Q.questionById("ask1")), true, "my own answer doesn't lock it");
  S.answers.push(ans("ask1", "Dube", 0)); assert.strictEqual(Q.canWithdraw(Q.questionById("ask1")), false);
  assert.deepStrictEqual(Q.askedByMe()[0].answeredBy, ["Dube"]);
  S.me = "Dube"; assert.strictEqual(Q.canWithdraw(Q.questionById("ask1")), false); assert.strictEqual(Q.askedByMe().length, 0);
});

test("changing an answer keeps how much it matters and when it was first given", () => {
  setup("Emeka", [ans("clothes", "Emeka", 0, { weight: "lot", at: ago(72) })]);
  const qu = Q.questionById("clothes"), again = Q.newAnswer(qu, 2, ago(0));
  assert.deepStrictEqual([again.pick, again.answer, again.weight, again.at, again.text], [2, qu.options[2], "lot", ago(72), qu.text]);
  assert.strictEqual(Q.newAnswer(Q.questionById("plants"), 1, ago(0)).weight, "");
  assert.deepStrictEqual(Q.shown({ q: "gone", pick: 0, text: "An old question?", answer: "Yes" }), { text: "An old question?", answer: "Yes" }, "an answer outlives its question");
});

test("the sample data's answers match the bank, word for word", async () => {
  const src = require("node:fs").readFileSync(path.join(web, "..", "demo.js"), "utf8");
  assert.doesNotMatch(src, /^import /m, "demo.js stands alone: it is also the old app's backend for the 'before' screenshots");
  const QT = Object.fromEntries([...src.matchAll(/(\w+): "([^"]+\?)"/g)].map(m => [m[1], m[2]]));
  const rows = [...src.matchAll(/ans\("([\w-]+)", "\w+", (QT\.\w+|"[^"]+"|MUSIC\.text), "([^"]+)", (\d)/g)];
  assert.ok(rows.length >= 15);
  for (const [, id, text, answer, pick] of rows) {
    if (id === "ask1") continue;
    const qu = Q.BANK.find(x => x.id === id); assert.ok(qu, id);
    assert.strictEqual(text.startsWith("QT.") ? QT[text.slice(3)] : text.slice(1, -1), qu.text, id); assert.strictEqual(qu.options[Number(pick)], answer, id);
  }
});
