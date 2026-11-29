/* The Ribbon popup: connect once with a key, then add whatever product is on the page to someone's list. */
import { API, APP } from "./config.js";
import { extractProduct } from "./extract.js";

const root = document.getElementById("root");
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const BOW = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 10.6C9.8 6.3 4.3 5.2 3.4 7.7c-.9 2.6 2.7 5.6 8.6 4.6 5.9 1 9.5-2 8.6-4.6-.9-2.5-6.4-1.4-8.6 2.9Z"/><path d="M10.6 12.6 7.2 20l2.5-.9 1.2 2.4 1.6-8.9ZM13.4 12.6 16.8 20l-2.5-.9-1.2 2.4-1.6-8.9Z" opacity=".7"/></svg>`;
const TICK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
const state = { key: "", me: "", people: [], who: "", product: null, shot: 0 };

const saved = keys => new Promise(ok => chrome.storage.local.get(keys, ok));
const save = obj => new Promise(ok => chrome.storage.local.set(obj, ok));

async function api(path, opts = {}) {
  let r;
  try { r = await fetch(API + path, Object.assign({}, opts, { headers: Object.assign({ Authorization: "Bearer " + state.key }, opts.body ? { "Content-Type": "application/json" } : {}) })); }
  catch (e) { throw Object.assign(new Error("Couldn't reach Ribbon. Check your connection."), { status: 0 }); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || "Something went wrong. Try again."), { status: r.status, duplicate: !!j.duplicate });
  return j;
}

/* ---------- reading the page ---------- */
async function readPage() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const base = { title: (tab && tab.title) || "", url: (tab && tab.url) || "", price: null, image: "", images: [], site: "" };
  if (!tab || !/^https?:/.test(tab.url || "")) return Object.assign(base, { url: "", title: "", blank: true });
  try { const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: extractProduct }); return Object.assign(base, (res && res.result) || {}); }
  catch (e) { return base; }   /* some pages (the Chrome Web Store, PDFs) can't be read: fall back to the tab's title and address */
}

/* ---------- screens ---------- */
const head = extra => `<div class="top"><span class="brand">${BOW}Ribbon</span>${extra || ""}</div>`;
function viewConnect(msg) {
  root.innerHTML = `${head()}<h1>Connect to Ribbon</h1>
    <ol><li>Open Ribbon and go to <b>You</b>, then <b>Connect</b>.</li><li>Create a key for the extension and copy it.</li><li>Paste it here.</li></ol>
    <form id="connect"><label for="key">Your key</label><input id="key" name="key" type="password" autocomplete="off" spellcheck="false" placeholder="rbn_…" required>
    <p class="err" role="alert" style="margin-top:8px">${esc(msg || "")}</p><button class="btn" type="submit" style="margin-top:10px">Connect</button></form>
    <a class="link center" href="${esc(APP)}#/you/connect" target="_blank" rel="noopener">Open Ribbon</a>`;
  document.getElementById("key").focus();
}
function whoHint(p) { return !p ? "" : p.name === "Me" ? "Goes on your own wish list." : p.surprise ? `A surprise: ${p.name} won't see it.` : p.id === "Parents" ? "One joint present for Mum and Dad." : `Goes on ${p.name}'s list.`; }
function viewAdd(msg, dupe) {
  const p = state.product, img = p.images[state.shot] || p.image || "";
  root.innerHTML = `${head(`<button type="button" class="link" id="disconnect">Disconnect</button>`)}
    <form id="add">
      <div class="product"><div class="photo">${img ? `<img src="${esc(img)}" alt="" referrerpolicy="no-referrer">` : `<span class="none">No photo</span>`}${p.images.length > 1 ? `<button type="button" id="nextshot" aria-label="Use a different photo">${state.shot + 1} of ${p.images.length}</button>` : ""}</div>
        <div class="fields"><textarea id="title" name="title" aria-label="What is it?" maxlength="200" required placeholder="What is it?">${esc(p.title)}</textarea>
          <div class="pricerow"><span>£</span><input id="price" name="price" type="number" inputmode="decimal" min="0" step="0.01" aria-label="Price in pounds" placeholder="Price" value="${p.price == null ? "" : esc(p.price)}"></div>
          ${p.foreign ? `<p class="hint">The page shows ${esc(p.foreign)}. Add the price in pounds.</p>` : ""}</div></div>
      <div style="margin-top:14px"><span class="label">Who's it for?</span><div class="who">${state.people.map(x => `<label style="--c:var(--p-${esc(x.id === "Parents" ? "Parents" : x.id)})"><input type="radio" name="who" value="${esc(x.id)}" ${x.id === state.who ? "checked" : ""}><i${x.id === "Parents" ? ` class="duo"` : ""}>${esc(x.id === "Parents" ? "M&D" : x.id.slice(0, 1))}</i>${esc(x.name)}</label>`).join("")}</div>
        <p class="hint" id="whohint">${esc(whoHint(state.people.find(x => x.id === state.who)))}</p></div>
      <div style="margin-top:12px"><label for="note">Size, colour, notes</label><input id="note" name="note" maxlength="200" placeholder="Optional"></div>
      <p class="err" role="alert" style="margin-top:10px">${esc(msg || "")}</p>
      <button class="btn" type="submit" style="margin-top:10px" ${dupe ? `data-anyway="1"` : ""}>${dupe ? "Add it anyway" : "Add to Ribbon"}</button>
    </form>${p.blank ? `<p class="hint center">Open a product page, then click Ribbon to fill this in.</p>` : p.site ? `<p class="hint center">From ${esc(p.site)}</p>` : ""}`;
}
function viewDone(r) {
  root.innerHTML = `<div class="done" style="display:grid;gap:10px"><span class="tick">${TICK}</span><h1>Added</h1><p class="hint">${esc(r.title)} is in ${esc(r.where)}.</p>
    <div class="row" style="margin-top:8px"><a class="btn soft" href="${esc(APP)}#/item/${esc(r.id)}" target="_blank" rel="noopener">Open in Ribbon</a><button type="button" class="btn" id="close">Done</button></div></div>`;
  document.getElementById("close").focus();
}

