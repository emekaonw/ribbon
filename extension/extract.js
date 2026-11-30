/* Reads the product on the current page: name, price, photos and a tidy link.
   It runs inside the page (via chrome.scripting.executeScript), so it must not use anything defined outside itself.
   It looks, in order, at the page's structured data (schema.org Product), its sharing tags (Open Graph), then the page itself. */
export function extractProduct() {
  const text = s => String(s == null ? "" : s).replace(/\s+/g, " ").trim();
  const abs = u => { if (!u) return ""; try { const x = new URL(u, location.href); return /^https?:$/.test(x.protocol) ? x.href : ""; } catch (e) { return ""; } };
  const num = v => { if (v == null || v === "") return null; const n = parseFloat(String(v).replace(/,(?=\d{3}\b)/g, "").replace(/[^0-9.]/g, "")); return isFinite(n) && n > 0 && n < 100000 ? Math.round(n * 100) / 100 : null; };
  const meta = (...names) => { for (const n of names) { const el = document.querySelector(`meta[property="${n}"],meta[name="${n}"],meta[itemprop="${n}"]`); if (el && el.content) return el.content; } return ""; };
  const pick = sel => { const el = document.querySelector(sel); return el ? text(el.getAttribute("content") || el.textContent) : ""; };
  const symbol = raw => /£/.test(raw) ? "GBP" : /\$/.test(raw) ? "USD" : /€/.test(raw) ? "EUR" : "";
  let title = "", price = null, currency = "", images = [];

  /* 1. Structured data */
  const find = (node, out) => {
    if (!node || typeof node !== "object" || out.p) return;
    if (Array.isArray(node)) { node.forEach(n => find(n, out)); return; }
    if ([].concat(node["@type"] || []).some(t => /product/i.test(String(t)))) { out.p = node; return; }
    find(node["@graph"], out); find(node.mainEntity, out);
  };
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const out = {}; find(JSON.parse(s.textContent), out); const p = out.p; if (!p) continue;
      title = title || text(p.name);
      for (const im of [].concat(p.image || [])) { const u = abs(typeof im === "string" ? im : im && (im.url || im.contentUrl)); if (u) images.push(u); }
      let o = [].concat(p.offers || [])[0] || {}; if (o.offers) o = Object.assign({}, [].concat(o.offers)[0], { lowPrice: o.lowPrice, priceCurrency: o.priceCurrency });
      if (price === null) {
        const spec = [].concat(o.priceSpecification || [])[0] || {};
        price = num(o.price !== undefined ? o.price : o.lowPrice !== undefined ? o.lowPrice : spec.price);
        currency = currency || text(o.priceCurrency || spec.priceCurrency).toUpperCase();
      }
    } catch (e) { /* not valid JSON: skip it */ }
  }
  /* 2. Sharing tags */
  title = title || text(meta("og:title", "twitter:title"));
  const og = abs(meta("og:image:secure_url", "og:image", "twitter:image", "twitter:image:src")); if (og) images.push(og);
  if (price === null) { price = num(meta("product:price:amount", "og:price:amount", "price")); currency = currency || meta("product:price:currency", "og:price:currency", "priceCurrency").toUpperCase(); }
  /* 3. The page itself */
  title = title || pick("#productTitle") || pick('[itemprop="name"]') || pick("h1");
  if (price === null) {
    const raw = pick('[itemprop="price"]') || pick(".a-price .a-offscreen") || pick('[data-testid*="price" i]') || pick('[class*="price" i]');
    if (raw) { price = num(raw); currency = currency || symbol(raw); }
  }
  const hero = document.querySelector("#landingImage"); if (hero) { const u = abs(hero.getAttribute("data-old-hires") || hero.src); if (u) images.unshift(u); }
  const big = [...document.images].filter(im => im.naturalWidth >= 300 && im.naturalHeight >= 300 && im.width >= 150)
    .sort((a, b) => b.width * b.height - a.width * a.height).slice(0, 4).map(im => abs(im.currentSrc || im.src)).filter(Boolean);
  images = [...new Set(images.concat(big))].slice(0, 6);
  title = (title || text(document.title)).replace(/\s*[:|–-]\s*Amazon\.co\.uk.*$/i, "").replace(/^Amazon\.co\.uk\s*:\s*/i, "").slice(0, 200);

  /* A link worth keeping: the page's own canonical address, without tracking tags. */
  let url = location.href;
  const canon = document.querySelector('link[rel="canonical"]');
  if (canon) { try { const c = new URL(canon.href, location.href); if (/^https?:$/.test(c.protocol) && c.hostname === location.hostname) url = c.href; } catch (e) { /* keep the address bar's */ } }
  try { const u = new URL(url); [...u.searchParams.keys()].forEach(k => { if (/^(utm_|fbclid$|gclid$|mc_|ref_?$|tag$)/i.test(k)) u.searchParams.delete(k); }); u.hash = ""; url = u.href; } catch (e) { /* keep it as it is */ }

  const foreign = currency && currency !== "GBP" ? currency : "";
  return { title, price: foreign ? null : price, foreign, image: images[0] || "", images, url, site: location.hostname.replace(/^www\./, "") };
}
