/* Sign-in, your account, gift profiles, connections (Claude and the Chrome extension), feedback and the short intro. */
import { S, MONTHS, esc, store } from "./state.js";
import * as L from "./logic.js";
import { ICON, avatar } from "./ui.js";
import { bar, backBtn } from "./views-gifts.js";
import { myAnswers } from "./questions.js";
import { profileAnswers } from "./views-questions.js";

export const APP_VERSION = "%%RIBBON_VERSION%%";
export const IS_DEV = /^%%/.test(APP_VERSION);

/* ---------- sign-in ---------- */
export function viewLogin() {
  const st = S.login, em = esc(st.email || "");
  const shell = inner => `<div class="login"><div class="loginhead"><span class="brand big">${ICON.bow}Ribbon</span><h1 class="display">Gifts, sorted between the three of you.</h1><p>Wish lists, surprises, budgets and who owes whom.</p></div>${inner}</div>`;
  if (!S.authReady) return shell(`<p class="hint center">Loading…</p>`);
  if (st.step === "notallowed") return shell(`<div class="card logincard"><h2>This email isn't on the list</h2><p class="hint">You're signed in as ${esc(S.email)}, but Ribbon only opens for the three emails it was set up with. Sign out and use the one you gave Dube, or ask him to add this one.</p><button type="button" class="btn big" data-act="signout">Sign out</button></div>`);
  if (st.step === "reset") return shell(`<form id="resetForm" class="card logincard"><h2>Reset your password</h2><p class="hint">We'll email you a link to choose a new one.</p>
      <div class="field"><label for="r-em">Email</label><input id="r-em" name="email" type="email" autocomplete="email" value="${em}" required></div>
      <p id="loginErr" class="err" role="alert">${esc(st.msg || "")}</p>
      <button class="btn big" type="submit">Send reset link</button><button type="button" class="linkbtn" data-act="lstep" data-s="signin">Back to sign in</button></form>`);
  if (st.step === "create") return shell(`<form id="createForm" class="card logincard"><h2>Create your account</h2><p class="hint">Use the email you gave Dube. Ribbon knows which of you it belongs to.</p>
      <div class="field"><label for="c-em">Email</label><input id="c-em" name="email" type="email" autocomplete="email" value="${em}" required></div>
      <div class="field"><label for="c-pw">Password</label><input id="c-pw" name="pw" type="password" autocomplete="new-password" minlength="6" required><p class="hint">At least 6 characters.</p></div>
      <div class="field"><label for="c-pw2">Type it again</label><input id="c-pw2" name="pw2" type="password" autocomplete="new-password" minlength="6" required></div>
      <p id="loginErr" class="err" role="alert">${esc(st.msg || "")}</p>
      <button class="btn big" type="submit">Create account</button><button type="button" class="linkbtn" data-act="lstep" data-s="signin">I already have one</button></form>`);
  return shell(`<form id="signinForm" class="card logincard"><h2>Sign in</h2>
      <div class="field"><label for="l-em">Email</label><input id="l-em" name="email" type="email" autocomplete="email" value="${em}" required></div>
      <div class="field"><label for="l-pw">Password</label><input id="l-pw" name="pw" type="password" autocomplete="current-password" required></div>
      <p id="loginErr" class="err" role="alert">${esc(st.msg || "")}</p>
      <button class="btn big" type="submit">Sign in</button>
      <p class="loginlinks"><button type="button" class="linkbtn" data-act="lstep" data-s="create">First time? Create an account</button><button type="button" class="linkbtn" data-act="lstep" data-s="reset">Forgot password?</button></p></form>`);
}

