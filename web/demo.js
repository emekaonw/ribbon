/* Ribbon demo mode: an in-memory stand-in for ribbon-firebase.js, loaded when the page is opened with ?demo.
   Nothing is saved and nothing leaves the browser. It exposes the same window.RB the real backend does,
   seeded with made-up gifts, so the app can be tried (and screenshotted) without an account.
   ?demo=Chioma signs in as someone else; ?demo&tour shows the first-run intro; ?demo&proposal adds a pending budget change. */
const q = new URLSearchParams(location.search);
const ME = ["Emeka", "Dube", "Chioma"].find(n => n.toLowerCase() === String(q.get("demo") || "").toLowerCase()) || "Emeka";
const img = name => new URL("demo/img/" + name + ".svg", location.href).href;
const Y = new Date().getFullYear();
/* One "now" for the whole seed, so things made on the same day share a timestamp and lists keep the order written here. */
const NOW = Date.now();
const at = (d = 0) => new Date(NOW - d * 864e5).toISOString();

let n = 0;
const item = (o) => Object.assign({ id: "d" + (++n), year: Y, status: "idea", link: "", price: null, note: "", mostWanted: false, claimedBy: "", paidBy: "", addedBy: o.for === "Mum" || o.for === "Dad" ? "Emeka" : o.for, createdAt: at(20), updatedAt: at(2) }, o);
const shop = (host, slug) => "https://www." + host + "/p/" + slug;

const MUSIC = { text: "How do you mostly listen to music at home?", options: ["Phone or a speaker", "Headphones", "Records or CDs", "I don't much"], by: "Chioma", createdAt: at(3) };
/* Answers keep the wording they were given to, so they are written out here: this file is also the old app's backend
   for the "before" screenshots (dev/before.mjs), and must not import anything from the new one. */
const ans = (q, by, text, answer, pick, weight, days) => ({ id: q + "__" + by, data: { q, by, pick, text, answer, weight, at: at(days), updatedAt: at(days) } });
const QT = { unwrap: "Something to unwrap, or something to do?", surprise: "Be surprised, or get what you asked for?", big: "One big present or a few small ones?", clothes: "Clothes as a present?" };