/* ---------- actions ---------- */
/* Keep what has been typed when the form is redrawn. */
function keepTyped() { const f = document.getElementById("add"); if (!f) return; state.product.title = f.elements.title.value; state.product.price = f.elements.price.value === "" ? null : f.elements.price.value; state.noteDraft = f.elements.note.value; }
function redraw(msg, dupe) { viewAdd(msg, dupe); if (state.noteDraft) document.getElementById("note").value = state.noteDraft; }

root.addEventListener("click", async ev => {
  const id = ev.target.id;
  if (id === "close") window.close();
  if (id === "nextshot") { keepTyped(); state.shot = (state.shot + 1) % state.product.images.length; redraw(); }
  if (id === "disconnect") { await save({ key: "", me: "", people: [] }); state.key = ""; viewConnect(); }
});
root.addEventListener("change", ev => {
  if (ev.target.name !== "who") return;
  state.who = ev.target.value; save({ who: state.who });
  document.getElementById("whohint").textContent = whoHint(state.people.find(x => x.id === state.who));
  const b = document.querySelector("#add button[type=submit]"); if (b.dataset.anyway) { delete b.dataset.anyway; b.textContent = "Add to Ribbon"; document.querySelector("#add .err").textContent = ""; }
});
root.addEventListener("submit", async ev => {
  ev.preventDefault(); const f = ev.target, btn = f.querySelector("button[type=submit]"), err = f.querySelector(".err");
  if (f.id === "connect") {
    const key = f.elements.key.value.trim().replace(/^.*\/k\//, "");   /* a pasted connector address works too */
    if (!/^rbn_[\w-]{40,60}$/.test(key)) { err.textContent = "That doesn't look like a Ribbon key. It starts with rbn_"; return; }
    btn.disabled = true; btn.textContent = "Connecting…"; state.key = key;
    try { const me = await api("/me"); state.me = me.name; state.people = me.people; await save({ key, me: me.name, people: me.people }); await start(); }
    catch (e) { state.key = ""; viewConnect(e.status === 401 ? "Ribbon doesn't recognise that key. Create a new one and try again." : e.message); }
    return;
  }
  if (f.id === "add") {
    keepTyped(); const p = state.product, title = f.elements.title.value.trim();
    if (!title) { err.textContent = "Give it a name."; f.elements.title.focus(); return; }
    if (!state.who) { err.textContent = "Choose who it's for."; return; }
    btn.disabled = true; btn.textContent = "Adding…";
    try {
      const body = { for: state.who, title, link: p.url || "", image: p.images[state.shot] || p.image || "", note: f.elements.note.value.trim(), allowDuplicate: !!btn.dataset.anyway };
      if (f.elements.price.value !== "") body.price = Number(f.elements.price.value);
      viewDone(await api("/items", { method: "POST", body: JSON.stringify(body) }));
    } catch (e) {
      if (e.status === 401) { await save({ key: "" }); state.key = ""; viewConnect("That key no longer works. Create a new one in Ribbon."); return; }
      redraw(e.message, e.duplicate);
    }
  }
});

async function start() {
  const s = await saved(["key", "me", "people", "who"]);
  state.key = state.key || s.key || ""; if (!state.key) { viewConnect(); return; }
  state.me = state.me || s.me || ""; state.people = state.people.length ? state.people : (s.people || []);
  state.who = state.people.some(x => x.id === s.who) ? s.who : "";
  state.product = await readPage(); state.shot = 0;
  viewAdd();
  /* Refresh who's in the family in the background; it rarely changes. */
  api("/me").then(me => { if (JSON.stringify(me.people) !== JSON.stringify(state.people)) { state.people = me.people; save({ me: me.name, people: me.people }); keepTyped(); redraw(); } })
    .catch(async e => { if (e.status === 401) { await save({ key: "" }); state.key = ""; viewConnect("That key no longer works. Create a new one in Ribbon."); } });
}
start();
