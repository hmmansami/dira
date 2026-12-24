// Homes on Aqar, Bayut, Wasalt, Haraj and others, found by Google's own search element and drawn as Dira rows.
// It lives in its own frame so Google's code never touches the main page. Dira itself stores and copies nothing here.
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || "", textContent: text || "" });
const up = window.parent === window ? {} : window.parent;
let box, ask = {};
const number = (s) => (s ? Number(s.replace(/[,٬]/g, "")) : null);
// The page a result leads to. Google wraps it in its own counting link, which stays on the row.
const target = (r) => { try { const u = new URL(r.url); return new URL(u.hostname === "www.google.com" && u.searchParams.get("q") || r.url); } catch { return null; } };
const siteOf = (u) => { const h = u.hostname.replace(/^www\./, ""); return Object.entries(up.diraSites || {}).find(([d]) => h === d || h.endsWith(`.${d}`))?.[1] || h; };
// One home has its own numbered page; everything else is a list, a guide or a front page.
const isHome = (u) => /\/property\/.*\d{5,}|-\d{6,}\/?$|^\/\d{9,}\/|\/(?:market-units|offplan-projects|plp)\/.*\d/.test(decodeURIComponent(u.pathname));

// Only facts the site states in a fixed form are used. Anything else stays as text.
function facts(r) {
  const m = r.richSnippet?.metatags || {}, d = m.ogDescription || m.twitterDescription || "", title = m.ogTitle || r.titleNoFormatting || "", f = {};
  const en = d.match(/for (rent|sale) in (.{3,70}?) for ([\d,]+) SAR(?: (yearly|monthly|weekly|daily))?/i), ar = d.split("رقم")[0].match(/^[^،]{2,30}ل?ل(إيجار|بيع)،.*?([\d,]+) ريال(?: (سنوي|شهري|يومي))?/), at = title.match(/^[A-Za-z ]+ in (.{3,60}?) at ([\d,]{4,})/);
  if (en) Object.assign(f, { purpose: en[1].toLowerCase(), place: en[2], price: number(en[3]), per: { yearly: "year", monthly: "month", daily: "day" }[en[4]?.toLowerCase()] });
  else if (ar) Object.assign(f, { purpose: ar[1] === "بيع" ? "sale" : "rent", price: number(ar[2]), per: { سنوي: "year", شهري: "month", يومي: "day" }[ar[3]] });
  else if (at) Object.assign(f, { place: at[1], price: number(at[2]) });
  f.place ||= title.match(/^(?:للإيجار|للبيع) في (.{2,30}?):/)?.[1] || d.match(/ in ([^,.]{2,30}, [^,.]{2,20})\. Wasalt/)?.[1] || r.titleNoFormatting.match(/, (حي [^,،]{2,30})[,،]/)?.[1];
  const said = `${d.split("رقم")[0].slice(0, 120)} ${title}`;
  if (f.purpose === "rent" && f.per === "year" && f.price < 8000) f.per = undefined;      // sites often file monthly rents as yearly: show the price, not the claim
  f.beds = number(said.match(/(\d{1,2})[ -](?:bed|غرف)/i)?.[1]);
  f.area = number(said.match(/([\d,.]+) ?(?:sqm|م²|متر مربع)/i)?.[1]);
  f.purpose ||= /for rent|للإيجار|للايجار/i.test(title) ? "rent" : /for sale|للبيع/i.test(title) ? "sale" : "";
  return f;
}
const fits = (f) => !(ask.purpose && f.purpose && f.purpose !== ask.purpose) && !(ask.max && f.price > ask.max) && !(ask.beds && f.beds && f.beds < ask.beds);

