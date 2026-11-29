/* Shared interface pieces: icons, avatars, gift cards, sheets, toasts and the celebratory effects. */
import { S, esc, label, quid, safeUrl, host, store } from "./state.js";
import { isGiven, topPickId, inXmasSeason } from "./logic.js";

const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICON = {
  back: svg('<path d="M15 5l-7 7 7 7"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  search: svg('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  gift: svg('<rect x="3.5" y="9" width="17" height="11.5" rx="2"/><path d="M2.5 9h19M12 9v11.5M12 9C10 5 6.5 5.5 7.5 8c.5 1 2.5 1 4.5 1Zm0 0c2-4 5.5-3.5 4.5-1-.5 1-2.5 1-4.5 1Z"/>'),
  people: svg('<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 19.5c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5M16 5.2a3.5 3.5 0 0 1 0 6.6M18.5 14.6c1.6.8 2.7 2.4 3 4.9"/>'),
  pound: svg('<path d="M16.5 7.5c-.6-1.6-2-2.5-3.8-2.5C10.3 5 9 6.6 9 8.6V16c0 1.2-.6 2.3-1.7 3h9.7M6.5 12.5H14"/>'),
  user: svg('<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20c.8-3.8 3.8-6 7.5-6s6.7 2.2 7.5 6"/>'),
  down: svg('<path d="M6 9l6 6 6-6"/>'),
  right: svg('<path d="M9 5l7 7-7 7"/>'),
  edit: svg('<path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17v3Z"/><path d="M14.5 7.5l2 2"/>'),
  out: svg('<path d="M8 16L17 7M9 7h8v8"/>'),
  star: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3.2l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.5l6.1-.7L12 3.2Z"/></svg>',
  lock: svg('<rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>'),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  spark: svg('<path d="M12 3.5l1.8 4.7 4.7 1.8-4.7 1.8L12 16.5l-1.8-4.7L5.5 10l4.7-1.8L12 3.5ZM18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2Z"/>'),
  tag: svg('<path d="M3.5 12.2V5a1.5 1.5 0 0 1 1.5-1.5h7.2a1.5 1.5 0 0 1 1 .44l7.4 7.4a1.5 1.5 0 0 1 0 2.12l-7.2 7.2a1.5 1.5 0 0 1-2.12 0l-7.4-7.4a1.5 1.5 0 0 1-.38-1.06Z"/><circle cx="8.3" cy="8.3" r="1.6"/>'),
  bell: svg('<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15l1.5-2ZM10 20.5a2.2 2.2 0 0 0 4 0"/>'),
  chat: svg('<path d="M4.5 5.5h15a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H10l-4.5 3.5V16.5h-1a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1Z"/>'),
  camera: svg('<path d="M4 8.5h3l1.5-2.5h7L17 8.5h3a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13.5" r="3.2"/>'),
  plug: svg('<path d="M9 3.5v4M15 3.5v4M6.5 7.5h11v4a5.5 5.5 0 0 1-11 0v-4ZM12 17v3.5"/>'),
  bow: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 10.6C9.8 6.3 4.3 5.2 3.4 7.7c-.9 2.6 2.7 5.6 8.6 4.6 5.9 1 9.5-2 8.6-4.6-.9-2.5-6.4-1.4-8.6 2.9Z"/><path d="M10.6 12.6 7.2 20l2.5-.9 1.2 2.4 1.6-8.9ZM13.4 12.6 16.8 20l-2.5-.9-1.2 2.4-1.6-8.9Z" opacity=".7"/></svg>'
};

/* ---------- people ---------- */
export const initials = r => r === "Parents" ? "M&D" : String(r || "?").slice(0, 1);
export function avatar(r, size = "m", badge = "") {
  return `<span class="avatar ${size}${r === "Parents" ? " duo" : ""}" style="--c:var(--p-${esc(r)})" aria-hidden="true">${esc(initials(r))}${badge}</span>`;
}
export const you = r => r === S.me ? "You" : label(r);

/* ---------- gift cards ---------- */
export function statusChip(i) {
  if (i.status === "bought") return `<span class="chip bought">${isGiven(i) ? "Given" : "Bought"}</span>`;
  if (i.status === "claimed") return `<span class="chip claimed">${i.claimedBy === S.me ? "You're getting it" : esc(i.claimedBy || "Someone") + "'s getting it"}</span>`;
  return "";
}
export function picture(i, cls = "") {
  const img = safeUrl(i.image);
  return `<span class="ph ${cls}" style="--c:var(--p-${esc(i.for)})"><span class="phicon">${ICON.gift}</span>${img ? `<img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}</span>`;
}
/* hide: the card is on the signed-in person's own list, so it shows the wish and none of its progress. */
export function giftCard(i, hide) {
  const img = safeUrl(i.image), h = host(i.link);
  const chips = hide ? "" : statusChip(i) || (topPickId(i.for) === i.id ? `<span class="chip top">Top pick</span>` : "");
  return `<a class="gift ${hide ? "" : "is-" + esc(i.status)}" href="#/item/${esc(i.id)}">
    <span class="ph" style="--c:var(--p-${esc(i.for)})"><span class="phicon">${ICON.gift}</span>${img ? `<img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}${i.mostWanted ? `<span class="badge" title="Most wanted">${ICON.star}<span class="sr">Most wanted</span></span>` : ""}${chips ? `<span class="over">${chips}</span>` : ""}</span>
    <span class="gt">${esc(i.title)}</span>
    <span class="gm">${i.price ? `<b>${quid(i.price)}</b>` : ""}${i.for === "Parents" ? `<span>Joint gift</span>` : h ? `<span>${esc(h)}</span>` : ""}</span>
  </a>`;
}
export function starStr(n) { n = Math.round(Number(n) || 0); return "★★★★★".slice(0, n) + "☆☆☆☆☆".slice(0, 5 - n); }
export const stars = n => `<span class="stars" role="img" aria-label="${Number(n) || 0} out of 5">${starStr(n)}</span>`;

/* ---------- toasts ---------- */
export function toast(msg, actionLabel, action) {
  document.querySelectorAll(".toast").forEach(x => x.remove());
  const t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status");
  const s = document.createElement("span"); s.textContent = msg; t.appendChild(s);
  if (actionLabel) { const b = document.createElement("button"); b.type = "button"; b.textContent = actionLabel; b.addEventListener("click", () => { t.remove(); action(); }); t.appendChild(b); }
  document.body.appendChild(t); setTimeout(() => t.remove(), actionLabel ? 7000 : 2600);
}

/* ---------- sheets: short, focused tasks that sit over the page. The phone's back button closes them. ---------- */
const overlay = () => document.getElementById("overlay");
export const sheetOpen = () => !!overlay().innerHTML;
let skipPop = false;
export const takeSkipPop = () => { const v = skipPop; skipPop = false; return v; };
export function openSheet(html, person) {
  if (!sheetOpen()) { try { history.pushState({ rb: "sheet" }, ""); } catch (e) { /* history unavailable */ } }
  overlay().innerHTML = `<div class="scrim" data-act="scrim"><div class="sheet" role="dialog" aria-modal="true" ${person ? `style="--c:var(--p-${esc(person)})"` : ""}><span class="grab" aria-hidden="true"></span>${html}</div></div>`;
  const f = overlay().querySelector("[autofocus],input:not([type=hidden]),select,textarea,button"); if (f) f.focus({ preventScroll: true });
}
/* fromBack: the browser already went back, so there's no history entry left to remove. */
export function closeSheet(fromBack) {
  const had = sheetOpen(); overlay().innerHTML = "";
  if (had && !fromBack && history.state && history.state.rb === "sheet") { skipPop = true; history.back(); }
}
/* Close any sheet, then move to another page once the history has settled. */
export function go(hash) {
  if (sheetOpen() && history.state && history.state.rb === "sheet") { overlay().innerHTML = ""; skipPop = true; window.addEventListener("popstate", () => { location.hash = hash; }, { once: true }); history.back(); }
  else { overlay().innerHTML = ""; location.hash = hash; }
}

/* ---------- festive effects ---------- */
export const REDUCED = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
export function confetti(n) {
  if (REDUCED) return; const c = document.getElementById("confetti"); const ctx = c.getContext("2d");
  const dpr = devicePixelRatio || 1; c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  const cs = getComputedStyle(document.documentElement); const cols = ["--p-Emeka", "--p-Dube", "--p-Chioma", "--p-Mum", "--p-Dad", "--ribbon"].map(v => cs.getPropertyValue(v).trim());
  const P = Array.from({ length: n || 120 }, () => ({ x: c.width / 2 + (Math.random() - .5) * 80 * dpr, y: c.height * 0.42, vx: (Math.random() - .5) * 14 * dpr, vy: (-Math.random() * 13 - 5) * dpr, w: (Math.random() * 6 + 5) * dpr, h: (Math.random() * 10 + 6) * dpr, a: Math.random() * 6, va: (Math.random() - .5) * 0.35, c: cols[Math.floor(Math.random() * cols.length)] }));
  const t0 = performance.now();
  (function f(t) {
    const el = t - t0; ctx.clearRect(0, 0, c.width, c.height);
    P.forEach(p => { p.vy += 0.35 * dpr; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.globalAlpha = Math.max(0, 1 - el / 1800); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.a * 2))); ctx.restore(); });
    if (el < 1900) requestAnimationFrame(f); else ctx.clearRect(0, 0, c.width, c.height);
  })(t0);
}
/* The "wrapped" moment when a gift is marked as bought. */
export function wrapFx(person, text) {
  const fx = document.getElementById("fx");
  fx.innerHTML = `<div class="wrapfx" style="--c:var(--p-${esc(person)})"><div class="box"><span class="knot"></span><span class="lbl">${esc(text)}</span></div></div>`;
  setTimeout(() => confetti(140), REDUCED ? 0 : 900);
  setTimeout(() => { fx.innerHTML = ""; }, REDUCED ? 1400 : 2300);
}
export const snowOn = () => !REDUCED && store("gift-snow") !== "off" && inXmasSeason();
/* A light snowfall behind the home page, in season, unless switched off. */
export function startSnow() {
  const c = document.getElementById("snow"); if (!c) return; const ctx = c.getContext("2d"); let flakes = [], w = 0, h = 0, raf = 0;
  const visible = () => snowOn() && !document.hidden && document.body.dataset.page === "people";
  function size() { const r = c.getBoundingClientRect(), d = devicePixelRatio || 1; w = c.width = Math.round(r.width * d); h = c.height = Math.round(r.height * d); flakes = Array.from({ length: Math.round(r.width / 16) }, () => ({ x: Math.random() * w, y: Math.random() * h, r: (Math.random() * 1.8 + 0.8) * d, s: (Math.random() * 0.35 + 0.15) * d, d: Math.random() * Math.PI * 2 })); }
  function tick() {
    raf = 0; ctx.clearRect(0, 0, w, h); if (!visible()) return;
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--snow").trim() || "rgba(255,255,255,.5)";
    const d = devicePixelRatio || 1;
    flakes.forEach(f => { f.y += f.s; f.d += 0.01; f.x += Math.sin(f.d) * 0.3 * d; if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; } ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill(); });
    raf = requestAnimationFrame(tick);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
  window.addEventListener("resize", () => { size(); kick(); });
  document.addEventListener("visibilitychange", kick);
  window.addEventListener("rb-page", kick);
  size(); kick();
  return () => { size(); kick(); };
}