/* ---------- you ---------- */
const row = (href, title, sub, extra = "") => `<a class="navrow" href="${href}"><span><b>${title}</b>${sub ? `<small>${sub}</small>` : ""}</span>${extra}${ICON.right}</a>`;
const actrow = (act, title, sub) => `<button type="button" class="navrow" data-act="${act}"><span><b>${title}</b>${sub ? `<small>${sub}</small>` : ""}</span></button>`;
export function viewYou(push) {
  const done = (S.prefs[S.me] || {}).profileDone, fb = S.feedback.length, qn = myAnswers().length;
  const pushRow = push === "on" ? actrow("disablepush", "Reminders are on", "Birthdays, Christmas and replies. Tap to turn off on this phone.")
    : push === "off" ? actrow("enablepush", "Turn on reminders", "30 and 7 days before each birthday, and when someone replies.")
    : push === "install" ? `<div class="navrow static"><span><b>Reminders</b><small>On iPhone, add Ribbon to your home screen first: in Safari tap Share, then Add to Home Screen.</small></span></div>`
    : push === "denied" ? `<div class="navrow static"><span><b>Reminders are blocked</b><small>Turn notifications on for Ribbon in your phone's settings.</small></span></div>` : "";
  return `<header class="bar"><h1 class="bartitle left">You</h1></header>
  <div class="pad">
  <section class="youhead" style="--c:var(--p-${S.me})">${avatar(S.me, "l")}<div><h2 class="display">${esc(S.me)}</h2><p class="muted">${esc(S.email)}</p></div></section>
  <section class="block"><div class="card list">
    ${row("#/profile/" + S.me, "Your sizes, likes and birthday", done ? "What the others see when they shop for you" : "Not filled in yet", done ? "" : `<span class="dot"></span>`)}
    ${row("#/questions", "Quick questions", qn ? `${qn} answered. The others see one once they've answered it too.` : "Short ones about what you like, to help the others choose")}
    ${row("#/p/" + S.me, "Your wish list", "")}
  </div></section>
  <section class="block"><h2 class="kicker">Connect</h2><div class="card list">
    ${row("#/you/connect", "Claude and the Chrome extension", "Ask Claude for gift ideas, or add from any shop in a click")}
  </div></section>
  <section class="block"><h2 class="kicker">This phone</h2><div class="card list">
    ${pushRow}
    <label class="navrow toggle"><span><b>Falling snow</b><small>On the home page, November to early January</small></span><input type="checkbox" id="snowToggle" ${store("gift-snow") !== "off" ? "checked" : ""}><span class="track" aria-hidden="true"></span></label>
    ${actrow("checkupdate", "Check for updates", "Ribbon " + esc(IS_DEV ? "dev" : APP_VERSION))}
  </div></section>
  <section class="block"><h2 class="kicker">Ribbon</h2><div class="card list">
    ${row("#/feedback", "Feedback and requests", fb ? `${fb} so far` : "Report a problem or ask for a change")}
    ${actrow("replaytour", "Show the intro again", "")}
    ${actrow("exportribbon", "Download a backup", "Everything, as one file")}
    ${S.importDone === false ? actrow("importold", "Import from the old app", "") + `<input type="file" id="importFile" accept="application/json,.json" hidden>` : ""}
  </div></section>
  <section class="block"><h2 class="kicker">Account</h2><div class="card list">
    ${row("#/you/password", "Change password", "")}
    <button type="button" class="navrow danger" data-act="signout"><span><b>Sign out</b><small>On this phone only</small></span></button>
  </div></section></div>`;
}
export function viewPassword() {
  return `<form id="pwForm" data-back="#/you" class="formpage"><header class="bar">${backBtn("#/you")}<span class="bartitle">Change password</span><button class="btn small" type="submit">Save</button></header>
  <div class="fields"><div class="field"><label for="a-old">Current password</label><input id="a-old" name="old" type="password" autocomplete="current-password" required></div>
  <div class="field"><label for="a-new">New password</label><input id="a-new" name="pw" type="password" autocomplete="new-password" minlength="6" required><p class="hint">At least 6 characters.</p></div>
  <p id="aErr" class="err" role="alert"></p></div></form>`;
}

/* ---------- connections ---------- */
export function viewConnect(endpoints) {
  const nt = S.newToken, mcp = nt ? `${endpoints.mcp}/k/${nt.token}` : "";
  return bar(backBtn("#/you"), "Connect") + `<div class="pad">
  <p class="intro">Each connection gets its own key. A key sees exactly what you see, so your own surprises stay hidden from it too.</p>
  ${nt ? `<section class="card newkey"><p class="kicker gold">Your new key</p><h2>Copy it now. It isn't shown again.</h2>
    ${nt.label === "Claude" ? `<p class="hint">Paste this address into Claude as a custom connector.</p><code id="keyval">${esc(mcp)}</code>` : `<p class="hint">Paste this into the Ribbon extension.</p><code id="keyval">${esc(nt.token)}</code>`}
    <div class="actions"><button type="button" class="btn" data-act="copykey">Copy</button><button type="button" class="btn soft" data-act="donekey">Done</button></div></section>` : ""}
  <section class="card connect"><span class="aiicon">${ICON.spark}</span><h2>Ask Claude for gift ideas</h2>
    <p>Claude can read the lists, sizes and past ratings, look for real products, and save ideas straight into Ribbon.</p>
    <ol><li>Create a key below.</li><li>In Claude, open Settings, then Connectors, and add a custom connector with the address you're given.</li><li>Ask something like “What should I get Chioma for her birthday? Keep it under £60.”</li></ol>
    ${S.readonly ? "" : `<button type="button" class="btn" data-act="newkey" data-label="Claude">Create a key for Claude</button>`}</section>
  <section class="card connect"><span class="aiicon">${ICON.plug}</span><h2>Add from any shop</h2>
    <p>The Ribbon extension for Chrome reads the product you're looking at (name, price and photo) and adds it to a list in one click.</p>
    <ol><li>Install it in Chrome: open <code>chrome://extensions</code>, turn on Developer mode, choose “Load unpacked” and pick Ribbon's <code>extension</code> folder.</li><li>Create a key below and paste it into the extension.</li><li>On any product page, click the Ribbon button in the toolbar.</li></ol>
    ${S.readonly ? "" : `<button type="button" class="btn" data-act="newkey" data-label="Chrome extension">Create a key for the extension</button>`}</section>
  <section class="block"><h2 class="kicker">Your keys</h2>${S.tokens.length ? `<div class="card list">${S.tokens.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).map(t => `<div class="navrow static"><span><b>${esc(t.label || "Key")}</b><small>Created ${esc(new Date(t.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }))}${t.lastUsedAt ? ` · last used ${esc(new Date(t.lastUsedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" }))}` : " · not used yet"}</small></span><button type="button" class="btn small ghost danger" data-act="revokekey" data-id="${esc(t.id)}">Revoke</button></div>`).join("")}</div>` : `<p class="hint">No keys yet.</p>`}
  <p id="keyErr" class="err" role="alert"></p></section></div>`;
}

/* ---------- gift profiles ---------- */
export function viewProfile(r) {
  const p = L.profileOf(r), s = p.sizes || {}, f = p.favs || {}, b = L.bdayParts(r), bi = L.bdayInfo(r), me = r === S.me;
  const group = (title, rows) => rows.length ? `<section class="block"><h2 class="kicker">${title}</h2><dl class="card facts">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl></section>` : "";
  const sizes = L.SIZE_FIELDS.filter(([k]) => s[k]).map(([k, l]) => [l.split(" (")[0], s[k]]);
  const likes = L.FAV_FIELDS.filter(([k]) => f[k]).map(([k, l]) => [l.replace("Favourite ", "").replace(" or shops", "").replace(/^./, c => c.toUpperCase()), f[k]]);
  const other = [p.dislikes && ["Not keen on", p.dislikes], p.text && ["Notes", p.text]].filter(Boolean);
  const any = sizes.length || likes.length || other.length || b;
  return bar(backBtn(me ? "#/you" : "#/p/" + r), "", L.canEditProfile(r) && !S.readonly ? `<a class="btn soft small" href="#/profile/${r}/edit">${ICON.edit}Edit</a>` : "") + `<div class="pad">
  <section class="youhead" style="--c:var(--p-${r})">${avatar(r, "l")}<div><h1 class="display">${me ? "Your gift profile" : esc(r)}</h1><p class="muted">${b ? `Birthday ${b.dd} ${MONTHS[b.mm - 1]}${bi && bi.soon ? ` · in ${bi.days} day${bi.days === 1 ? "" : "s"}` : ""}` : "No birthday saved"}</p></div></section>
  ${any ? group("Sizes", sizes) + group("Likes", likes) + group("Good to know", other) : `<p class="hint">No sizes or likes saved for ${me ? "you" : esc(r)} yet.</p>`}
  ${profileAnswers(r)}
  ${L.canEditProfile(r) ? "" : `<p class="hint center">Only ${esc(r)} can change this.</p>`}</div>`;
}
export function viewProfileForm(r, q) {
  if (!L.canEditProfile(r)) return viewProfile(r);
  const p = L.profileOf(r), s = p.sizes || {}, f = p.favs || {}, b = L.bdayParts(r) || {}, mine = r === S.me, onboarding = q.has("welcome");
  const backTo = onboarding ? "#/" : "#/profile/" + r;
  return `<form id="prefsForm" data-r="${esc(r)}" data-onboarding="${onboarding ? "1" : ""}" data-back="${backTo}" class="formpage" novalidate>
  <header class="bar">${onboarding ? `<button type="button" class="btn small ghost" data-act="skipprofile">Skip</button>` : `<a class="iconbtn" href="${backTo}" data-back aria-label="Cancel">${ICON.close}</a>`}<span class="bartitle">${onboarding ? "" : mine ? "Your profile" : esc(r) + "'s profile"}</span><button class="btn small" type="submit">Save</button></header>
  <div class="fields">
  ${onboarding ? `<div class="welcome"><h1 class="display">Welcome, ${esc(S.me)}.</h1><p>First, a few details so the others can get your presents right. Fill in what you can; you can change it any time.</p></div>` : `<p class="hint">Everyone in the family can see this.</p>`}
  <fieldset class="field"><legend>Birthday</legend><div class="two"><div class="field"><label for="pf-dd">Day</label><select id="pf-dd" name="bd"><option value="">–</option>${Array.from({ length: 31 }, (_, k) => `<option ${b.dd === k + 1 ? "selected" : ""}>${k + 1}</option>`).join("")}</select></div>
  <div class="field"><label for="pf-mm">Month</label><select id="pf-mm" name="bm"><option value="">–</option>${MONTHS.map((m, k) => `<option value="${k + 1}" ${b.mm === k + 1 ? "selected" : ""}>${m}</option>`).join("")}</select></div></div><p class="hint">Everyone gets a reminder ${L.BDAY_WINDOW} days before, and again a week before.</p></fieldset>
  <fieldset class="field"><legend>Sizes</legend><div class="two">${L.SIZE_FIELDS.map(([k, l]) => `<div class="field"><label for="pf-${k}">${l}</label><input id="pf-${k}" name="s_${k}" maxlength="80" value="${esc(s[k] || "")}"></div>`).join("")}</div></fieldset>
  <fieldset class="field"><legend>Likes</legend>${L.FAV_FIELDS.map(([k, l]) => `<div class="field"><label for="pf-${k}">${l}</label><input id="pf-${k}" name="f_${k}" maxlength="160" value="${esc(f[k] || "")}"></div>`).join("")}
  <div class="field"><label for="pf-dis">Not keen on</label><input id="pf-dis" name="dislikes" maxlength="160" value="${esc(p.dislikes || "")}" placeholder="e.g. candles, anything orange"></div>
  <div class="field"><label for="pf-t">Anything else</label><textarea id="pf-t" name="text" rows="3" maxlength="600">${esc(p.text || "")}</textarea></div></fieldset>
  <p id="pfErr" class="err" role="alert"></p></div></form>`;
}

/* ---------- feedback ---------- */
const FB_KINDS = [["bug", "Something's broken"], ["idea", "Idea or request"], ["other", "Other"]];
const FB_STATUS = { new: "New", planned: "Planned", done: "Done", wontdo: "Not doing" };
export function feedbackList() {
  const list = S.feedback.slice().sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const votes = x => Object.keys(x.votes || {}).filter(k => x.votes[k]).length;
  return list.length ? `<h2 class="kicker">Sent so far</h2><div class="rows">${list.map(x => `<article class="card fb"><p class="fbmeta"><span class="chip ${x.status === "done" ? "bought" : x.status === "planned" ? "claimed" : ""}">${esc(FB_STATUS[x.status] || "New")}</span>${esc((FB_KINDS.find(k => k[0] === x.kind) || ["", "Other"])[1])} · ${esc(x.by || "Someone")}, ${esc(new Date(x.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" }))}</p><p>${esc(x.text)}</p>${x.reply ? `<p class="muted">Reply: ${esc(x.reply)}</p>` : ""}<p class="fbact"><button type="button" class="vote" data-act="fbvote" data-id="${esc(x.id)}" aria-pressed="${!!(x.votes || {})[S.me]}">+1${votes(x) ? " · " + votes(x) : ""}</button>${x.by === S.me && (x.status || "new") === "new" ? `<button type="button" class="linkbtn danger" data-act="fbdel" data-id="${esc(x.id)}">Delete</button>` : ""}</p></article>`).join("")}</div>` : "";
}
export function viewFeedback() {
  return bar(backBtn("#/you"), "Feedback") + `<div class="pad"><form id="fbForm" class="fields flush">
  <p class="hint">Found a problem, or want something changed? Everyone in the family can see what's sent here.</p>
  <div class="chips" role="radiogroup" aria-label="Type">${FB_KINDS.map(([k, l]) => `<button type="button" role="radio" data-act="fbkind" data-k="${k}" aria-checked="${(S.fbKind || "idea") === k}">${l}</button>`).join("")}</div>
  <div class="field"><label for="fb-t">What's on your mind?</label><textarea id="fb-t" name="text" rows="4" maxlength="1000" required></textarea></div>
  <p id="fbErr" class="err" role="alert"></p><button class="btn" type="submit">Send feedback</button></form>
  <section class="block" id="fbList">${feedbackList()}</section></div>`;
}

/* ---------- a short intro, shown once ---------- */
export const INTRO = [
  { art: "people", title: "Pick who you're shopping for", body: "Everyone has a list. Open a person to see what they've asked for, and what the rest of you are planning." },
  { art: "steps", title: "Claim it, buy it, give it", body: "Tap “I'll get this” so nobody buys the same thing. Mark it as bought, and the cost is shared out for you." },
  { art: "lock", title: "Under wraps stays under wraps", body: "You only ever see your own wish list. What the others suggest or buy for you stays hidden until it's given." },
  { art: "money", title: "Money sorts itself out", body: "Ribbon keeps track of who owes whom, in the fewest payments. Budgets and splits only change when all three of you agree." }
];
export function introHtml(k) {
  const st = INTRO[k], last = k === INTRO.length - 1;
  const art = { people: `<div class="introart">${["Mum", "Dad", "Dube", "Chioma"].filter(r => r !== S.me).slice(0, 3).map(r => avatar(r, "l")).join("")}</div>`,
    steps: `<div class="introart"><ol class="steps"><li class="done"><span class="dot">${ICON.check}</span>Idea</li><li class="now"><span class="dot"></span>Claimed</li><li><span class="dot"></span>Bought</li><li><span class="dot"></span>Given</li></ol></div>`,
    lock: `<div class="introart"><span class="bigicon">${ICON.lock}</span></div>`, money: `<div class="introart"><span class="bigicon">${ICON.pound}</span></div>` }[st.art];
  return `<div class="intro-scrim"><div class="introcard" role="dialog" aria-modal="true" aria-labelledby="introTitle">${art}
    <p class="kicker">${k + 1} of ${INTRO.length}</p><h2 id="introTitle" class="display">${esc(st.title)}</h2><p>${esc(st.body)}</p>
    <div class="actions"><button type="button" class="btn big" data-intro="next">${last ? "Get started" : "Next"}</button>${last ? "" : `<button type="button" class="btn big ghost" data-intro="skip">Skip</button>`}</div></div></div>`;
}