const SEED = {
  config: [{ id: "main", data: { history: [{ fromYear: 0, carry: true,
    budgets: { Emeka: 330, Dube: 330, Chioma: 330, Mum: 150, Dad: 150 },
    splits: { Emeka: { Dube: 70, Chioma: 30 }, Dube: { Emeka: 70, Chioma: 30 }, Chioma: { Emeka: 50, Dube: 50 }, Mum: { Emeka: 35, Dube: 35, Chioma: 30 }, Dad: { Emeka: 40, Dube: 40, Chioma: 20 }, Parents: { Emeka: 37.5, Dube: 37.5, Chioma: 25 } } }] } }],
  items: [
    /* Mum */
    item({ for: "Mum", title: "Stoneware mug set, terracotta", price: 38, image: img("mugs"), link: shop("lakeland.co.uk", "stoneware-mugs"), note: "Set of four" }),
    item({ for: "Mum", title: "Silk scarf, plum", price: 65, image: img("scarf"), link: shop("johnlewis.com", "silk-scarf"), mostWanted: true, status: "claimed", claimedBy: "Chioma", addedBy: "Chioma" }),
    item({ for: "Mum", title: "Hand trowel and fork set", price: 28, image: img("garden"), link: shop("crocus.co.uk", "trowel-set"), addedBy: "Dube" }),
    item({ for: "Mum", title: "Fig and cedar candle", price: 48, image: img("candle"), link: shop("libertylondon.com", "fig-candle"), status: "bought", claimedBy: "Emeka", paidBy: "Emeka", occasion: "christmas", stage: "arrived" }),
    item({ for: "Mum", title: "Afternoon tea for two", price: 70, note: "Somewhere near Richmond", addedBy: "Chioma" }),
    /* Dad */
    item({ for: "Dad", title: "Leather card wallet, tan", price: 55, image: img("wallet"), link: shop("aspinaloflondon.com", "card-wallet"), status: "bought", claimedBy: "Dube", paidBy: "Dube", occasion: "christmas", stage: "ordered" }),
    item({ for: "Dad", title: "Noise-cancelling headphones", price: 129, image: img("headphones"), link: shop("johnlewis.com", "nc-headphones"), mostWanted: true, addedBy: "Dube" }),
    item({ for: "Dad", title: "Whisky tumblers, pair", price: 35, image: img("glasses"), link: shop("selfridges.com", "tumblers") }),
    item({ for: "Dad", title: "Lambswool jumper, forest green", price: 79, image: img("jumper"), link: shop("marksandspencer.com", "lambswool-jumper"), note: "Size L", addedBy: "Chioma" }),
    /* Dube */
    item({ for: "Dube", title: "Mechanical keyboard, 75%", price: 109.99, image: img("keyboard"), link: shop("keychron.uk", "k2"), mostWanted: true, note: "Brown switches" }),
    item({ for: "Dube", title: "Trail running shoes", price: 120, image: img("runners"), link: shop("runnersneed.com", "trail-shoes"), note: "UK 10", status: "claimed", claimedBy: "Emeka" }),
    item({ for: "Dube", title: "Hand coffee grinder", price: 89, image: img("grinder"), link: shop("pactcoffee.com", "hand-grinder") }),
    item({ for: "Dube", title: "Record player, walnut", price: 149, image: img("turntable"), link: shop("richersounds.com", "turntable"), addedBy: "Chioma", note: "He's been borrowing mine" }),
    item({ for: "Dube", title: "West African cookbook", price: 26, image: img("cookbook"), link: shop("waterstones.com", "cookbook"), addedBy: "Emeka" }),
    /* Chioma */
    item({ for: "Chioma", title: "35mm film camera", price: 95, image: img("camera"), link: shop("analoguewonderland.co.uk", "35mm-camera"), mostWanted: true }),
    item({ for: "Chioma", title: "Rose and amber perfume, 50ml", price: 82, image: img("perfume"), link: shop("spacenk.com", "rose-amber") }),
    item({ for: "Chioma", title: "Yoga mat, teal", price: 48, image: img("yogamat"), link: shop("sweatybetty.com", "yoga-mat") }),
    item({ for: "Chioma", title: "Brass desk lamp", price: 65, image: img("lamp"), link: shop("made.com", "desk-lamp") }),
    item({ for: "Chioma", title: "Ceramic vase, cream", price: 42, image: img("vase"), link: shop("habitat.co.uk", "ceramic-vase"), addedBy: "Emeka", note: "For the new flat" }),
    item({ for: "Chioma", title: "Leather weekend bag", price: 110, image: img("weekender"), link: shop("johnlewis.com", "weekend-bag"), addedBy: "Dube", status: "claimed", claimedBy: "Dube" }),
    item({ for: "Chioma", title: "Pottery class for two", price: 60, addedBy: "Emeka" }),
    /* Emeka */
    item({ for: "Emeka", title: "Roll-top backpack, slate", price: 95, image: img("backpack"), link: shop("stubbleandco.com", "roll-top"), mostWanted: true }),
    item({ for: "Emeka", title: "Sunglasses, tortoiseshell", price: 140, image: img("sunglasses"), link: shop("cubitts.com", "sunglasses") }),
    item({ for: "Emeka", title: "Dot grid notebooks, pack of 3", price: 18, image: img("notebook"), link: shop("present-correct.com", "notebooks") }),
    item({ for: "Emeka", title: "White leather trainers", price: 135, image: img("sneakers"), link: shop("office.co.uk", "trainers"), addedBy: "Dube", status: "bought", claimedBy: "Dube", paidBy: "Dube", occasion: "christmas", stage: "wrapped" }),
    /* Last year */
    item({ for: "Mum", year: Y - 1, title: "Olive tree in a terracotta pot", price: 62, image: img("olive"), status: "bought", paidBy: "Chioma", claimedBy: "Chioma", occasion: "christmas", given: true, rating: { stars: 5, tags: ["Loved it", "Use it a lot"], comment: "It's on the patio", by: "Chioma" } }),
    item({ for: "Dad", year: Y - 1, title: "Wooden chess set", price: 74, image: img("chess"), status: "bought", paidBy: "Emeka", claimedBy: "Emeka", occasion: "christmas", given: true, rating: { stars: 4, tags: ["Good quality"], comment: "", by: "Emeka" } }),
    item({ for: "Chioma", year: Y - 1, title: "Wireless headphones", price: 119, image: img("headphones"), status: "bought", paidBy: "Dube", claimedBy: "Dube", occasion: "christmas", given: true, rating: { stars: 5, tags: ["Loved it", "Use it a lot"], comment: "Wear them every day", by: "Chioma" }, thanks: { text: "Best present I've had in years. Thank you both!", by: "Chioma", at: at(330) } }),
    item({ for: "Dube", year: Y - 1, title: "Cast iron skillet", price: 45, status: "bought", paidBy: "Emeka", claimedBy: "Emeka", occasion: "christmas", given: true, rating: { stars: 2, tags: ["Already had one"], comment: "", by: "Dube" } }),
    item({ for: "Emeka", year: Y - 1, title: "Merino wool jumper", price: 85, image: img("jumper"), status: "bought", paidBy: "Chioma", claimedBy: "Chioma", addedBy: "Chioma", occasion: "christmas", given: true }),
    item({ for: "Dad", year: Y - 1, title: "Jazz vinyl box set", price: 58, image: img("turntable"), link: shop("roughtrade.com", "jazz-box-set"), addedBy: "Chioma" })
  ].map(({ id, ...data }) => ({ id, data })),
  payments: [{ id: "pay1", data: { year: Y, from: "Chioma", to: "Emeka", amount: 10, date: at(6).slice(0, 10), note: "Bank transfer", createdAt: at(6) } }],
  prefs: [
    { id: "Emeka", data: { birthday: "09-14", profileDone: true, sizes: { tops: "M", shoes: "9" }, favs: { colours: "Navy, olive", brands: "Uniqlo, Muji", hobbies: "Cycling, film photography" }, dislikes: "Novelty socks", text: "" } },
    { id: "Dube", data: { birthday: "04-03", profileDone: true, sizes: { tops: "L", shoes: "10" }, favs: { colours: "Black, forest green", brands: "Patagonia", hobbies: "Running, coffee, vinyl" }, dislikes: "Aftershave", text: "" } },
    { id: "Chioma", data: { birthday: "12-12", profileDone: true, sizes: { tops: "S / UK 10", shoes: "6" }, favs: { colours: "Cream, terracotta", brands: "Arket, Aesop", hobbies: "Pottery, yoga, travel", scents: "Rose, amber" }, dislikes: "Anything orange", text: "Just moved flat, so homeware is welcome." } },
    { id: "Mum", data: { birthday: "06-26", profileDone: true, sizes: { tops: "UK 14", shoes: "5" }, favs: { colours: "Plum, teal", hobbies: "Gardening, baking" }, dislikes: "", text: "" } },
    { id: "Dad", data: { birthday: "03-02", profileDone: true, sizes: { tops: "L", shoes: "10" }, favs: { hobbies: "Chess, jazz, whisky" }, dislikes: "", text: "" } }
  ],
  profiles: ["Emeka", "Dube", "Chioma"].map(id => ({ id, data: { tutorialDone: !q.has("tour") } })),
  proposals: q.has("proposal") ? [{ id: "prop1", data: { status: "open", by: "Dube", createdAt: at(1), fromYear: Y + 1, note: "Prices have gone up", approvals: { Dube: true }, carry: true,
    budgets: { Emeka: 350, Dube: 350, Chioma: 350, Mum: 175, Dad: 175 },
    splits: { Emeka: { Dube: 70, Chioma: 30 }, Dube: { Emeka: 70, Chioma: 30 }, Chioma: { Emeka: 50, Dube: 50 }, Mum: { Emeka: 35, Dube: 35, Chioma: 30 }, Dad: { Emeka: 40, Dube: 40, Chioma: 20 }, Parents: { Emeka: 37.5, Dube: 37.5, Chioma: 25 } } } }] : [],
  picks: [{ id: Y + "_Dad_Dube", data: { year: Y, for: "Dad", voter: "Dube", ids: ["d7", "d9"], at: at(3) } }],
  comments: [
    { id: "c1", data: { itemId: "d7", for: "Dad", by: "Dube", text: "These are £20 cheaper at Richer Sounds this week.", at: at(4) } },
    { id: "c2", data: { itemId: "d7", for: "Dad", by: "Chioma", text: "Nice. Shall we split them three ways?", at: at(3) } }
  ],
  feedback: [{ id: "f1", data: { kind: "idea", text: "It would help to see a photo of each idea in the list.", by: "Chioma", at: at(9), status: "planned", votes: { Dube: true } } }],
  meta: [{ id: "import", data: { by: "Dube", at: at(200) } }],
  /* Chioma has a record player in mind for Dube (d13), so she asked how people listen to music rather than whether he owns one. */
  questions: [{ id: "ask1", data: MUSIC }],
  answers: [
    ans("unwrap-or-do", "Chioma", QT.unwrap, "Something to do", 1, "lot", 12), ans("surprise-or-list", "Chioma", QT.surprise, "Surprise me", 0, "", 12), ans("clothes", "Chioma", QT.clothes, "Only ones I've picked", 1, "lot", 11),
    ans("home-space", "Chioma", "Is there room at home for more things?", "Plenty", 0, "", 11), ans("scented", "Chioma", "Scented things: candles, perfume, bath stuff?", "Only scents I already know", 1, "", 9),
    ans("gift-cards", "Chioma", "Are gift cards a good present?", "I'd rather not", 2, "little", 9), ans("plants", "Chioma", "Can you keep a plant alive?", "Yes, more please", 0, "", 8),
    ans("class", "Chioma", "Would you take a class to learn something new?", "Sign me up", 0, "lot", 8), ans("ask1", "Chioma", MUSIC.text, "Records or CDs", 2, "", 3),
    ans("unwrap-or-do", "Dube", QT.unwrap, "Something to unwrap", 0, "", 10), ans("big-or-small", "Dube", QT.big, "One big one", 0, "lot", 10), ans("clothes", "Dube", QT.clothes, "Please don't", 2, "lot", 10),
    ans("tech", "Dube", "Tech and gadgets?", "Love a gadget", 0, "", 7), ans("tea-coffee", "Dube", "Tea or coffee?", "Coffee", 1, "lot", 7), ans("ask1", "Dube", MUSIC.text, "Phone or a speaker", 0, "", 2),
    ans("unwrap-or-do", "Emeka", QT.unwrap, "Either", 2, "", 6), ans("surprise-or-list", "Emeka", QT.surprise, "A bit of both", 2, "", 6), ans("big-or-small", "Emeka", QT.big, "A few small ones", 1, "little", 5), ans("clothes", "Emeka", QT.clothes, "Yes, I trust you", 0, "", 5)
  ],
  accessTokens: []
};