function ready(name, query, promos, results, div) {
  const seen = new Set(), all = (results || []).map((r) => ({ r, u: target(r) })).filter(({ r, u }) => u && /^https?:$/.test(u.protocol) && !/محذوف|has been deleted/.test(r.contentNoFormatting));
  const homes = all.filter(({ u }) => isHome(u)).map((x) => ({ ...x, f: facts(x.r) })).filter(({ u, f }) => { const id = u.hostname + u.pathname.match(/\d{5,}/g)?.pop(); return fits(f) && !seen.has(id) && seen.add(id); }).sort((a, b) => !!b.f.price - !!a.f.price);
  const lists = homes.length ? [] : all.filter(({ u }) => !isHome(u)).slice(0, 4).map((x) => ({ ...x, f: null }));
  for (const { r, u, f: known } of [...homes, ...lists]) {
    const f = known || {};
    const row = el("a", "row"), pic = el("div", "pic"), body = el("div"), src = r.thumbnailImage?.url, w = ask.words;
    Object.assign(row, { href: r.url, target: "_blank", rel: "noopener", dir: ask.lang === "ar" ? "rtl" : "ltr" });
    if (/^https:/.test(src || "")) pic.append(Object.assign(new Image(), { src, alt: "", loading: "lazy", referrerPolicy: "no-referrer", onerror() { this.remove(); } }));
    if (f.price) { const p = el("div", "price", w.price.replace("{n}", f.price.toLocaleString("en"))); if (f.per) p.append(" ", el("span", "", w[f.per])); body.append(p); }
    else if (known) body.append(el("div", "price unsaid", w.ask));
    const size = [f.beds && w.beds.replace("{n}", f.beds), f.area && `${f.area.toLocaleString("en")} ${w.m2}`].filter(Boolean).join(ask.lang === "ar" ? "، " : ", ");
    const title = el("div", known ? "what" : "what lead", r.titleNoFormatting.replace(/ at [\d,]+ - .*$| - Bayut KSA$| - تطبيق عقار$| [|-] (?:بروبرت|موقع حراج).*$/, "").replace(/ - (?:\d+ غرف|رقم \d).*$/, "")), text = el("div", "where", f.place || (known ? "" : r.contentNoFormatting));
    title.dir = text.dir = "auto"; title.style.textAlign = text.style.textAlign = ask.lang === "ar" ? "right" : "left";
    body.append(title, ...(size ? [el("div", "where", size)] : []), ...(text.textContent ? [text] : []), el("div", "from", `${w.on} ${siteOf(u)}`));
    row.append(pic, body); div.append(row);
  }
  setTimeout(fit, 0);
  return true;               // drawn; Google adds its own page numbers and credit
}
function fit() {
  const rows = document.querySelectorAll(".row"), check = !rows.length && !!document.querySelector('#r iframe[src*="recaptcha"]');      // Google asking "are you a robot?"
  const puzzle = [...document.querySelectorAll('iframe[src*="bframe"]')].some((x) => x.offsetHeight > 350 && getComputedStyle(x.parentElement).visibility !== "hidden");
  up.diraPortals?.({ height: check ? (puzzle ? 640 : 300) : document.documentElement.offsetHeight, rows: rows.length, check, fourth: rows[3]?.getBoundingClientRect().bottom || 0, asked: ask.query });
}
window.__gcse = {
  parsetags: "explicit",
  searchCallbacks: { web: { ready, rendered: fit } },
  initializationCallback() {
    google.search.cse.element.render({ div: "r", tag: "searchresults-only", gname: "dira", attributes: { linkTarget: "_blank", enableHistory: false, noResultsString: " ", enableOrderBy: false, overlayResults: false, resultSetSize: "filtered_cse" } });
    box = google.search.cse.element.getElement("dira");
    if (ask.query) box.execute(ask.query);
  },
};
window.search = (next) => {
  const same = JSON.stringify(next) === JSON.stringify(ask);
  ask = next;
  document.documentElement.lang = next.lang; document.documentElement.dir = next.lang === "ar" ? "rtl" : "ltr";
  if (!same) box?.execute(next.query);
};
new ResizeObserver(fit).observe(document.documentElement);
new MutationObserver(fit).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
const given = new URLSearchParams(location.search), id = given.get("id");
if (/^[\w:-]{8,60}$/.test(id || "")) document.head.append(Object.assign(document.createElement("script"), { src: `https://cse.google.com/cse.js?cx=${encodeURIComponent(id)}&hl=${given.get("hl") === "ar" ? "ar" : "en"}`, async: true }));
up.diraPortalsReady?.();
