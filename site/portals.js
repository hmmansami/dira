// The big sites' homes, found by Google's own search element and drawn as cards.
// Google's terms: every result it returns is shown, whole and in its order, with its ads and page numbers,
// apart from Dira's own homes. Nothing here is stored. Which pages count as a home is set in the search engine itself.
(() => {
  const ID = "b5cae85ef4bbe4b36";      // not a secret: it only names the search engine
  const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || "", textContent: text || "" });
  const number = (s) => (s ? Number(s.replace(/[,٬]/g, "")) : null), LOGO = /logo|placeholder|default|favicon|og-image|linkPreview/i;
  let box, ask = null;
  const target = (r) => { try { const u = new URL(r.url); return new URL((u.hostname === "www.google.com" && u.searchParams.get("q")) || r.url); } catch { return null; } };
  const plain = (s) => String(s || "").replace(/\s+/g, " ").trim();

  // In running text a sum can be an income, an instalment or a rent. Only one marked as the price counts: a label, or the riyal sign.
  function marked(text) {
    const m = text.match(/(?:^|[\s.·|])(?:السعر|سعر البيع|سعر الإيجار|Price)\s*:?\s*(?:SAR|ر\.س)?\s*([\d,]{5,})(?![\d,]|(?:\.\d+)?\s*(?:ريال|SAR|ر\.س)?\s*(?:للمتر|\/ ?م))/i) || text.match(/([\d,]{5,}) ?[§⃁](?!\s*[\d,]{5,} ?[§⃁])/);
    return m && [m[0], m[1]];
  }
  // Price, rooms and size, only when the result itself states them in a fixed form.
  function facts(r) {
    const m = r.richSnippet?.metatags || {}, d = plain(m.ogDescription || m.twitterDescription), title = plain(m.ogTitle || r.titleNoFormatting), head = d.split("رقم")[0], f = {};
    const en = d.match(/for (?:rent|sale) in .{3,70}? for ([\d,]+) SAR(?: (yearly|monthly|daily))?/i), ar = head.match(/ل?ل(?:إيجار|بيع)،.*?([\d,]+) ريال(?: (سنوي|شهري|يومي))?/), at = title.match(/ at ([\d,]{4,})/), said = title.match(/([\d,]{5,}) ?(?:ر\.س|ريال|SAR)|(?:SAR|ر\.س) ?([\d,]{5,})/) || marked(plain(r.contentNoFormatting));
    if (en) Object.assign(f, { price: number(en[1]), per: { yearly: "year", monthly: "month", daily: "day" }[en[2]?.toLowerCase()] });
    else if (ar) Object.assign(f, { price: number(ar[1]), per: { سنوي: "year", شهري: "month", يومي: "day" }[ar[2]] });
    else if (at || said) f.price = number(at ? at[1] : said[1] || said[2]);
    if (f.per === "year" && f.price < 8000) f.per = undefined;       // monthly rents are often filed as yearly: show the price without the claim
    const text = `${title} ${head.slice(0, 140)}`;
    f.beds = number(text.match(/(\d{1,2})[ -]?(?:bed|غرف)/i)?.[1]) || (/غرفتين/.test(text) ? 2 : /غرفة واحدة/.test(text) ? 1 : null);
    f.area = number(text.match(/([\d,.]+) ?(?:sqm|sq\.? ?m|م²|متر مربع)/i)?.[1]);
    return f;
  }
  const pictures = (r) => [r.richSnippet?.metatags?.ogImage, r.richSnippet?.cseImage?.src, r.thumbnailImage?.url].filter((u, i, a) => /^https:/.test(u || "") && !LOGO.test(u) && a.indexOf(u) === i);

  function ready(name, query, promos, results, div) {
    const grid = el("div", "grid wide"), w = ask.words;
    for (const r of results || []) {
      const u = target(r);
      if (!u || !/^https?:$/.test(u.protocol)) continue;
      const f = facts(r), card = el("a", "card"), pics = el("div", "pics"), list = pictures(r), body = el("div", "text2");
      Object.assign(card, { href: r.url, target: "_blank", rel: "noopener" });
      const none = () => { pics.innerHTML = window.diraNoPhoto(); };
      if (list.length) {
        const im = Object.assign(new Image(), { alt: "", decoding: "async", referrerPolicy: "no-referrer", src: list.shift() });
        im.onerror = () => { if (list.length) im.src = list.shift(); else none(); };
        pics.append(im);
      } else none();
      if (f.price) { const p = el("div", "cost", w.price.replace("{n}", f.price.toLocaleString("en"))); if (f.per) p.append(" ", el("small", "", w[f.per])); body.append(p); } else body.append(el("div", "cost none", w.ask));
      const s = el("div", "specs"); if (f.beds) s.append(el("span", "", w.beds(f.beds))); if (f.area) s.append(el("span", "", `${f.area.toLocaleString("en")} ${w.m2}`)); if (s.children.length) body.append(s);
      const t = el("div", "whole", r.titleNoFormatting), c = el("div", "said", r.contentNoFormatting), from = el("div", "via", window.diraSite(u.hostname));
      t.dir = c.dir = "auto";
      body.append(t, c, from); card.append(pics, body); grid.append(card);
    }
    div.append(grid);
    return true;                       // drawn; Google adds its own page numbers and credit
  }
  window.__gcse = {
    parsetags: "explicit", searchCallbacks: { web: { ready, rendered: () => document.body.classList.remove("asking") } },
    initializationCallback() {
      google.search.cse.element.render({ div: "google", tag: "searchresults-only", gname: "dira", attributes: { linkTarget: "_blank", enableHistory: false, overlayResults: false, enableOrderBy: false, resultSetSize: "filtered_cse", noResultsString: ask?.words.nothing || " " } });
      box = google.search.cse.element.getElement("dira");
      if (ask) box.execute(ask.query);
    },
  };
  let loaded = "";
  window.askGoogle = (next) => {
    const same = ask && ask.query === next.query && ask.lang === next.lang;
    ask = next;
    if (loaded && loaded !== next.lang) return location.reload();        // Google's own words load in one language
    if (!loaded) {
      loaded = next.lang; document.body.classList.add("asking");
      document.head.append(Object.assign(document.createElement("script"), { src: `https://cse.google.com/cse.js?cx=${ID}&hl=${next.lang}`, async: true, onerror: () => { document.body.classList.remove("asking"); document.getElementById("google").textContent = next.words.down; } }));
    } else if (!same) { document.body.classList.add("asking"); box?.execute(next.query); }
  };
})();