/* ---- a tiny in-memory document store with live listeners ---- */
const cols = {};
for (const [c, docs] of Object.entries(SEED)) cols[c] = new Map(docs.map(d => [d.id, structuredClone(d.data)]));
const col = c => cols[c] || (cols[c] = new Map());
const listeners = new Set();
const emit = () => queueMicrotask(() => listeners.forEach(fn => fn()));
const snapDoc = (c, id) => { const d = col(c).get(id); return { id, exists: d !== undefined, data: () => structuredClone(d || {}), metadata: {} }; };
const OPS = { "==": (a, b) => a === b, "!=": (a, b) => a !== b, ">": (a, b) => a > b, ">=": (a, b) => a >= b, "<": (a, b) => a < b, "<=": (a, b) => a <= b, "in": (a, b) => b.includes(a) };
const snapQuery = (c, filters) => { const docs = [...col(c).keys()].map(id => snapDoc(c, id)).filter(d => filters.every(([f, op, v]) => OPS[op](d.data()[f], v))); return { docs, size: docs.length, empty: !docs.length, metadata: {} }; };
const live = (make, cb) => { let last = ""; const fn = () => { const s = make(); const key = JSON.stringify(s.docs ? s.docs.map(d => [d.id, d.data()]) : [s.exists, s.data()]); if (key !== last) { last = key; cb(s); } }; listeners.add(fn); queueMicrotask(fn); return () => listeners.delete(fn); };
const isPlain = v => v && typeof v === "object" && !Array.isArray(v);
function merge(into, from) { for (const [k, v] of Object.entries(from)) { if (v === undefined) continue; if (isPlain(v) && Object.keys(v).length && isPlain(into[k])) merge(into[k], v); else into[k] = structuredClone(v); } return into; }
function D(c, id) {
  return {
    id,
    get: async () => snapDoc(c, id),
    set: async (d, o) => { col(c).set(id, o && o.merge ? merge(col(c).get(id) || {}, d) : structuredClone(d)); emit(); },
    update: async d => { col(c).set(id, merge(col(c).get(id) || {}, d)); emit(); },
    delete: async () => { col(c).delete(id); emit(); },
    onSnapshot: cb => live(() => snapDoc(c, id), cb)
  };
}
function Q(c, filters) {
  return {
    where: (f, op, v) => Q(c, filters.concat([[f, op, v]])), orderBy: () => Q(c, filters), limit: () => Q(c, filters),
    get: async () => snapQuery(c, filters),
    onSnapshot: cb => live(() => snapQuery(c, filters), cb)
  };
}
const newId = () => "n" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const db = {
  doc: p => { const [c, id] = p.split("/"); return D(c, id); },
  collection: c => Object.assign(Q(c, []), { doc: id => D(c, id || newId()), add: async d => { const id = newId(); col(c).set(id, structuredClone(d)); emit(); return D(c, id); } })
};

