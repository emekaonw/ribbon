/* Shared state, constants and small helpers. No DOM in here, so the logic that builds on it can be unit tested. */
export const PEOPLE = ["Emeka", "Dube", "Chioma"];
export const RECIPS = ["Emeka", "Dube", "Chioma", "Mum", "Dad"];
export const BUDGETED = RECIPS;
export const DEFAULT_CONFIG = {
  budgets: { Emeka: 330, Dube: 330, Chioma: 330, Mum: 150, Dad: 150 },
  splits: { Emeka: { Dube: 70, Chioma: 30 }, Dube: { Emeka: 70, Chioma: 30 }, Chioma: { Emeka: 50, Dube: 50 }, Mum: { Emeka: 35, Dube: 35, Chioma: 30 }, Dad: { Emeka: 40, Dube: 40, Chioma: 20 }, Parents: { Emeka: 37.5, Dube: 37.5, Chioma: 25 } }
};
export const APP_START = 2026;
export const NOW_YEAR = new Date().getFullYear();
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

export const S = {
  db: null, config: null, items: [], payments: [], profiles: {}, proposals: [], prefs: {}, feedback: [], picks: [], comments: [], tokens: [], questions: [], answers: [],
  loaded: { config: false, items: false, payments: false, profiles: false, proposals: false, prefs: false },
  err: "", stale: false, readonly: false,
  me: null, uid: null, email: "", authReady: false, importDone: null,
  login: { step: "signin", msg: "", email: "" },
  year: Math.max(Number(store("gift-year")) || NOW_YEAR, NOW_YEAR),
  ai: null, sample: undefined, downloads: undefined, assets: undefined,
  rankDraft: [], rateDraft: { stars: 0, tags: [] }, thanksPhoto: "", thanksPhotoId: "", fbKind: "idea",
  qNow: null, qRedo: null, askKind: "yesno"
};

export const label = r => r === "Parents" ? "Mum & Dad" : r;
export const poss = r => r === "Parents" ? "Mum & Dad's" : r + "'s";
export const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/* £12 for whole pounds, £12.50 otherwise: fewer digits to read in lists. gbp() keeps the pence for money that changes hands. */
export const gbp = n => "£" + (Math.round((Number(n) || 0) * 100) / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const quid = n => { const v = Math.round((Number(n) || 0) * 100) / 100; return Number.isInteger(v) ? "£" + v.toLocaleString("en-GB") : gbp(v); };
export function safeUrl(u) { try { const x = new URL(u); return (x.protocol === "https:" || x.protocol === "http:") ? x.href : ""; } catch (e) { return ""; } }
export function host(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } }
export const stamp = () => new Date().toISOString();
export const byId = id => S.items.find(i => i.id === id);
export function todayDate() { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); }
