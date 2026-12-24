// Listings on Aqar, Bayut, Wasalt, Haraj and others, found by Google's own search element and drawn as Dira rows.
// It lives in its own frame so Google's code never touches the main page. Dira itself stores and copies nothing here.
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || "", textContent: text || "" });
const NAMES = window.parent.diraSites || {};
let box, asked = "";
const siteOf = (url) => { const h = new URL(url).hostname.replace(/^www\./, ""); return Object.entries(NAMES).find(([d]) => h === d || h.endsWith(`.${d}`) || d.endsWith(`.${h}`))?.[1] || h; };
const fit = () => window.parent.diraPortals?.({ height: document.documentElement.offsetHeight, rows: document.querySelectorAll(".row").length, fourth: document.querySelectorAll(".row")[3]?.getBoundingClientRect().bottom || 0 });

function ready(name, query, promos, results, div) {
  for (const r of results || []) {
    const url = r.unescapedUrl || r.url;
    if (!/^https?:\/\//i.test(url)) continue;
    const row = el("a", "row"), pic = el("div", "pic"), body = el("div"), src = r.thumbnailImage?.url || r.richSnippet?.cseImage?.src || r.richSnippet?.cseThumbnail?.src;
    Object.assign(row, { href: url, target: "_blank", rel: "noopener" });
    if (/^https:/.test(src || "")) pic.append(Object.assign(new Image(), { src, alt: "", loading: "lazy", referrerPolicy: "no-referrer", onerror() { this.remove(); } }));
    const title = el("div", "what", r.titleNoFormatting), text = el("div", "where", r.contentNoFormatting), from = el("div", "from", siteOf(url));
    title.dir = text.dir = "auto";
    body.append(title, text, from); row.append(pic, body); div.append(row);
  }
  setTimeout(fit, 0);
  return true;               // drawn; Google adds its own page numbers and credit
}
window.__gcse = {
  parsetags: "explicit",
  searchCallbacks: { web: { ready, rendered: fit } },
  initializationCallback() {
    google.search.cse.element.render({ div: "r", tag: "searchresults-only", gname: "dira", attributes: { linkTarget: "_blank", enableHistory: false, noResultsString: " ", enableOrderBy: false } });
    box = google.search.cse.element.getElement("dira");
    if (asked) box.execute(asked);
  },
};
window.search = (query, lang) => {
  document.documentElement.lang = lang; document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  if (query === asked) return;
  asked = query;
  box?.execute(query);
};
new ResizeObserver(fit).observe(document.documentElement);
const id = new URLSearchParams(location.search).get("id");
if (/^[\w:-]{8,60}$/.test(id || "")) document.head.append(Object.assign(document.createElement("script"), { src: `https://cse.google.com/cse.js?cx=${encodeURIComponent(id)}`, async: true, onerror: () => window.parent.diraPortals?.({ failed: true }) }));
window.parent.diraPortalsReady?.();