/* ---- the rest of the RB surface ---- */
const wait = ms => new Promise(r => setTimeout(r, ms));
const IDEAS = {
  Chioma: [["Stoneware planter set", "She's just moved flat and loves cream and terracotta.", 34, "Arket"], ["Hot yoga class pass, 10 sessions", "Yoga is on her list of hobbies, and experiences rated well last year.", 85, "experience"], ["Rose hand balm duo", "Matches the rose and amber scents she likes.", 31, "Aesop"], ["Linen throw, oatmeal", "Homeware for the new flat, in her colours.", 59, "Piglet in Bed"], ["Film developing bundle", "Goes with the 35mm camera at the top of her wish list.", 28, "Analogue Wonderland"], ["Travel journal, leather", "She likes travel, and it's small enough to add to a bigger present.", 24, "Papier"]],
  default: [["Personalised photo book", "A year of family photos always lands well.", 35, "Papier"], ["Wireless charging stand", "Useful every day and easy to post.", 29, "Anker"], ["Cheese and chutney hamper", "Something to share over Christmas.", 45, "Paxton & Whitfield"], ["Wool blanket, herringbone", "Good quality scored well with past gifts.", 68, "The Tartan Blanket Co."], ["Theatre tokens", "An experience they can use whenever suits.", 50, "experience"], ["Enamel bird feeder", "For the garden, and under £25.", 22, "RSPB Shop"]]
};
const ideasFor = prompt => { const m = String(prompt).match(/gift ideas for (\w+)/); const set = IDEAS[m && m[1]] || IDEAS.default; return set.map(([title, why, price_gbp, where]) => ({ title, why, price_gbp, where })); };
const sample = Object.assign(async prompt => { await wait(900); return { text: JSON.stringify(ideasFor(prompt)) }; }, { json: async prompt => { await wait(900); return ideasFor(prompt); } });
let authCb = null, signedIn = !q.has("signedout");
const user = () => signedIn ? { uid: "demo-" + ME, email: ME.toLowerCase() + "@example.com" } : null;

window.RB = {
  demo: true, db, sample, pushSupported: false, endpoints: { mcp: "https://europe-west2-ribbon-demo.cloudfunctions.net/mcp", api: "https://europe-west2-ribbon-demo.cloudfunctions.net/api" },
  assets: { upload: async blob => ({ id: "demo-upload", url: URL.createObjectURL(blob) }) },
  downloads: { save: async ({ filename, data }) => { const a = document.createElement("a"); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])); a.download = filename; a.click(); } },
  onAuth: cb => { authCb = cb; setTimeout(() => cb(user()), 50); },
  signIn: async () => { signedIn = true; authCb && authCb(user()); },
  signUp: async () => { signedIn = true; authCb && authCb(user()); },
  resetPassword: async () => {},
  signOut: async () => { signedIn = false; authCb && authCb(null); },
  changePassword: async () => {},
  memberName: async () => ME,
  enablePush: async () => ({ ok: false }), disablePush: async () => {}, refreshPush: async () => {},
  importAll: async () => 0,
  linkPreview: async url => { await wait(700); const h = new URL(url).hostname.replace(/^www\./, ""); return { title: "Linen apron, natural", price: 32, image: img("mugs"), host: h }; },
  createToken: async label => { await wait(400); const id = newId(); col("accessTokens").set(id, { uid: "demo-" + ME, name: ME, label, createdAt: new Date().toISOString(), lastUsedAt: "" }); emit(); return { id, token: "rbn_demo_" + id + "_notarealkey" }; },
  revokeToken: async id => { col("accessTokens").delete(id); emit(); }
};
window.dispatchEvent(new Event("rb-ready"));
