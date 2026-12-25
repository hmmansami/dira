// Dira: everything runs in the browser. No server and no tracking. Only portals.html talks to Google.
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const safeUrl = (u) => (/^https?:\/\//i.test(u || "") ? u : "#");
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};
// The typeface loads beside the page, never in front of it.
document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Readex+Pro:wght@300..700&display=swap" }));

/* ---------- words ---------- */
let lang = store.get("lang", (navigator.language || "").startsWith("ar") ? "ar" : "en");
const L = (en, ar) => (lang === "ar" ? ar : en);
const PORTALS = document.body.dataset.view === "portals";      // the page that shows the big sites through Google
const small = () => matchMedia("(max-width: 900px)").matches;
const TYPE = {      // singular, plural, Arabic singular, Arabic plural
  apartment: ["apartment", "Apartments", "شقة", "شقق"], villa: ["villa", "Villas", "فيلا", "فلل"], floor: ["floor", "Floors", "دور", "أدوار"], land: ["land", "Land", "أرض", "أراضي"],
  townhouse: ["townhouse", "Townhouses", "تاون هاوس", "تاون هاوس"], duplex: ["duplex", "Duplexes", "دوبلكس", "دوبلكس"], studio: ["studio", "Studios", "استوديو", "استوديوهات"], penthouse: ["penthouse", "Penthouses", "بنتهاوس", "بنتهاوس"],
  building: ["building", "Buildings", "عمارة", "عمائر"], chalet: ["chalet", "Chalets", "استراحة", "استراحات"], farm: ["farm", "Farms", "مزرعة", "مزارع"], office: ["office", "Offices", "مكتب", "مكاتب"], shop: ["shop", "Shops", "محل", "محلات"],
  warehouse: ["warehouse", "Warehouses", "مستودع", "مستودعات"], hotel: ["hotel", "Hotels", "فندق", "فنادق"], room: ["room", "Rooms", "غرفة", "غرف"],
};
const HAS = {
  lift: ["Lift", "مصعد"], parking: ["Parking", "موقف سيارة"], kitchen: ["Fitted kitchen", "مطبخ راكب"], ac: ["Air conditioning", "تكييف"], furnished: ["Furnished", "مفروش"], pool: ["Pool", "مسبح"], gym: ["Gym", "نادي رياضي"], garden: ["Garden", "حديقة"],
  balcony: ["Balcony", "بلكونة"], roof: ["Private roof", "سطح خاص"], entrance: ["Private entrance", "مدخل خاص"], maid: ["Maid's room", "غرفة خادمة"], driver: ["Driver's room", "غرفة سائق"], security: ["Security", "حراسة"], smart: ["Smart home", "منزل ذكي"],
};
const PATHS = {
  all: "M3 11l9-7 9 7M5.5 9.5V20h13V9.5M10 20v-6h4v6", apartment: "M5 21V4h14v17M3 21h18M9 8h2M13 8h2M9 12h2M13 12h2M10 21v-4h4v4", villa: "M2 11l6-5 6 5M4 10v10h16v-7l-4-3M8 20v-5h3v5M15 14h2", floor: "M4 20h16M4 15h16M4 10h16M6 10V5h12v5M8 15v-5M16 20v-5",
  townhouse: "M2 21V10l5-4 5 4 5-4 5 4v11M2 21h20M12 10v11M6 21v-5h2v5M16 21v-5h2v5", duplex: "M4 21V5h16v16M4 13h16M2 21h20M8 9h2M14 9h2M8 21v-4h3v4M15 17h2", studio: "M3 18v-6h18v6M5 12V8a2 2 0 012-2h10a2 2 0 012 2v4M3 21v-3h18v3", penthouse: "M6 21V9h12v12M3 21h18M8 9l4-5 4 5M10 13h4M10 17h4",
  project: "M4 21V9l6-3v15M10 21V3l10 4v14M2 21h20M14 10h2M14 14h2M6 12h1M6 16h1", land: "M3 17l5-3 5 3 8-4M3 17v3h18v-7M12 13V4l6 2.5L12 9", building: "M7 21V3h10v18M4 21h16M10 7h1M13 7h1M10 11h1M13 11h1M10 15h1M13 15h1M11 21v-3h2v3", chalet: "M2 14l10-9 10 9M5 12v8h14v-8M2 20h20M9 20v-5h6v5",
  farm: "M12 21v-9M12 12c0-4 3-6 7-6 0 4-3 6-7 6zM12 15c0-3-2.500-5-6-5 0 3 2.500 5 6 5zM4 21h16", office: "M3 8h18v12H3zM8 8V5h8v3M3 13h18M11 13v2h2v-2", shop: "M4 9l1.500-5h13L20 9M4 9v11h16V9M4 9a2.700 2.700 0 005.300 0 2.700 2.700 0 005.400 0A2.700 2.700 0 0020 9M10 20v-6h4v6",
  warehouse: "M2 9l10-5 10 5v11H2zM7 20v-8h10v8M7 16h10", hotel: "M4 21V4h16v17M2 21h20M9 8v5M15 8v5M9 10.500h6M10 21v-4h4v4", room: "M3 19v-7h18v7M3 15h18M6 12V8h12v4",
  search: "M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4", tune: "M4 7h10M18 7h2M4 17h2M10 17h10M16 9.500a2.500 2.500 0 100-5 2.500 2.500 0 000 5zM8 19.500a2.500 2.500 0 100-5 2.500 2.500 0 000 5z", next: "M9 5l7 7-7 7", back: "M15 5l-7 7 7 7", close: "M6 6l12 12M18 6L6 18", pin: "M12 21s-7-6-7-11a7 7 0 0114 0c0 5-7 11-7 11zM12 12.500a2.500 2.500 0 100-5 2.500 2.500 0 000 5z",
  city: "M3 21V11h6v10M9 21V4h7v17M16 21v-9h5v9M2 21h20M12 8h1M12 12h1M12 16h1", share: "M12 15V4M8 7.500L12 4l4 3.500M5 13v7h14v-7", heart: "M12 20.500S3.500 15.500 3.500 9.500A4.700 4.700 0 0112 6.800a4.700 4.700 0 018.500 2.700c0 6-8.500 11-8.500 11z", check: "M5 12.500l4.500 4.500L19 7.500", bed: "M3 19v-8h18v8M3 15.500h18M6 11V7.500h5V11M13 11V7.500h5V11", spark: "M12 3l2 6.500 6.500 2.500-6.500 2.500L12 21l-2-6.500L3.500 12 10 9.500z",
};
const icon = (k, cls = "") => `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[k] || PATHS.check}"/></svg>`;
const nf = (n, o) => new Intl.NumberFormat("en-US", o).format(n);
const sar = (n) => L(`SAR ${nf(n, { maximumFractionDigits: 0 })}`, `${nf(n, { maximumFractionDigits: 0 })} ريال`);
const short = (n) => (n >= 1e6 ? `${nf(n / 1e6, { maximumFractionDigits: 2 })}M` : n >= 1e3 ? `${nf(n / 1e3, { maximumFractionDigits: n < 1e4 ? 1 : 0 })}K` : nf(n, { maximumFractionDigits: 0 }));
const money = (n) => L(`SAR ${short(n)}`, `${n >= 1e6 ? `${nf(n / 1e6, { maximumFractionDigits: 2 })} مليون` : n >= 1e3 ? `${nf(n / 1e3, { maximumFractionDigits: 0 })} ألف` : nf(n)} ريال`);
const round2 = (n) => { const p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.round(n / p) * p; };

/* ---------- data ---------- */
let D, M, S, MORE = {}, moreReady, C = {}, rows = [], byId = new Map(), placeStats = [];
const PER = { year: 1, month: 12, day: 365 };
const yearly = (r) => (r[C.price] ? r[C.price] * (PER[r[C.period]] || 1) : null);
const cityName = (k) => D.cities[k][lang === "ar" ? 0 : 1];
const districtName = (i) => (i < 0 ? "" : (lang === "ar" ? D.places[i][1] || D.places[i][2] : (D.places[i][2] || D.places[i][1]).replace(/[`‘’']/g, "")));
const comma = () => L(", ", "، ");
const whereText = (r) => [lang === "ar" || D.places[r[C.place]]?.[2] ? districtName(r[C.place]) : "", cityName(r[C.city])].filter(Boolean).join(comma());
const srcName = (i) => (lang === "ar" && S[i].ar) || S[i].name;
const typeName = (k, many) => (k === "project" ? (many ? L("New projects", "مشاريع جديدة") : L("project", "مشروع")) : k ? TYPE[k][(lang === "ar" ? 2 : 0) + (many ? 1 : 0)] : many ? L("Homes", "عقارات") : L("home", "عقار"));
const cap = (s) => s && s[0].toUpperCase() + s.slice(1);
function benchmark(r) {
  if (r[C.purpose] !== "rent" || r[C.kind] !== "unit" || !r[C.price] || !["year", "month"].includes(r[C.period])) return null;
  const p = r[C.place], d = p >= 0 ? D.places[p][1] : "";
  for (const area of d ? [d, ""] : [""]) {
    const b = M.rent[`${r[C.city]}|${area}|${r[C.type]}`];
    if (!b) continue;
    // Some sites give the plot size instead of the flat's; then only the total rent can be compared.
    const home = ["apartment", "floor", "studio", "duplex"].includes(r[C.type]);
    const perM = b[1] && r[C.area] > 25 && !(home && r[C.area] > 80 + 45 * (r[C.beds] || 2));
    const mine = perM ? yearly(r) / r[C.area] : yearly(r), avg = perM ? b[1] : b[0];
    const pct = Math.round((mine / avg - 1) * 100);
    if (Math.abs(pct) > 200) return null;
    return { pct, avg, mine, perM, n: b[2], where: area ? districtName(p) : cityName(r[C.city]), local: !!area };
  }
  return null;
}

/* ---------- the search ---------- */
const EMPTY = { purpose: "", type: "", city: "", place: -1, beds: 0, baths: 0, min: 0, max: 0, amin: 0, amax: 0, has: [], fresh: 0, photos: 0, text: "", sort: "best" };
const NOBEDS = ["land", "warehouse", "shop", "office", "farm", "building"];
let q = { ...EMPTY }, box = null, savedOnly = false, hits = [], shown = 0;
let saved = new Set(store.get("saved", []));
const daysOld = (r) => (r[C.date] ? (Date.now() - new Date(r[C.date])) / 864e5 : Infinity);

function match(over) {
  const f = { ...q, ...over }, out = [];
  for (const r of rows) {
    if (savedOnly) { if (saved.has(r[C.id])) out.push(r); continue; }
    if (f.text && !(r.words ??= fold(`${r[C.name] || ""} ${S[r[C.src]].name} ${S[r[C.src]].ar || ""}`)).includes(f.text)) continue;
    if (f.purpose && r[C.purpose] !== f.purpose) continue;
    if (f.type && (f.type === "project" ? r[C.kind] !== "project" : r[C.type] !== f.type)) continue;
    if (f.city && r[C.city] !== f.city) continue;
    if (f.place >= 0 && r[C.place] !== f.place) continue;
    if (f.beds && !(r[C.beds] >= f.beds)) continue;
    if (f.baths && !(r[C.baths] >= f.baths)) continue;
    if (f.min || f.max) { const y = yearly(r); if (!y || y < f.min || (f.max && y > f.max)) continue; }
    if (f.amin || f.amax) { const a = r[C.area]; if (!a || a < f.amin || (f.amax && a > f.amax)) continue; }
    if (f.photos && !r[C.photo]) continue;
    if (f.fresh && !(daysOld(r) <= f.fresh)) continue;
    if (f.has.length && !f.has.every((k) => MORE[r[C.id]]?.h?.includes(k))) continue;
    if (box && !(r[C.lng] >= box[0] && r[C.lat] >= box[1] && r[C.lng] <= box[2] && r[C.lat] <= box[3])) continue;
    out.push(r);
  }
  return out;
}
function order(list) {
  if (q.sort === "best") {          // the listing order is already by quality; this keeps one advertiser from filling the screen
    const n = {}, at = new Map(list.map((r, i) => [r, i / 5 + 45 * (n[r[C.src]] = (n[r[C.src]] || 0) + 1)]));
    return list.sort((a, b) => at.get(a) - at.get(b));
  }
  const by = {
    cheap: (r) => yearly(r) ?? Infinity, dear: (r) => -(yearly(r) ?? -Infinity), big: (r) => -(r[C.area] ?? 0),
    ppm: (r) => (r[C.price] && r[C.area] && r[C.kind] === "unit" ? yearly(r) / r[C.area] : Infinity), newest: (r) => daysOld(r),
  }[q.sort], keys = new Map(list.map((r) => [r, by(r) + (r[C.odd] ? 1e15 : 0)]));
  return list.sort((a, b) => (keys.get(a) > keys.get(b)) - (keys.get(a) < keys.get(b)));
}

/* ---------- is the price fair? ----------
   Each home is compared, per square metre, with the same type and purpose in its district, or its city when the district has too few. */
const comps = new Map();
function gatherComps() {
  for (const r of rows) if (r[C.kind] === "unit" && r[C.price] && r[C.area] && !r[C.odd] && r[C.period] !== "day")
    for (const k of [`${r[C.purpose]}|${r[C.type]}|${r[C.city]}|${r[C.place]}`, `${r[C.purpose]}|${r[C.type]}|${r[C.city]}|`]) (comps.get(k) || comps.set(k, []).get(k)).push(yearly(r) / r[C.area]);
  for (const a of comps.values()) a.sort((x, y) => x - y);
}
const at = (a, f) => a[Math.min(a.length - 1, Math.floor(a.length * f))];
function fair(r) {
  if (r.fair !== undefined) return r.fair;
  r.fair = null;
  if (r[C.kind] !== "unit" || !r[C.price] || !r[C.area] || r[C.odd] || r[C.period] === "day") return null;
  const near = comps.get(`${r[C.purpose]}|${r[C.type]}|${r[C.city]}|${r[C.place]}`), city = comps.get(`${r[C.purpose]}|${r[C.type]}|${r[C.city]}|`), local = r[C.place] >= 0 && near?.length >= 8, a = local ? near : city?.length >= 12 ? city : null;
  if (!a) return null;
  const v = yearly(r) / r[C.area], lo = at(a, 0.25), hi = at(a, 0.75), signed = benchmark(r)?.pct ?? 0;      // what registered contracts say
  if (v < lo * 0.35 || v > hi * 3) return null;      // more likely a mistake in the ad than a bargain
  const below = a.filter((x) => x < v).length / a.length;
  return (r.fair = { level: v < lo ? (signed > 10 ? "mid" : "low") : v > hi ? "high" : "mid", great: below <= 0.12 && signed <= 0, lo: lo * r[C.area], hi: hi * r[C.area], n: a.length, where: local ? districtName(r[C.place]) : cityName(r[C.city]), v, qlo: lo, qhi: hi });
}

/* ---------- the search bar ---------- */
const priceWords = () => (q.min && q.max ? `${money(q.min)} ${L("to", "إلى")} ${money(q.max)}` : q.max ? L(`Up to ${money(q.max)}`, `حتى ${money(q.max)}`) : q.min ? L(`From ${money(q.min)}`, `من ${money(q.min)}`) : "");
const placeWords = () => (q.place >= 0 ? `${districtName(q.place)}${comma()}${cityName(q.city)}` : q.city ? cityName(q.city) : "");
const dealWords = () => ({ rent: L("Rent", "إيجار"), sale: L("Buy", "شراء") })[q.purpose] || "";
function drawSearch() {
  const seg = (k, name, now, any) => `<button type="button" class="seg${now ? " set" : ""}" data-pop="${k}" aria-haspopup="dialog" aria-expanded="${popKind === k}"><b>${name}</b><span>${esc(now || any)}</span></button>`;
  const all = [dealWords(), q.beds && L(`${q.beds}+ beds`, `${q.beds}+ غرف`), priceWords()].filter(Boolean).join(comma());
  $("#search").innerHTML = (small() ? seg("all", esc(placeWords() || (q.text && `“${q.text}”`) || L("Where to?", "وين تبحث؟")), all, L("Anywhere, buy or rent", "كل السعودية، شراء أو إيجار"))
    : seg("where", L("Where", "المكان"), placeWords() || (q.text && `“${q.text}”`), L("City, district or project", "مدينة أو حي أو مشروع")) + seg("deal", L("Looking to", "أبحث عن"), dealWords(), L("Buy or rent", "شراء أو إيجار"))
      + (NOBEDS.includes(q.type) ? "" : seg("beds", L("Bedrooms", "الغرف"), q.beds && `${q.beds}+`, L("Any", "أي عدد"))) + seg("price", L("Budget", "الميزانية"), priceWords(), L("Any price", "أي سعر")))
    + `<button type="button" class="go" data-pop="${small() ? "all" : "where"}" aria-label="${L("Search", "بحث")}">${icon("search")}</button>`;
}
function drawKinds() {
  const n = {};
  for (const r of match({ type: "", beds: 0, min: 0, max: 0, amin: 0, amax: 0, has: [] })) { if (r[C.kind] === "project") n.project = (n.project || 0) + 1; if (r[C.type]) n[r[C.type]] = (n[r[C.type]] || 0) + 1; }
  const RAIL = ["apartment", "villa", "floor", "land", "project", "townhouse", "duplex", "studio", "penthouse", "building", "chalet", "farm", "room", "office", "shop", "warehouse", "hotel"], list = [...RAIL].filter((k) => n[k] || q.type === k).sort((a, b) => RAIL.indexOf(a) - RAIL.indexOf(b));
  const rail = $("#kinds"), x = rail.scrollLeft;
  rail.innerHTML = ["", ...list].map((k) => `<button type="button" data-set="type:${k}" aria-pressed="${q.type === k}">${icon(k || "all")}${typeName(k, 1)}</button>`).join("");
  rail.scrollLeft = x;
  const on = [q.baths, q.amin || q.amax, q.fresh, q.photos].filter(Boolean).length + q.has.length;
  $("#filtersBtn").innerHTML = `${icon("tune")}<span>${L("Filters", "التصفية")}</span>${on ? `<i>${on}</i>` : ""}`;
  $("#filtersBtn").setAttribute("aria-label", L("Filters", "التصفية"));
}

/* ---------- choices, shared by the small windows and the filter page ---------- */
const picks = (k, list) => `<div class="picks">${list.map(([v, name]) => `<button type="button" data-set="${k}:${v}" aria-pressed="${k === "has" ? q.has.includes(v) : String(q[k]) === String(v)}">${name}</button>`).join("")}</div>`;
const anyOr = (n) => [[0, L("Any", "الكل")], ...Array.from({ length: n }, (_, i) => [i + 1, `${i + 1}+`])];
const BINS = 32;
function scale() {      // the range of prices worth drawing for this search
  const v = match({ min: 0, max: 0, sort: "" }).filter((r) => r[C.price] && !r[C.odd] && r[C.kind] === "unit").map(yearly).sort((a, b) => a - b);
  return v.length < 8 ? null : { v, lo: round2(at(v, 0.01)), hi: round2(at(v, 0.95)) };
}
function bars(s, a, b, n = BINS) {
  const c = Array(n).fill(0), w = (s.hi - s.lo) / n || 1;
  for (const x of s.v) c[Math.max(0, Math.min(n - 1, Math.floor((x - s.lo) / w)))]++;
  const top = Math.max(...c);
  return `<div class="bars" aria-hidden="true">${c.map((x, i) => `<i class="${s.lo + (i + 0.5) * w >= (a || 0) && (!b || s.lo + (i + 0.5) * w <= b) ? "hit" : ""}" style="height:${x ? 6 + (94 * x) / top : 2}%"></i>`).join("")}</div>`;
}
const PARTS = {
  deal: () => picks("purpose", [["", L("Either", "الكل")], ["rent", L("Rent", "إيجار")], ["sale", L("Buy", "شراء")]]),
  beds: () => picks("beds", anyOr(6)),
  baths: () => picks("baths", anyOr(5)),
  price() {
    if (!q.purpose) return `<p>${L("Rents and sale prices don't compare. Are you renting or buying?", "الإيجار والبيع لا يقارنان. تبحث عن إيجار أو شراء؟")}</p><div style="height:12px"></div>${picks("purpose", [["rent", L("Rent", "إيجار")], ["sale", L("Buy", "شراء")]])}`;
    const s = scale(), step = (v, d) => (v && s ? Math.max(0, Math.min(BINS, Math.round(((v - s.lo) / (s.hi - s.lo)) * BINS))) : d);
    return `<div class="price">${s ? `${bars(s, q.min, q.max)}<div class="slide"><input type="range" min="0" max="${BINS}" value="${step(q.min, 0)}" data-slide="min" aria-label="${L("Lowest price", "أقل سعر")}"><input type="range" min="0" max="${BINS}" value="${step(q.max, BINS)}" data-slide="max" aria-label="${L("Highest price", "أعلى سعر")}"></div>` : ""}
      <div class="two"><label>${L("Lowest", "الأقل")}${q.purpose === "rent" ? L(", a year", "، سنوياً") : ""}<input class="field" inputmode="numeric" data-num="min" value="${q.min ? nf(q.min) : ""}" placeholder="${L("Any", "أي سعر")}"></label><label>${L("Highest", "الأعلى")}${q.purpose === "rent" ? L(", a year", "، سنوياً") : ""}<input class="field" inputmode="numeric" data-num="max" value="${q.max ? nf(q.max) : ""}" placeholder="${L("Any", "أي سعر")}"></label></div></div>`;
  },
  area: () => `<div class="two"><label>${L("From", "من")} (${L("m²", "م²")})<input class="field" inputmode="numeric" data-num="amin" value="${q.amin || ""}" placeholder="${L("Any", "أي مساحة")}"></label><label>${L("To", "إلى")} (${L("m²", "م²")})<input class="field" inputmode="numeric" data-num="amax" value="${q.amax || ""}" placeholder="${L("Any", "أي مساحة")}"></label></div>`,
  has: () => picks("has", Object.keys(HAS).map((k) => [k, HAS[k][lang === "ar" ? 1 : 0]])),
  fresh: () => picks("fresh", [[0, L("Any time", "أي وقت")], [7, L("Past week", "آخر أسبوع")], [30, L("Past month", "آخر شهر")], [90, L("Past 3 months", "آخر ٣ أشهر")]]),
  photos: () => picks("photos", [[0, L("All homes", "كل العقارات")], [1, L("Only with photos", "بصور فقط")]]),
};
const part = (k) => `<div data-part="${k}">${PARTS[k]()}</div>`;
function redrawParts() {
  document.querySelectorAll("[data-part]").forEach((el) => {
    if (el.contains(document.activeElement) && /INPUT/.test(document.activeElement.tagName)) {
      const s = el.dataset.part === "price" && scale(), b = $(".bars", el);
      if (s && b) b.outerHTML = bars(s, q.min, q.max);
      const other = { min: "max", max: "min" }[document.activeElement.dataset.slide];
      if (document.activeElement.dataset.slide) for (const k of ["min", "max"]) $(`[data-num="${k}"]`, el).value = q[k] ? nf(q[k]) : "";
      return void other;
    }
    const had = el.contains(document.activeElement) && document.activeElement.dataset.set;
    el.innerHTML = PARTS[el.dataset.part]();
    if (had) $(`[data-set="${had}"]`, el)?.focus();
  });
  if ($("#panel .count")) $("#panel .count").textContent = showWords();
  if ($("#pop .count")) $("#pop .count").textContent = showWords();
}
const showWords = () => (hits.length ? L(`Show ${nf(hits.length)} ${hits.length === 1 ? "home" : "homes"}`, `عرض ${nf(hits.length)} عقار`) : L("No homes match", "لا نتائج"));

/* ---------- small windows ---------- */
let popKind = "", pick = 0, options = [];
const whereField = () => `<input id="where" class="field" type="text" role="combobox" aria-expanded="true" aria-controls="places" aria-autocomplete="list" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-label="${L("Where", "المكان")}" placeholder="${L("Try “3 bed in Al Malqa under 90k”", "جرّب «شقة ٣ غرف في الملقا أقل من ٩٠ ألف»")}"><ul id="places" class="places" role="listbox"></ul>`;
function openPop(kind, from) {
  if (popKind === kind) return closePop();
  popKind = kind; pick = 0;
  const pop = $("#pop"), done = `<button type="button" class="solid count" data-closepop>${showWords()}</button>`;
  pop.innerHTML = kind === "where" ? whereField() : kind === "all" ? `${whereField()}<h3>${L("Looking to", "أبحث عن")}</h3>${part("deal")}<h3>${L("Bedrooms", "الغرف")}</h3>${part("beds")}<h3>${L("Budget", "الميزانية")}</h3>${part("price")}${done}`
    : kind === "price" ? `<h2>${L("Budget", "الميزانية")}</h2><div style="height:6px"></div>${part("price")}` : `<h2>${kind === "deal" ? L("Looking to", "أبحث عن") : L("Bedrooms, at least", "الغرف، على الأقل")}</h2><div style="height:14px"></div>${part(kind)}`;
  pop.hidden = false; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", L("Search", "بحث"));
  const b = from.getBoundingClientRect(), w = pop.offsetWidth;
  pop.style.top = `${b.bottom + scrollY + 12}px`; pop.style.left = `${Math.max(12, Math.min(innerWidth - w - 12, lang === "ar" ? b.right - w : b.left))}px`;
  document.querySelectorAll(".seg").forEach((x) => x.setAttribute("aria-expanded", x.dataset.pop === kind));
  if ($("#where")) { drawPlaces(); if (kind === "where") $("#where").focus(); } else $("[data-set][aria-pressed=true], input", pop)?.focus();
}
function closePop() { popKind = ""; $("#pop").hidden = true; $("#pop").innerHTML = ""; document.querySelectorAll(".seg").forEach((x) => x.setAttribute("aria-expanded", "false")); }
function drawPlaces() {
  const typed = $("#where").value.trim(), text = fold(typed), k = sound(typed), all = [{ city: "", place: -1, n: rows.length }, ...placeStats];
  const found = text ? all.filter((p) => p.city && [p.place < 0 ? D.cities[p.city][0] : D.places[p.place][1], p.place < 0 ? D.cities[p.city][1] : D.places[p.place][2]].some((n) => n && (fold(n).includes(text) || (k.length > 2 && sound(n).startsWith(k))))) : all.filter((p) => p.place < 0 || p.city === q.city);
  options = found.slice(0, popKind === "all" ? 5 : 30);
  const heard = text && understand(typed), said = heard && [heard.beds && L(`${heard.beds}+ beds`, `${heard.beds}+ غرف`), heard.type && typeName(heard.type), heard.purpose && (heard.purpose === "rent" ? L("to rent", "للإيجار") : L("to buy", "للشراء")), heard.city && [heard.place >= 0 && districtName(heard.place), cityName(heard.city)].filter(Boolean).join(comma()), heard.max && L(`up to ${money(heard.max)}`, `حتى ${money(heard.max)}`)].filter(Boolean);
  if (said?.length > 1 || (text && !options.length)) options.unshift({ heard, said: said.length ? cap(said.join(comma())) : L(`Projects and sites named “${typed}”`, `مشاريع ومواقع باسم «${typed}»`) });
  pick = Math.min(pick, Math.max(0, options.length - 1));
  $("#places").innerHTML = options.map((p, i) => `<li role="option" data-i="${i}" aria-selected="${i === pick}">${icon(p.heard ? "search" : !p.city ? "all" : p.place < 0 ? "city" : "pin")}<span>${esc(p.heard ? p.said : !p.city ? L("Anywhere in Saudi Arabia", "كل السعودية") : p.place < 0 ? cityName(p.city) : districtName(p.place))}${!p.heard && p.place >= 0 ? `<small>${esc(cityName(p.city))}</small>` : ""}</span><small>${p.n ? nf(p.n) : ""}</small></li>`).join("");
  $('#places [aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
}
function choose(i) {
  const p = options[i];
  if (!p) return;
  box = null; savedOnly = false;
  set(p.heard ? { ...p.heard } : { city: p.city, place: p.place, text: "" });
  if (popKind === "all") { $("#where").value = ""; $("#where").placeholder = placeWords() || L("Anywhere", "كل السعودية"); $("#where").blur(); drawPlaces(); } else { closePop(); $('[data-pop="where"]')?.focus(); }
}

/* ---------- results ---------- */
const rentWord = (r) => (r[C.purpose] === "rent" ? { year: L("a year", "سنوياً"), month: L("a month", "شهرياً"), day: L("a day", "يومياً") }[r[C.period] || "year"] : "");
const cost = (r) => (r[C.price] ? `<div class="cost">${r[C.kind] === "project" || r[C.units] > 1 ? `<small>${L("From", "من")}</small> ` : ""}${sar(r[C.price])} <small>${rentWord(r)}</small></div>` : `<div class="cost none">${L("Ask for the price", "السعر عند الطلب")}</div>`);
const actWord = (r) => (r[C.purpose] === "rent" ? L("for rent", "للإيجار") : L("for sale", "للبيع"));
const nameOf = (r) => r[C.name] || cap(L(`${r[C.beds] ? `${r[C.beds]}-bed ` : ""}${typeName(r[C.type])} ${actWord(r)}`, `${typeName(r[C.type])} ${actWord(r)}${r[C.beds] ? `، ${roomsAr(r[C.beds])}` : ""}`));
// Arabic counts change the noun: one, two, a few, many.
const few = (n, one, two, some, many) => (n === 1 ? one : n === 2 ? two : n <= 10 ? `${n} ${some}` : `${n} ${many}`);
const roomsAr = (n) => few(n, "غرفة واحدة", "غرفتان", "غرف", "غرفة");
const specs = (r) => [r[C.beds] && L(`${r[C.beds]} bed`, roomsAr(r[C.beds])), r[C.baths] && L(`${r[C.baths]} bath`, few(r[C.baths], "دورة مياه", "دورتا مياه", "دورات مياه", "دورة مياه")), r[C.area] && `${nf(r[C.area], { maximumFractionDigits: 0 })} ${L("m²", "م²")}`, r[C.units] > 1 && L(`${r[C.units]} units`, few(r[C.units], "", "وحدتان", "وحدات", "وحدة"))].filter(Boolean).map((x) => `<span>${x}</span>`).join("");
const seenOn = (r) => `${srcName(r[C.src])}${r[C.also] ? L(` and ${r[C.also].length} more`, ` و${r[C.also].length} غيره`) : ""}`;
// Some sites publish pictures of several megabytes. Those are resized on the way (wsrv.nl); if that fails, the original is used.
const sized = (r, u, w) => (S[r[C.src]].big ? `https://wsrv.nl/?url=${encodeURIComponent(u)}&w=${w}&output=webp&q=76` : u);
const img = (r, u, w = 640) => `<img src="${esc(safeUrl(sized(r, u, w)))}" data-full="${esc(safeUrl(u))}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"${S[r[C.src]].plans ? ' style="object-fit:contain;background:#fff"' : ""}>`;
const nopic = (r) => `<div class="nopic">${icon(r[C.type] || r[C.kind])}<span>${L("No photo published", "لا توجد صورة منشورة")}</span></div>`;
const album = (r) => (r[C.photo] ? [r[C.photo], ...(MORE[r[C.id]]?.p || [])] : []);
const heart = (id) => `<button type="button" class="heart" data-save="${id}" aria-pressed="${saved.has(id)}" aria-label="${L("Save", "حفظ")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS.heart}"/></svg></button>`;
const cardName = (r) => r[C.name] || cap(q.purpose ? typeName(r[C.type]) : `${typeName(r[C.type])} ${actWord(r)}`);
const agoDay = (r) => new Intl.RelativeTimeFormat(lang === "ar" ? "ar-u-nu-latn" : "en", { numeric: "auto" }).format(-Math.max(0, Math.floor(daysOld(r))), "day");
function card(r) {
  const id = r[C.id], f = fair(r), tag = f?.great ? `<span class="tag low">${L("Low price", "سعر منخفض")}</span>` : daysOld(r) <= 7 ? `<span class="tag">${L("New", "جديد")}</span>` : "";
  return `<article class="card" data-id="${id}"><div class="pics"><div class="strip">${r[C.photo] ? img(r, r[C.photo]) : nopic(r)}</div>${tag}${heart(id)}</div>
    <a href="#${id}">${cost(r)}<div class="specs">${specs(r)}</div><div class="what">${esc(cardName(r))}</div><div class="spot">${esc(whereText(r))}</div><div class="via">${esc(seenOn(r))}${daysOld(r) < 60 ? `${comma()}${agoDay(r)}` : ""}</div></a></article>`;
}
function dress(el) {        // arrows and dots, once the galleries have arrived
  const n = album(byId.get(el.dataset.id)).length, pics = $(".pics", el);
  if (n < 2 || $(".dots", pics)) return;
  pics.insertAdjacentHTML("beforeend", `<button type="button" class="step back" data-step="-1" aria-label="${L("Previous photo", "الصورة السابقة")}" hidden>${icon("back")}</button><button type="button" class="step next" data-step="1" aria-label="${L("Next photo", "الصورة التالية")}">${icon("next")}</button><div class="dots">${"<i></i>".repeat(Math.min(5, n))}</div>`);
  $(".dots i", pics).className = "on";
  const strip = $(".strip", pics), fill = () => { if (strip.children.length < 2) strip.insertAdjacentHTML("beforeend", album(byId.get(el.dataset.id)).slice(1, 8).map((u) => img(byId.get(el.dataset.id), u)).join("")); };
  strip.style.direction = "ltr";
  pics.addEventListener("pointerenter", fill, { once: true }); pics.addEventListener("touchstart", fill, { once: true, passive: true }); pics.addEventListener("focusin", fill, { once: true });
  strip.addEventListener("scroll", () => {
    const i = Math.round(strip.scrollLeft / strip.clientWidth), all = strip.children.length, d = [...$(".dots", pics).children];
    d.forEach((x, k) => { x.className = k === Math.min(d.length - 1, Math.round((i / Math.max(1, all - 1)) * (d.length - 1))) ? "on" : ""; });
    $(".back", pics).hidden = i === 0; $(".next", pics).hidden = i >= all - 1;
  }, { passive: true });
}
const more = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) grow(); }, { rootMargin: "1200px" });
function grow() {
  const next = hits.slice(shown, shown + 24), list = $("#list"), from = list.children.length - ($("#more") ? 1 : 0);
  if (!next.length) return;
  shown += next.length; $("#more")?.remove();
  list.insertAdjacentHTML("beforeend", next.map(card).join("") + (shown < hits.length ? '<i id="more" class="none" style="height:1px"></i>' : ""));
  [...list.children].slice(from).forEach((x) => x.dataset.id && dress(x));
  if ($("#more")) more.observe($("#more"));
  $("#end").hidden = shown < hits.length;
}
function ago(iso) {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso)) / 6e4)), f = new Intl.RelativeTimeFormat(lang === "ar" ? "ar-u-nu-latn" : "en", { numeric: "auto" });
  return m < 60 ? f.format(-m, "minute") : m < 2880 ? f.format(-Math.round(m / 60), "hour") : f.format(-Math.round(m / 1440), "day");
}
function drawHead() {
  const n = hits.length, act = { rent: L("for rent", "للإيجار"), sale: L("for sale", "للبيع") }[q.purpose] || L("for sale and rent", "للبيع والإيجار"), name = lang === "ar" ? (q.type ? typeName(q.type, 1) : "عقار") : (n === 1 ? typeName(q.type) : typeName(q.type, 1)).toLowerCase();
  const place = box ? L("in this map area", "في نطاق الخريطة") : `${L("in", "في")} ${placeWords() || L("Saudi Arabia", "السعودية")}`;
  $("#title").textContent = savedOnly ? L(`Your saved homes`, "عقاراتك المحفوظة") : q.text ? L(`${nf(n)} results for “${q.text}”`, `${nf(n)} نتيجة لـ «${q.text}»`) : `${nf(n)} ${name} ${act} ${place}`;
  document.title = `${$("#title").textContent} | ${L("Dira", "ديرة")}`;
  const sites = new Set(hits.map((r) => r[C.src])).size;
  $("#sub").textContent = n ? L(`From ${sites} ${sites === 1 ? "site" : "sites"}, with duplicates removed. Updated ${ago(D.at)}.`, `من ${sites} موقعاً بعد حذف المكرر. آخر تحديث ${ago(D.at)}.`) : "";
  const c = [];
  if (q.beds) c.push(["beds:0", L(`${q.beds}+ beds`, `${q.beds}+ غرف`)]);
  if (q.baths) c.push(["baths:0", L(`${q.baths}+ baths`, `${q.baths}+ دورات مياه`)]);
  if (q.min || q.max) c.push(["price:0", priceWords()]);
  if (q.amin || q.amax) c.push(["area:0", `${q.amin || 0}${q.amax ? `–${q.amax}` : "+"} ${L("m²", "م²")}`]);
  for (const k of q.has) c.push([`has:${k}`, HAS[k][lang === "ar" ? 1 : 0]]);
  if (q.fresh) c.push(["fresh:0", L(`Past ${q.fresh} days`, `آخر ${q.fresh} يوماً`)]);
  if (q.photos) c.push(["photos:0", L("With photos", "بصور")]);
  $("#chips").innerHTML = savedOnly ? "" : c.map(([k, v]) => `<button type="button" data-set="${k}" aria-label="${L("Remove", "إزالة")} ${esc(v)}">${esc(v)} ×</button>`).join("") + (c.length > 1 ? `<button type="button" data-clear>${L("Clear all", "مسح الكل")}</button>` : "");
}
/* What is normal for this search, the way a flight search says whether today's fare is good. */
let areasOpen = false;
function drawInsight() {
  const el = $("#insight"), s = !savedOnly && q.purpose && q.type && q.type !== "project" && scale();
  if (!s || s.v.length < 15) { el.innerHTML = ""; return; }
  const lo = round2(at(s.v, 0.25)), hi = round2(at(s.v, 0.75)), cheap = s.v.filter((v) => v < lo).length, on = q.max === lo && !q.min, yr = q.purpose === "rent" ? L(" a year", " سنوياً") : "";
  const gov = q.city && (q.purpose === "rent" ? M.rent[`${q.city}|${q.place >= 0 ? D.places[q.place][1] : ""}|${q.type}`] : M.sales[`${q.city}|${q.place >= 0 ? D.places[q.place][1] : ""}`]);
  const line = !gov ? "" : q.purpose === "rent" ? L(`Contracts registered with the government here average ${sar(gov[0])} a year, all sizes.`, `متوسط العقود المسجلة حكومياً هنا ${sar(gov[0])} سنوياً لكل المساحات.`) : L(`Registered sales here have a median of ${sar(gov[0])} per m²${gov[2] ? `, ${gov[2] > 0 ? "up" : "down"} ${Math.abs(gov[2])}% in a year` : ""}.`, `وسيط الصفقات المسجلة هنا ${sar(gov[0])} للمتر${gov[2] ? `، ${gov[2] > 0 ? "بارتفاع" : "بانخفاض"} ${Math.abs(gov[2])}% خلال سنة` : ""}.`);
  let table = "";
  if (areasOpen) {
    const g = new Map();
    for (const r of match({ place: -1, min: 0, max: 0 })) if (r[C.price] && !r[C.odd] && r[C.kind] === "unit") { const k = q.city ? r[C.place] : r[C.city]; if (k !== -1) (g.get(k) || g.set(k, []).get(k)).push(yearly(r)); }
    const list = [...g].filter(([, v]) => v.length >= (q.city ? 3 : 8)).sort((a, b) => b[1].length - a[1].length).slice(0, 9).map(([k, v]) => [k, at(v.sort((a, b) => a - b), 0.5), v.length]).sort((a, b) => a[1] - b[1]), top = Math.max(...list.map((x) => x[1]));
    table = `<div class="areas">${list.map(([k, m, n]) => `<button type="button" data-area="${k}"><span>${esc(q.city ? districtName(k) : cityName(k))}</span><em style="width:${Math.max(6, (100 * m) / top)}%"></em><strong>${short(m)} <small>(${n})</small></strong></button>`).join("")}</div>`;
  }
  el.innerHTML = `<section class="fair"><div><h2>${L(`Most ask ${money(lo)} to ${money(hi)}${yr}`, `أغلبها يطلب من ${money(lo)} إلى ${money(hi)}${yr}`)}</h2><p>${line || L(`Based on ${nf(s.v.length)} homes with a price in this search.`, `بناءً على ${nf(s.v.length)} عقاراً معلناً بسعر في هذا البحث.`)}</p>
    <div class="acts">${cheap ? `<button type="button" class="text" data-cheap="${on ? 0 : lo}">${on ? L("Show every price", "عرض كل الأسعار") : L(`See the ${nf(cheap)} that ask less`, `شاهد ${nf(cheap)} بسعر أقل`)}</button>` : ""}<button type="button" class="text" data-areas aria-expanded="${areasOpen}">${areasOpen ? L("Hide comparison", "إخفاء المقارنة") : q.city ? L("Compare districts", "قارن بين الأحياء") : L("Compare cities", "قارن بين المدن")}</button></div></div>${bars(s, lo, hi, 26)}${table}</section>`;
}
function drawSorts() {
  const priced = hits.filter((r) => r[C.price] && !r[C.odd] && r[C.kind] === "unit" && r[C.period] !== "day"), low = q.purpose && priced.length ? Math.min(...priced.map(yearly)) : 0, tabs = [["best", L("Best", "الأنسب"), ""], ["cheap", L("Cheapest", "الأرخص"), low ? L(`from ${money(low)}`, `من ${money(low)}`) : ""], ["newest", L("Newest", "الأحدث"), ""]], rest = [["big", L("Largest", "الأكبر مساحة")], ["ppm", L("Lowest per m²", "الأقل للمتر")], ["dear", L("Highest price", "الأعلى سعراً")]];
  $("#sorts").innerHTML = hits.length < 2 ? "" : tabs.map(([k, n, s]) => `<button type="button" data-set="sort:${k}" aria-pressed="${q.sort === k}">${n}${s ? `<small>${s}</small>` : ""}</button>`).join("") + `<label><select id="sort" aria-label="${L("More ways to sort", "ترتيب آخر")}"><option value="">${L("More", "المزيد")}</option>${rest.map(([k, n]) => `<option value="${k}"${q.sort === k ? " selected" : ""}>${n}</option>`).join("")}</select></label>`;
}
function drawEnd() {
  const o = others();
  $("#end").innerHTML = `${o.length && !savedOnly ? `<div><h2>${L("Take this search further", "أكمل البحث نفسه")}</h2><p>${L("These sites don't let anyone else list their homes. Open the same search there:", "هذه المواقع لا تسمح لغيرها بعرض عقاراتها. افتح البحث نفسه هناك:")}</p></div><div class="links">${o.map((x) => `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.name)}</a>`).join("")}</div>` : ""}<div class="links"><button type="button" class="text" id="sourcesBtn">${L("Where the homes come from", "من أين تأتي العقارات")}</button></div>`;
}
/* Two places to look: Dira's own homes, and the big sites through Google. The search goes with you. */
function drawViews() {
  const p = location.search, tab = (on, href, name, note) => `<a href="${href}${esc(p)}"${on ? ' aria-current="page"' : ""}><b>${name}</b><small>${note}</small></a>`;
  $("#views").hidden = savedOnly;
  $("#views").innerHTML = tab(!PORTALS, "./", L("On Dira", "في ديرة"), L(`${nf(PORTALS ? match().length : hits.length)} checked homes`, `${nf(PORTALS ? match().length : hits.length)} عقار مدقق`)) + tab(PORTALS, "portals.html", L("Aqar, Bayut, Wasalt and more", "عقار وبيوت ووصلت وغيرها"), L("Live from Google", "مباشرة من Google"));
}
// Worded the way Saudi ads are titled ("فيلا للبيع في حي الوفاء مدينة جدة 5 غرف"), whatever language the page is in: English
// finds a handful, and quotes or operators make Google suspect a robot.
function portalQuery() {
  const c = q.city && D.cities[q.city], pl = q.place >= 0 && D.places[q.place];
  return [TYPE[q.type]?.[2] || (q.type === "project" ? "مشروع سكني" : "عقار"), { rent: "للإيجار", sale: "للبيع" }[q.purpose], "في", pl && `حي ${pl[1]}`, c ? `مدينة ${c[0]}` : "السعودية", q.beds && `${q.beds} غرف`, q.text].filter(Boolean).join(" ");
}
let asking;
function runPortals() {
  drawSearch(); drawKinds(); drawHead(); drawViews(); $("#end").hidden = true; redrawParts();
  const lost = [(q.min || q.max) && L("price", "السعر"), (q.amin || q.amax) && L("size", "المساحة"), (q.baths || q.has.length || q.fresh || q.photos) && L("other filters", "بقية الخيارات")].filter(Boolean);
  $("#credit").textContent = L(`Search results from Google, in its order. A home opens on the site that lists it.${lost.length ? ` Google can't filter by ${lost.join(" or ")}.` : ""}`, `نتائج بحث من Google وبترتيبها. يفتح كل عقار في موقعه.${lost.length ? ` ولا يستطيع Google التصفية حسب ${lost.join(" أو ")}.` : ""}`);
  $("#title").textContent = L(`${typeName(q.type, 1)}${q.purpose ? ` ${q.purpose === "rent" ? "for rent" : "for sale"}` : ""} in ${placeWords() || "Saudi Arabia"}`, `${typeName(q.type, 1)}${q.purpose ? ` ${q.purpose === "rent" ? "للإيجار" : "للبيع"}` : ""} في ${placeWords() || "السعودية"}`); $("#sub").textContent = "";
  document.title = `${$("#title").textContent} | ${L("Dira", "ديرة")}`;
  clearTimeout(asking);
  asking = setTimeout(() => window.askGoogle({ query: portalQuery(), lang, words: { price: L("SAR {n}", "{n} ريال"), year: L("a year", "سنوياً"), month: L("a month", "شهرياً"), day: L("a day", "يومياً"), m2: L("m²", "م²"), ask: L("Price on their page", "السعر في صفحتهم"), beds: (n) => L(`${n} bed`, roomsAr(n)), nothing: L("Google found no home for this search. Try a wider area.", "لم يجد Google عقاراً لهذا البحث. جرّب منطقة أوسع."), down: L("Google didn't load. Check your connection or ad blocker.", "لم يتم تحميل Google. تحقق من الاتصال أو مانع الإعلانات.") } }), 500);
}
window.diraNoPhoto = () => nopic({ [C.type]: q.type });
window.diraSite = (h) => { h = h.replace(/^www\./, ""); const i = S.findIndex((x) => x.site && x.site.replace(/^www\./, "") === h); return i < 0 ? h : srcName(i); };
function run({ map = true, fit = true } = {}) {
  hits = PORTALS ? [] : order(match()); shown = 0;
  const p = new URLSearchParams();
  for (const k of ["purpose", "type", "city", "beds", "baths", "min", "max", "amin", "amax", "fresh", "photos"]) if (q[k]) p.set(k, q[k]);
  if (q.has.length) p.set("has", q.has.join("."));
  if (q.place >= 0) p.set("district", D.places[q.place][1] || D.places[q.place][2]);
  if (q.sort !== "best") p.set("sort", q.sort);
  history.replaceState(history.state, "", `${location.pathname}${p.size ? `?${p}` : ""}${location.hash}`);
  if (PORTALS) return runPortals();
  drawViews();
  const list = $("#list"); list.innerHTML = "";
  drawSearch(); drawKinds(); drawHead(); drawInsight(); drawSorts(); drawEnd();
  if (hits.length) grow();
  else {
    $("#end").hidden = false;
    const near = !savedOnly && q.place >= 0 && match({ place: -1 }).length, wide = !savedOnly && (q.min || q.max) && match({ min: 0, max: 0 }).length;
    list.innerHTML = `<div class="empty"><h2>${savedOnly ? L("Nothing saved yet", "لا توجد محفوظات بعد") : L("No home matches all of that", "لا يوجد عقار يطابق كل ذلك")}</h2><p>${savedOnly ? L("Tap the heart on any home to keep it here, on this device.", "اضغط القلب على أي عقار ليبقى هنا على هذا الجهاز.") : L("Loosen one thing and more will show.", "خفّف شرطاً واحداً لتظهر نتائج أكثر.")}</p><div class="picks">${near ? `<button type="button" data-set="place:-1">${L(`${nf(near)} in all of ${cityName(q.city)}`, `${nf(near)} في كل ${cityName(q.city)}`)}</button>` : ""}${wide ? `<button type="button" data-set="price:0">${L(`${nf(wide)} at any price`, `${nf(wide)} بأي سعر`)}</button>` : ""}<button type="button" data-clear>${savedOnly ? L("Browse homes", "تصفح العقارات") : L("Start again", "ابدأ من جديد")}</button></div></div>`;
  }
  redrawParts();
  $("#areaBtn").hidden = !box; $("#areaBtn").textContent = `${L("Homes in this area only", "عقارات هذا النطاق فقط")} ×`;
  $("#savedBtn").textContent = `${L("Saved", "المحفوظات")}${saved.size ? ` (${saved.size})` : ""}`; $("#savedBtn").setAttribute("aria-pressed", savedOnly);
  if (map) drawMap(fit);
}
function set(patch, opt) { Object.assign(q, patch); run(opt); }
/* ---------- understand a typed sentence ---------- */
const fold = (s) => s.toLowerCase().replace(/[\u064b-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
  .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/٫/g, ".").replace(/[٬,](?=\d{3})/g, "").replace(/[^\w\u0600-\u06ff.]+/g, " ").trim();
const sound = (s) => {
  let k = fold(s).replace(/^(حي |ال|al |an |ar |as |at |ad |ash |adh |az |ath )/, "").replace(/ /g, "");
  if (/^[a-z]/.test(k)) k = k.replace(/ee/g, "i").replace(/oo|ou/g, "u").replace(/[qg]/g, "k").replace(/o/g, "u").replace(/e/g, "i").replace(/dh/g, "d").replace(/(.)\1/g, "$1").replace(/a?h?$/, "");
  return k;
};
const HEAR = [
  ["project", /project|compound|off ?plan|مشروع|مشاريع|كمباوند|مجمع/], ["townhouse", /town ?house|تاون/], ["duplex", /duplex|دوبل/], ["studio", /studio|ستوديو/],
  ["penthouse", /penthouse|بنتهاوس/], ["warehouse", /warehouse|مستودع/], ["office", /office|مكتب|مكاتب/], ["shop", /\bshops?\b|showroom|محل|معرض/],
  ["chalet", /chalet|rest ?house|استراح|شاليه/], ["farm", /farm|مزرع|مزارع/], ["building", /building|عماره|عمائر|عماير/], ["land", /\bland\b|plot|(^| )(ل|ب)?(ارض|اراضي)( |$)/],
  ["villa", /villa|\bhouses?\b|فيلا|فلل|فله|(^| )(بيت|بيوت|منزل|منازل)( |$)/], ["floor", /\bfloors?\b|(^| )(دور|ادوار)( |$)/], ["apartment", /apartment|\bflats?\b|شقه|شقق/], ["room", /\broom\b(?!s)/],
];
let sounds;
function understand(text) {
  const s = ` ${fold(text)} `, out = { ...EMPTY, sort: q.sort };
  if (/rent|lease|ايجار|استاجر|استئجار|تاجير/.test(s)) out.purpose = "rent";
  else if (/buy|sale|purchase|شراء|اشتري|للبيع|تمليك/.test(s)) out.purpose = "sale";
  out.type = HEAR.find(([, p]) => p.test(s))?.[0] || "";
  const words = { واحده: 1, غرفتين: 2, ثلاث: 3, اربع: 4, خمس: 5, ست: 6, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
  let m = s.match(/(\d{1,2})\+?\s*(?:bed|br\b|bhk|غرف|غرفه)/) || s.match(/(ثلاث|اربع|خمس|ست|one|two|three|four|five|six) ?(?:bed|غرف)/) || s.match(/(غرفتين)/);
  if (m) out.beds = Math.min(7, +m[1] || words[m[1]] || 0);
  let money = 0;
  for (const x of s.matchAll(/(\d+(?:\.\d+)?)\s*(مليون|million|mil\b|m\b|الف|k\b|thousand)?/g)) {
    const u = x[2] || "", v = +x[1] * (/مليون|mil|^m$/.test(u) ? 1e6 : /الف|k|thou/.test(u) ? 1e3 : 1);
    if (v >= 1000) money = v;
  }
  if (/نص مليون|half a million/.test(s)) money = 5e5; else if (/ مليون /.test(s) && !money) money = 1e6;
  if (money) {
    out.max = /month|شهر/.test(s) ? money * 12 : money;
    if (!out.purpose) out.purpose = out.max <= 3e5 ? "rent" : "sale";
  }
  // Places: longest run of words that sounds like a known district or city.
  sounds ??= (() => {
    const map = new Map(), put = (k, v) => { if (k.length > 1) (map.get(k) || map.set(k, []).get(k)).push(v); };
    for (const [k, v] of Object.entries(D.cities)) for (const n of v.slice(0, 2)) put(sound(n), { city: k, place: -1, n: 1e9 });
    for (const [k, a] of [["jeddah", "جده"], ["makkah", "مكه"], ["madinah", "المدينه"], ["makkah", "mecca"], ["madinah", "medina"], ["buraydah", "بريده"], ["hail", "حايل"]]) put(sound(a), { city: k, place: -1, n: 1e9 });
    for (const p of placeStats) if (p.place >= 0) for (const n of [D.places[p.place][1], D.places[p.place][2]]) if (n) put(sound(n), p);
    return map;
  })();
  const w = s.trim().split(/\s+/).map((x) => (/^(ب|ل|ف)ال/.test(x) ? x.slice(1) : x)), found = [];
  for (let i = 0; i < w.length; i++) for (let n = Math.min(4, w.length - i); n; n--) {
    const phrase = w.slice(i, i + n).join(" ");
    if (n === 1 && (phrase.length < 3 || /^(for|sale|rent|with|under|the|and|beds?|حي|في|من|غرف|غرفه|اقل|الف|دور|ارض)$/.test(phrase))) continue;
    const hit = sounds.get(sound(phrase));
    if (hit) { found.push(hit); i += n - 1; break; }
  }
  const city = found.flat().find((h) => h.place < 0);
  const dist = found.filter((h) => !h.some((x) => x.place < 0)).flat().filter((h) => !city || h.city === city.city).sort((a, b) => b.n - a.n)[0];
  if (dist) Object.assign(out, { city: dist.city, place: dist.place });
  else if (city) out.city = city.city;
  // Nothing recognised: look for the words in project and site names instead.
  if (!out.purpose && !out.type && !out.city && !out.beds && !out.max) out.text = s.trim();
  return out;
}

/* ---------- map ---------- */
let map, ready = false, moving = false, gl;
const points = () => ({ type: "FeatureCollection", features: hits.map((r) => ({ type: "Feature", geometry: { type: "Point", coordinates: [r[C.lng], r[C.lat]] }, properties: { id: r[C.id], p: r[C.price] ? short(r[C.price]) : L("Ask", "اسأل") } })) });
function drawMap(fit) {
  if (!ready) return;
  map.getSource("homes").setData(points());
  if (fit && !hits.length && q.city) { moving = true; map.jumpTo({ center: [D.cities[q.city][3], D.cities[q.city][2]], zoom: 10 }); }
  if (!fit || box || !hits.length) return;
  const xs = hits.map((r) => r[C.lng]).sort((a, b) => a - b), ys = hits.map((r) => r[C.lat]).sort((a, b) => a - b), pos = (a, f) => a[Math.floor((a.length - 1) * f)], trim = hits.length > 40 ? 0.02 : 0;
  moving = true;
  map.fitBounds([[pos(xs, trim), pos(ys, trim)], [pos(xs, 1 - trim), pos(ys, 1 - trim)]], { padding: 56, maxZoom: 14, duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500 });
}
function pill(fill, edge) {
  const c = document.createElement("canvas"), k = 2, x = c.getContext("2d");
  c.width = 44 * k; c.height = 32 * k; x.scale(k, k);
  x.shadowColor = "rgba(25,27,51,.35)"; x.shadowBlur = 4; x.shadowOffsetY = 1;
  x.beginPath(); x.roundRect(4, 3, 36, 24, 12); x.fillStyle = fill; x.fill(); x.shadowColor = "transparent"; x.lineWidth = 1; x.strokeStyle = edge; x.stroke();
  return [x.getImageData(0, 0, 44 * k, 32 * k), { pixelRatio: k, stretchX: [[36, 52]], stretchY: [[26, 34]], content: [24, 12, 64, 48] }];
}
let loading;
const loadGl = () => (loading ??= (async () => {
  document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css", crossOrigin: "anonymous", integrity: "sha256-V2sIX92Uh6ZaGSFTKMHghsB85b9toJtmazgG09AI2uk=" }));
  await new Promise((ok, no) => document.head.append(Object.assign(document.createElement("script"), { src: "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js", crossOrigin: "anonymous", integrity: "sha256-vpYzxNhw4m+zfxz+XFp3GBZnEUAD6hYgeseFDY2ordE=", onload: ok, onerror: no })));
  gl = window.maplibregl;
  gl.setRTLTextPlugin("https://unpkg.com/@mapbox/mapbox-gl-rtl-text@0.2.3/mapbox-gl-rtl-text.js", true);
})());
const STYLE = "https://tiles.openfreemap.org/styles/positron";
function speak(m) {      // place names in the reader's language
  for (const l of m.getStyle().layers) if (l.type === "symbol" && l.source !== "homes" && l.layout?.["text-field"] && JSON.stringify(l.layout["text-field"]).includes("name"))
    m.setLayoutProperty(l.id, "text-field", ["coalesce", ["get", lang === "ar" ? "name:ar" : "name:en"], ["get", "name"]]);
}
async function startMap() {
  await loadGl();
  map = new gl.Map({ container: "map", style: STYLE, center: [45.2, 24], zoom: 4.6, attributionControl: { compact: true }, dragRotate: false });
  map.addControl(new gl.NavigationControl({ showCompass: false }), "top-right");
  await map.once("style.load");
  speak(map);
  map.addImage("pill", ...pill("#ffffff", "#d5d7e3")); map.addImage("pill-on", ...pill("#1d2156", "#1d2156"));
  map.addSource("homes", { type: "geojson", data: points(), cluster: true, clusterRadius: 42, clusterMaxZoom: 13 });
  map.addLayer({ id: "groups", type: "circle", source: "homes", filter: ["has", "point_count"], paint: { "circle-color": "#1d2156", "circle-opacity": 0.92, "circle-stroke-color": "#ffffff", "circle-stroke-width": 2, "circle-radius": ["interpolate", ["linear"], ["get", "point_count"], 2, 14, 50, 20, 500, 28, 3000, 38] } });
  map.addLayer({ id: "counts", type: "symbol", source: "homes", filter: ["has", "point_count"], layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Bold"], "text-size": 13, "text-allow-overlap": true }, paint: { "text-color": "#ffffff" } });
  map.addLayer({ id: "homes", type: "symbol", source: "homes", filter: ["!", ["has", "point_count"]], layout: { "icon-image": "pill", "icon-text-fit": "both", "text-field": ["get", "p"], "text-font": ["Noto Sans Bold"], "text-size": 12.5, "icon-allow-overlap": true, "text-allow-overlap": true }, paint: { "text-color": "#191b33" } });
  map.on("click", "homes", (e) => openHome(e.features[0].properties.id));
  map.on("click", "groups", async (e) => {
    const f = e.features[0], z = await map.getSource("homes").getClusterExpansionZoom(f.properties.cluster_id);
    map.easeTo({ center: f.geometry.coordinates, zoom: Math.min(z + 0.3, 16) });
  });
  for (const l of ["homes", "groups"]) { map.on("mouseenter", l, () => { map.getCanvas().style.cursor = "pointer"; }); map.on("mouseleave", l, () => { map.getCanvas().style.cursor = ""; }); }
  map.on("mousemove", "homes", (e) => lightCard(e.features[0].properties.id)); map.on("mouseleave", "homes", () => lightCard(null));
  map.on("moveend", (e) => {
    if (moving) { moving = false; return; }
    if (!e.originalEvent && !e.byHand && map.getZoom() < 6) return;
    const b = map.getBounds();
    box = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
    run({ map: false });
  });
  ready = true;
  drawMap(true);
}
function light(id) {
  if (!ready) return;
  const on = ["==", ["get", "id"], id || ""];
  map.setLayoutProperty("homes", "icon-image", ["case", on, "pill-on", "pill"]); map.setPaintProperty("homes", "text-color", ["case", on, "#ffffff", "#191b33"]);
}
function lightCard(id) { document.querySelector(".card.on")?.classList.remove("on"); if (id) $(`.card[data-id="${id}"]`)?.classList.add("on"); }

/* ---------- one home ---------- */
let small2, wasAt = 0;
const when = (d) => new Date(d).toLocaleDateString(lang === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
function verdict(r, f = fair(r)) {
  if (!f) return "";
  const word = { low: L("Low price for the area", "سعر منخفض في المنطقة"), mid: L("Usual price for the area", "سعر معتاد في المنطقة"), high: L("High price for the area", "سعر مرتفع في المنطقة") }[f.level];
  return `<span class="verdict ${f.level}">${word}</span>`;
}
function priceCheck(r) {
  const f = fair(r), b = benchmark(r), p = r[C.place], key = p >= 0 && M.sales[`${r[C.city]}|${D.places[p][1]}`] ? D.places[p][1] : "", deal = r[C.purpose] === "sale" && r[C.kind] === "unit" && M.sales[`${r[C.city]}|${key}`], yr = r[C.purpose] === "rent" ? L(" a year", " سنوياً") : "";
  if (!f && !b && !deal) return "";
  let out = "";
  if (f) {
    const y = yearly(r), pos = y <= f.lo ? 27 * Math.max(0.12, (y / f.lo - 0.35) / 0.65) : y <= f.hi ? 27 + (46 * (y - f.lo)) / (f.hi - f.lo || 1) : 73 + 27 * Math.min(0.9, (y / f.hi - 1) / 1.2);
    out += `<p>${L(`Similar ${typeName(r[C.type], 1).toLowerCase()} of this size in ${esc(f.where)} usually cost <strong>${money(round2(f.lo))} to ${money(round2(f.hi))}${yr}</strong>.`, `${typeName(r[C.type], 1)} بهذه المساحة في ${esc(f.where)} سعرها المعتاد <strong>من ${money(round2(f.lo))} إلى ${money(round2(f.hi))}${yr}</strong>.`)}</p>
      <div class="meter" role="img" aria-label="${L("Price compared with similar homes", "السعر مقارنة بعقارات مشابهة")}"><b style="left:${Math.max(9, Math.min(91, pos))}%" dir="auto">${sar(y)}</b><span style="left:27%">${short(round2(f.lo))}</span><span style="left:73%">${short(round2(f.hi))}</span></div>
      <small>${L(`Worked out per square metre from ${nf(f.n)} similar homes on Dira. It doesn't know the condition or the finish.`, `محسوب للمتر المربع من ${nf(f.n)} عقاراً مشابهاً في ديرة، ولا يشمل حالة العقار أو التشطيب.`)}</small>`;
  }
  if (b) out += `<p style="margin-top:16px">${L(`Registered rental contracts for ${typeName(r[C.type], 1).toLowerCase()} in ${esc(b.where)} average <strong>${sar(b.avg)}${b.perM ? " per m²" : ""} a year</strong>. This one is ${sar(b.mine)}${b.perM ? " per m²" : ""}.`, `متوسط عقود ${typeName(r[C.type], 1)} المسجلة في ${esc(b.where)} هو <strong>${sar(b.avg)}${b.perM ? " للمتر" : ""} سنوياً</strong>، وهذا العقار ${sar(b.mine)}${b.perM ? " للمتر" : ""}.`)}</p><small>${L(`From ${nf(b.n)} contracts, ${M.rentPeriod.join(" and ")}. Real Estate General Authority, KSA Open Data License.`, `من ${nf(b.n)} عقد، ${M.rentPeriod.join(" و")}. الهيئة العامة للعقار، رخصة البيانات المفتوحة.`)}</small>`;
  else if (deal) out += `<p style="margin-top:16px">${L(`Homes and land registered as sold in ${esc(key ? districtName(p) : cityName(r[C.city]))} had a median of <strong>${sar(deal[0])} per m²</strong>${r[C.area] && r[C.price] ? `. This one is ${sar(r[C.price] / r[C.area])}` : ""}.`, `وسيط الصفقات المسجلة في ${esc(key ? districtName(p) : cityName(r[C.city]))} هو <strong>${sar(deal[0])} للمتر</strong>${r[C.area] && r[C.price] ? `، وهذا العقار ${sar(r[C.price] / r[C.area])}` : ""}.`)}</p><small>${L(`From ${nf(deal[1])} sales, ${M.salesPeriod.join(" to ")}. Ministry of Justice, KSA Open Data License.`, `من ${nf(deal[1])} صفقة، ${M.salesPeriod.join(" إلى ")}. وزارة العدل، رخصة البيانات المفتوحة.`)}</small>`;
  return `<section class="part"><h2>${L("Is it a fair price?", "هل السعر مناسب؟")}</h2>${out}</section>`;
}
function openHome(id, push = true) {
  const r = byId.get(id), el = $("#home");
  if (!r) return;
  const pics = album(r), x = MORE[id] || {}, n = Math.min(5, pics.length), y = yearly(r), side = { n: L("North", "شمال"), s: L("South", "جنوب"), e: L("East", "شرق"), w: L("West", "غرب") };
  const key = [[L("Bedrooms", "غرف النوم"), r[C.beds]], [L("Bathrooms", "دورات المياه"), r[C.baths]], [L("Area", "المساحة"), r[C.area] && `${nf(r[C.area])} ${L("m²", "م²")}`], [L("Per m²", "سعر المتر"), y && r[C.area] && r[C.kind] === "unit" && sar(y / r[C.area])]].filter((f) => f[1]);
  const facts = [[L("Type", "النوع"), cap(typeName(r[C.type] || "project"))], [L("Building age", "عمر العقار"), x.a === 0 ? L("New", "جديد") : x.a && L(`${x.a} years`, `${x.a} سنة`)], [L("Facing", "الواجهة"), side[x.f]], [L("Street width", "عرض الشارع"), x.s && `${x.s} ${L("m", "م")}`], [L("Matching units", "وحدات متطابقة"), r[C.units] > 1 && r[C.units]],
    [L("Ad licence (REGA)", "رخصة الإعلان (الهيئة العامة للعقار)"), r[C.licence]], [L("Listed", "تاريخ الإعلان"), r[C.date] && when(r[C.date])], [L("First seen on Dira", "أول ظهور في ديرة"), when(r[C.first] * 1e3)]].filter((f) => f[1]);
  const far = (o) => (o[C.lat] - r[C.lat]) ** 2 + ((o[C.lng] - r[C.lng]) * 0.9) ** 2, like = rows.filter((o) => o !== r && o[C.city] === r[C.city] && o[C.purpose] === r[C.purpose] && o[C.type] === r[C.type] && o[C.price] && (!y || Math.abs(yearly(o) / y - 1) < 0.35)).sort((a, b) => !a[C.photo] - !b[C.photo] || far(a) - far(b)).slice(0, 4);
  const also = r[C.also] || [];
  el.innerHTML = `<div class="cap"><button type="button" data-back aria-label="${L("Back", "رجوع")}">${icon("back", "turn")}<span>${L("Back to homes", "رجوع للعقارات")}</span></button><div><button type="button" data-share>${icon("share")}<span>${L("Share", "مشاركة")}</span></button><button type="button" data-save="${id}" aria-pressed="${saved.has(id)}">${icon("heart")}<span>${L("Save", "حفظ")}</span></button></div></div>
  <div class="page"><div class="wall n${n}">${n ? pics.slice(0, 5).map((u, i) => `<button type="button" data-photo="${i}" aria-label="${L(`Photo ${i + 1}`, `صورة ${i + 1}`)}">${img(r, u, i ? 640 : 1200).replace('loading="lazy"', "")}</button>`).join("") + (pics.length > 1 ? `<button type="button" class="outline all" data-photo="0">${L(`All ${pics.length} photos`, `كل الصور (${pics.length})`)}</button>` : "") : nopic(r)}</div>
  <div class="cols"><div><div class="lead"><h1>${esc(nameOf(r))}</h1><div class="spot">${esc(whereText(r))}</div></div>
    ${key.length ? `<dl class="key">${key.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""}
    ${x.h?.length ? `<section class="part"><h2>${L("What it has", "المميزات")}</h2><ul class="offers">${x.h.map((k) => `<li>${icon("check")}${HAS[k][lang === "ar" ? 1 : 0]}</li>`).join("")}</ul></section>` : ""}
    ${priceCheck(r)}
    <section class="part"><h2>${L("Where it is", "الموقع")}</h2><div id="near" class="near"></div><small>${r[C.approx] ? L(r[C.approx] === 1 ? `Somewhere in ${esc(districtName(r[C.place]))}. The ad doesn't give the exact spot.` : "The ad only names the city.", r[C.approx] === 1 ? `ضمن حي ${esc(districtName(r[C.place]))}. الإعلان لا يحدد الموقع بدقة.` : "الإعلان يذكر المدينة فقط.") : L("Location given in the ad.", "الموقع كما ورد في الإعلان.")}</small></section>
    <section class="part"><h2>${L("Details", "التفاصيل")}</h2><dl class="facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>${r[C.kind] === "project" ? `<small>${L("This is a whole project. Ask the developer which homes are still available.", "هذا مشروع كامل. اسأل المطور عن الوحدات المتبقية.")}</small>` : ""}</section></div>
  <aside class="offer">${cost(r)}${verdict(r)}${r[C.odd] ? `<span class="verdict high">${L("Unusual price, check it with the advertiser", "سعر غير معتاد، تأكد من المعلن")}</span>` : ""}<a class="solid" href="${esc(safeUrl(r[C.url]))}" target="_blank" rel="noopener noreferrer">${L(`Contact ${esc(srcName(r[C.src]))}`, `تواصل مع ${esc(srcName(r[C.src]))}`)}</a><p>${L("Opens the advertiser's own ad, where you can call or message them.", "يفتح إعلان المعلن، ومنه يمكنك الاتصال أو المراسلة.")}</p>${also.length ? `<ul>${also.map(([s, u]) => `<li><a href="${esc(safeUrl(u))}" target="_blank" rel="noopener noreferrer"><span>${L("Also on", "وأيضاً على")} ${esc(srcName(s))}</span>${icon("next", "turn")}</a></li>`).join("")}</ul>` : ""}</aside></div>
  ${like.length ? `<section class="part" style="border:0"><h2>${L("Similar homes nearby", "عقارات مشابهة قريبة")}</h2><div class="like">${like.map(card).join("")}</div></section>` : ""}</div>`;
  if (!el.open) { wasAt = scrollY; el.showModal(); }
  el.scrollTop = 0; el.focus();
  if (push) history.pushState({ home: 1 }, "", `#${id}`);
  document.title = `${nameOf(r)}${comma()}${whereText(r)} | ${L("Dira", "ديرة")}`;
  nearMap(r);
}
async function nearMap(r) {
  try {
    await loadGl();
    if (!$("#near")) return;
    small2?.remove();
    small2 = new gl.Map({ container: "near", style: STYLE, center: [r[C.lng], r[C.lat]], zoom: r[C.approx] === 2 ? 9 : r[C.approx] ? 13 : 14.5, attributionControl: { compact: true }, cooperativeGestures: true, dragRotate: false });
    small2.addControl(new gl.NavigationControl({ showCompass: false }), "top-right");
    const m = small2;
    await m.once("style.load"); speak(m);
    m.addSource("spot", { type: "geojson", data: { type: "Point", coordinates: [r[C.lng], r[C.lat]] } });
    m.addLayer({ id: "area", type: "circle", source: "spot", paint: { "circle-radius": r[C.approx] ? 74 : 26, "circle-color": "#1d2156", "circle-opacity": 0.13, "circle-stroke-color": "#1d2156", "circle-stroke-width": 1.5, "circle-stroke-opacity": 0.5 } });
    if (!r[C.approx]) m.addLayer({ id: "dot", type: "circle", source: "spot", paint: { "circle-radius": 8, "circle-color": "#1d2156", "circle-stroke-color": "#fff", "circle-stroke-width": 3 } });
  } catch { $("#near")?.remove(); }
}
function shut() { $("#home").close(); small2?.remove(); small2 = null; $("#home").innerHTML = ""; drawHead(); }
function closeHome() { if (history.state?.home) history.back(); else { history.replaceState(null, "", location.pathname + location.search); shut(); } }
function openReel(i) {
  const r = byId.get(location.hash.slice(1));
  if (!r) return;
  $("#home").insertAdjacentHTML("beforeend", `<div class="reel"><button type="button" class="x" data-endreel aria-label="${L("Close photos", "إغلاق الصور")}">${icon("close")}</button>${album(r).map((u) => img(r, u, 1400)).join("")}</div>`);
  $(".reel").children[i + 1]?.scrollIntoView({ block: "center" }); $(".reel .x").focus();
}

/* ---------- the same search on the sites that keep their listings to themselves ---------- */
const PF = {   // Property Finder's own address names, by city: [region, city name, districts]
  riyadh: ["ar-riyadh", "riyadh", "al-andalus al-dhubbat al-falah al-hamra al-izdihar al-janadriyah al-mahdiyah al-malaz al-manar al-marwah al-masif al-mathar al-mughrazat al-murabba al-mutamarat al-nadwah al-olaya al-raed al-sahafah al-wadi al-wizarat al-yarmuk an-nada an-nafl an-nahdah ar-rabie ar-rimal as-safa as-sulaymaniyah at-taawun badr dhahrat-laban hittin irqah ishbiliyah jareer king-abdulaziz king-fahd king-faisal laban riyadh-al-aqiq riyadh-al-arid riyadh-al-khalij riyadh-al-malqa riyadh-al-muhammadiyah riyadh-al-munisiyah riyadh-al-nakhil riyadh-al-qirawan riyadh-al-quds riyadh-al-yasmin riyadh-an-narjis riyadh-ar-rawdah riyadh-qurtubah tuwaiq uqaz"],
  jeddah: ["makkah-al-mukarramah", "jeddah", "jeddah-as-salamah jeddah-ar-rawdah jeddah-al-faisaliyah jeddah-an-nahdah jeddah-al-hamra jeddah-an-nuzhah as-safa jeddah-al-marwah jeddah-az-zahra al-sawari"],
  dammam: ["eastern", "ad-dammam"], khobar: ["eastern", "al-khubar"], dhahran: ["eastern", "dhahran"], ahsa: ["eastern", "al-ahsa"],
  makkah: ["makkah-al-mukarramah"], taif: ["makkah-al-mukarramah"], madinah: ["al-madinah-al-munawwarah"], yanbu: ["al-madinah-al-munawwarah"], jubail: ["eastern"], qatif: ["eastern"], diriyah: ["ar-riyadh"], kharj: ["ar-riyadh"],
};
// The city names Bayut and Wasalt use in their own addresses. A city missing here opens their nationwide page, never a dead one.
const BAYUT = { riyadh: "riyadh", jeddah: "jeddah", khobar: "al-khobar", dammam: "dammam", makkah: "makkah", madinah: "madina", buraydah: "buraydah-al-qassim-region", jazan: "jazan", abha: "abha", unaizah: "unayzah", taif: "taif", "khamis-mushait": "khamis-mushait",
  hail: "hail", kharj: "al-kharj-riyadh-region", ahsa: "al-ahsa", "hafar-al-batin": "hafar-al-batin", diriyah: "al-diriyah", kaec: "king-abdullah-economic-city", muzahmiyya: "al-muzahimiyah-riyadh-region", tabuk: "tabuk", baha: "al-bahah", qatif: "al-qatif",
  qunfudhah: "al-qunfidhah", majmaah: "al-majmaah-riyadh-region", dhahran: "dhahran", arar: "arar-northern-borders-region", jubail: "al-jubail", khafji: "khafji", najran: "najran", rabigh: "rabigh", zulfi: "al-zulfi", bisha: "bishah", sakaka: "sakaka", rass: "al-rass",
  "ras-tanura": "ras-tanura", alula: "al-ula-al-madinah-region" };
const WASALT = { riyadh: "riyadh", jeddah: "jeddah", dammam: "dammam", madinah: "madinah", makkah: "makkah", abha: "abha", taif: "taif", khobar: "al-khobar", buraydah: "buraidah", "khamis-mushait": "khamis-mushayt", ahsa: "al-ahsa", kharj: "al-kharj" };
function others() {
  const rent = q.purpose !== "sale", c = q.city && D.cities[q.city], en = c ? q.city : "", plural = { apartment: "apartments", villa: "villas" }[q.type];
  const e = (s) => s.split("/").map(encodeURIComponent).join("/"), query = (o) => { const s = Object.entries(o).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join("&"); return s && `?${s}`; };
  const ar = { apartment: "شقق", villa: "فلل", land: "أراضي", building: "عمائر", office: "مكاتب", shop: "محلات", chalet: "استراحات", farm: "مزارع" }[q.type], beds = plural && q.beds ? [1, 2, 3, 4, 5, 6, 7].filter((n) => n >= q.beds) : [];
  const dealCity = en === "abha" ? "" : { ahsa: "الاحساء", "ras-tanura": "راس_تنورة" }[en] || (c ? c[0].replace(/ /g, "_") : ""), dealType = { apartment: "شقق_وغرف", villa: "فلل_وقصور", floor: "دور", land: "أراضي", building: "عمائر_وأبراج", shop: "محلات_ومعارض", farm: "مزارع_و_أحواش", chalet: "شاليهات_واستراحات" }[q.type];
  const harajCity = { riyadh: "الرياض", jeddah: "جده", makkah: "مكه", madinah: "المدينة", abha: "ابها" }[en] || (PF[en]?.[0] === "eastern" ? "الشرقيه" : ""), harajType = { apartment: ["شقق للايجار", "شقق للبيع"], villa: ["فلل للايجار", "فلل للبيع"], floor: ["ادوار للايجار", "دور للبيع"], land: ["اراضي للبيع", "اراضي للبيع"], building: ["عماره للايجار", "عمارة للبيع"] }[q.type]?.[rent ? 0 : 1];
  const [region, town, names] = PF[en] || [], pfType = plural || (q.type === "land" && !rent && region ? "land" : "properties"), district = q.type === "apartment" && q.place >= 0 && names?.split(" ").find((n) => sound(n.replace(`${town}-`, "").replace(/-/g, " ")) === sound(D.places[q.place][2] || ""));
  const url = {
    aqar: "https://sa.aqar.fm/" + e(`${ar ? `${ar}${rent ? "-للإيجار" : "-للبيع"}` : "عقارات"}${c ? `/${c[0].replace(/ /g, "-")}` : ""}`),
    bayut: `https://www.bayut.sa/en/${rent ? "to-rent" : "for-sale"}/${plural || "properties"}/${BAYUT[en] || "ksa"}/${query({ beds_in: beds.join(","), price_max: q.max })}`,
    wasalt: `https://wasalt.sa/en/${plural || "properties"}-for-${rent ? "rent" : "sale"}-in-${WASALT[en] || "saudi-arabia"}`,
    haraj: "https://haraj.com.sa/tags/" + encodeURIComponent(`${harajCity ? `${harajCity}_` : ""}${harajType || "حراج العقار"}`),
    "property-finder": `https://www.propertyfinder.sa/en/${rent ? "rent" : "buy"}/${region ? `${region}/` : ""}${pfType}-for-${rent ? "rent" : "sale"}${district || town ? `-${district || town}` : ""}.html${query({ "bdr[]": beds.join("&bdr[]="), pt: q.max })}`,
    deal: "https://dealapp.sa/ar/" + e(`السوق/الاعلانات/${dealCity || "عقارات_المملكة"}/${dealType || "جميع_العقارات"}/${{ rent: "للإيجار", sale: "للبيع" }[q.purpose] || "بيع_و_إيجار"}`) + query({ maxPrice: q.max }),
    sakani: "https://sakani.sa/",
  };
  return Object.entries(url).map(([id, u]) => ({ url: u, name: srcName(S.findIndex((s) => s.id === id)) }));
}

/* ---------- filter page and sources ---------- */
function openPanel(title, body, foot = "") {
  const p = $("#panel");
  p.innerHTML = `<div class="cap"><h2>${title}</h2><button type="button" class="x" data-close aria-label="${L("Close", "إغلاق")}">${icon("close")}</button></div><div class="in">${body}</div>${foot && `<div class="foot">${foot}</div>`}`;
  if (!p.open) p.showModal();
}
function openFilters() {
  const s = [[L("Budget", "الميزانية"), "price"], ...(NOBEDS.includes(q.type) ? [] : [[L("Bedrooms, at least", "الغرف، على الأقل"), "beds"], [L("Bathrooms, at least", "دورات المياه، على الأقل"), "baths"]]), [L("Size", "المساحة"), "area"], [L("Must have", "يجب أن يحتوي على"), "has"], [L("Listed", "تاريخ الإعلان"), "fresh"], [L("Photos", "الصور"), "photos"]];
  openPanel(L("Filters", "التصفية"), s.map(([n, k]) => `<h3>${n}</h3>${part(k)}${k === "has" ? `<p style="color:var(--soft);font-size:13.5px">${L("Shows only homes whose ad says so.", "يعرض فقط ما يذكره الإعلان صراحة.")}</p>` : ""}`).join(""), `<button type="button" class="text" data-clearfilters>${L("Clear all", "مسح الكل")}</button><button type="button" class="solid count" data-close>${showWords()}</button>`);
}
function openSources() {
  const cell = (s) => (s.site ? `<a href="https://${esc(s.site)}" target="_blank" rel="noopener noreferrer">${esc((lang === "ar" && s.ar) || s.name)}</a>` : esc((lang === "ar" && s.ar) || s.name)), on = S.filter((s) => ["index", "facts"].includes(s.tier) && s.live).sort((a, b) => b.live - a.live), quiet = S.filter((s) => ["index", "facts"].includes(s.tier) && !s.live), shutOff = S.filter((s) => s.tier === "handoff"), none = S.filter((s) => s.tier === "none");
  const why = { copy: L("Its terms forbid copying its content", "شروطه تمنع نسخ محتواه"), draws: L("Its pages can't be read accurately", "صفحاته لا تُقرأ بدقة"), terms: L("Its terms forbid collecting its listings", "شروطه تمنع جمع إعلاناته"), blocks: L("It blocks other services", "يحجب الخدمات الأخرى") }, table = (t, list, f) => (list.length ? `<table class="srcs"><caption>${t} (${list.length})</caption>${list.map((s) => `<tr><td>${cell(s)}</td><td>${f(s)}</td></tr>`).join("")}</table>` : "");
  openPanel(L("Where the homes come from", "من أين تأتي العقارات"), `<p>${L("Dira reads what these sites publish for search engines, follows their rules, and links every home back to its advertiser. The same home on several sites is shown once.", "تقرأ ديرة ما تنشره هذه المواقع لمحركات البحث وتلتزم بقواعدها، وتربط كل عقار بمعلنه. والعقار المكرر في أكثر من موقع يظهر مرة واحدة.")}</p>
    ${table(L("On Dira now", "في ديرة الآن"), on, (s) => `${nf(s.live)} ${L(s.live === 1 ? "home" : "homes", "عقار")}`)}${table(L("Not included", "غير مشمولة"), shutOff, (s) => why[s.why] || "")}${table(L("Checked, no homes right now", "لا عقارات حالياً"), quiet, () => "")}${table(L("No official website found", "لم نجد موقعاً رسمياً"), none, () => "")}
    <p>${L("Run one of these sites and want something changed?", "تملك أحد هذه المواقع وتريد تعديلاً؟")} <a href="https://github.com/hmmansami/dira/issues/new" target="_blank" rel="noopener noreferrer">${L("Tell us here", "أخبرنا هنا")}</a>.</p><p style="color:var(--soft);font-size:13px">${L("Government prices: Ministry of Justice and Real Estate General Authority, KSA Open Data License. Map and district names: © OpenStreetMap contributors.", "الأسعار الحكومية: وزارة العدل والهيئة العامة للعقار، رخصة البيانات المفتوحة. الخريطة وأسماء الأحياء: © مساهمو OpenStreetMap.")}</p>`);
}

/* ---------- wiring ---------- */
const measure = () => document.documentElement.style.setProperty("--top", `${$(".top").offsetHeight}px`);
function toast(s) { const el = $("#toast"); el.textContent = s; el.classList.add("show"); setTimeout(() => el.classList.remove("show"), 1800); }
function toggleSave(id) {
  saved.has(id) ? saved.delete(id) : saved.add(id); store.set("saved", [...saved]);
  document.querySelectorAll(`[data-save="${id}"]`).forEach((b) => b.setAttribute("aria-pressed", saved.has(id)));
  if (savedOnly && !$("#home").open) run(); else $("#savedBtn").textContent = `${L("Saved", "المحفوظات")}${saved.size ? ` (${saved.size})` : ""}`;
}
function setLang(l) {
  lang = l; store.set("lang", l);
  document.documentElement.lang = l; document.documentElement.dir = l === "ar" ? "rtl" : "ltr";
  $("#brand").textContent = L("Dira", "ديرة"); $("#skip").textContent = L("Skip to homes", "انتقل إلى العقارات");
  $("#langBtn").textContent = l === "ar" ? "English" : "العربية"; $("#langBtn").lang = l === "ar" ? "en" : "ar";
  flipText(); run({ fit: false }); measure();
  if (ready) speak(map);
}
const flipText = () => { if ($("#flip")) $("#flip").textContent = document.body.classList.contains("map-on") ? L("Show list", "القائمة") : L("Map", "الخريطة"); };
function flip() {
  const open = document.body.classList.toggle("map-on");
  flipText();
  if (open) { if (!map) startMap().catch(() => toast(L("The map didn't load", "لم يتم تحميل الخريطة"))); else { map.resize(); drawMap(true); } }
}
function pressed(v) {
  let [k, x] = [v.slice(0, v.indexOf(":")), v.slice(v.indexOf(":") + 1)];
  const patch = {};
  if (k === "has") patch.has = q.has.includes(x) ? q.has.filter((h) => h !== x) : [...q.has, x];
  else if (k === "price") patch.min = patch.max = 0;
  else if (k === "area") patch.amin = patch.amax = 0;
  else patch[k] = ["beds", "baths", "fresh", "photos", "place"].includes(k) ? +x : x;
  if (k === "purpose" && x !== q.purpose) patch.min = patch.max = 0;       // a rent budget means nothing for a purchase
  if (k === "type") { if (q.type === x) patch.type = ""; if (NOBEDS.includes(patch.type)) patch.beds = patch.baths = 0; savedOnly = false; }
  set(patch, { map: k !== "sort", fit: k !== "sort" });
  if (["deal", "beds"].includes(popKind)) closePop();
}
document.addEventListener("click", (e) => {
  const el = e.target, on = (s) => el.closest(s), d = (k) => on(`[data-${k}]`)?.dataset[k];
  if (popKind && !on("#pop") && !on("[data-pop]")) closePop();
  if (d("save")) { e.preventDefault(); return toggleSave(d("save")); }
  if (d("step")) { const s = $(".strip", on(".pics")); return s.scrollBy({ left: +d("step") * s.clientWidth }); }
  if (d("pop")) return openPop(d("pop"), on("[data-pop]"));
  if (d("set") !== undefined) return pressed(d("set"));
  if (d("cheap") !== undefined) return set({ max: +d("cheap"), min: 0 });
  if (d("area")) return q.city ? set({ place: +d("area") }) : set({ city: d("area"), place: -1 });
  if (on("[data-areas]")) { areasOpen = !areasOpen; return drawInsight(); }
  if (on("[data-clear]")) { box = null; savedOnly = false; return set({ ...EMPTY }); }
  if (on("[data-clearfilters]")) return set({ beds: 0, baths: 0, min: 0, max: 0, amin: 0, amax: 0, has: [], fresh: 0, photos: 0 });
  if (on("[data-closepop]")) return closePop();
  if (on("[data-endreel]")) return $(".reel").remove();
  if (d("photo")) return openReel(+d("photo"));
  if (on("[data-back]")) return closeHome();
  if (on("[data-share]")) return void (navigator.share && small() ? navigator.share({ title: document.title, url: location.href }).catch(() => {}) : navigator.clipboard?.writeText(location.href).then(() => toast(L("Link copied", "تم نسخ الرابط"))));
  if (on("[data-close]") || el.id === "panel") return $("#panel").close();
  if (on(".card")) { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); return openHome(on(".card").dataset.id); }
  if (on("#places li")) return choose(+on("li").dataset.i);
  if (on("#areaBtn")) { box = null; return run(); }
  if (on("#filtersBtn")) return openFilters();
  if (on("#sourcesBtn")) return openSources();
  if (on("#savedBtn") && PORTALS) return void (location.href = "./?saved");
  if (on("#savedBtn")) { savedOnly = !savedOnly; box = null; scrollTo(0, 0); return run(); }
  if (on("#langBtn")) return setLang(lang === "ar" ? "en" : "ar");
  if (on("#flip")) flip();
});
let timer;
document.addEventListener("input", (e) => {
  const el = e.target, k = el.dataset.slide || el.dataset.num;
  if (el.id === "where") { pick = 0; return drawPlaces(); }
  if (!k) return;
  if (el.dataset.slide) {
    const s = scale(), v = +el.value, other = $(`[data-slide="${k === "min" ? "max" : "min"}"]`, el.parentNode);
    if (k === "min" ? v >= +other.value : v <= +other.value) el.value = k === "min" ? +other.value - 1 : +other.value + 1;
    q[k] = (k === "min" ? +el.value === 0 : +el.value === BINS) || !s ? 0 : round2(s.lo + ((s.hi - s.lo) * +el.value) / BINS);
  } else q[k] = +fold(el.value).replace(/[^\d.]/g, "") || 0;
  clearTimeout(timer); timer = setTimeout(run, el.dataset.slide ? 60 : 350);
});
document.addEventListener("change", (e) => { if (e.target.id === "sort" && e.target.value) set({ sort: e.target.value }, { map: false }); });
document.addEventListener("keydown", (e) => {
  if (e.target.id === "where") {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); pick = Math.max(0, Math.min(options.length - 1, pick + (e.key === "ArrowDown" ? 1 : -1))); drawPlaces(); }
    else if (e.key === "Enter") { e.preventDefault(); choose(pick); }
  }
  if (e.key === "Escape" && popKind) { const k = popKind; closePop(); $(`[data-pop="${k}"]`)?.focus(); }
  if (e.key === "/" && !/INPUT|SELECT/.test(document.activeElement.tagName) && !$("dialog[open]")) { e.preventDefault(); $("#search .seg").click(); }
});
$("#home").addEventListener("cancel", (e) => { e.preventDefault(); if ($(".reel")) $(".reel").remove(); else closeHome(); });
addEventListener("popstate", () => { const id = location.hash.slice(1); if (byId.has(id)) openHome(id, false); else if ($("#home").open) { shut(); scrollTo(0, wasAt); } });
$("#list").addEventListener("mouseover", (e) => light(e.target.closest(".card")?.dataset.id));
$("#list").addEventListener("mouseleave", () => light(null));
// A picture that no longer exists: try the next one, then say there is none.
document.addEventListener("error", (e) => {
  const im = e.target;
  if (im.tagName !== "IMG") return;
  if (im.dataset.full && im.src !== im.dataset.full && im.src.startsWith("https://wsrv.nl/")) { im.src = im.dataset.full; return; }
  const box2 = im.closest(".strip"), r = byId.get(im.closest("[data-id]")?.dataset.id || location.hash.slice(1));
  if (im.closest(".wall")) { const b = im.closest("button"); b.remove(); return; }
  im.remove();
  if (box2 && r && !box2.children.length) { const next = album(r).find((u) => u !== r[C.photo] && !(r.dead ??= new Set([r[C.photo]])).has(u)); if (next) { r.dead.add(next); box2.innerHTML = img(r, next); } else { box2.innerHTML = nopic(r); box2.parentNode.querySelectorAll(".dots, .step").forEach((x) => x.remove()); } }
}, true);
let wide = small();
addEventListener("resize", () => { measure(); if (wide !== small()) { wide = small(); closePop(); drawSearch(); if (!wide && !map && !PORTALS) startMap().catch(() => {}); } });

/* ---------- start ---------- */
const load = (f) => fetch(`data/${f}.json`).then((r) => { if (!r.ok) throw new Error(f); return r.json(); });
try {
  [D, M, S] = await Promise.all(["listings", "market", "sources"].map(load));
  D.cols.forEach((k, i) => { C[k] = i; });
  rows = D.rows;
  const n = new Map();
  for (const r of rows) {
    byId.set(r[C.id], r);
    for (const k of new Set([`${r[C.city]}|-1`, `${r[C.city]}|${r[C.place]}`])) n.set(k, (n.get(k) || 0) + 1);
  }
  placeStats = [...n].map(([k, v]) => { const [city, p] = k.split("|"); return { city, place: +p, n: v }; }).sort((a, b) => (a.place >= 0) - (b.place >= 0) || b.n - a.n);
  gatherComps();
  const u = new URLSearchParams(location.search), num = (k, m = 1e9) => Math.min(m, Math.max(0, parseInt(u.get(k)) || 0));
  q = { ...EMPTY, purpose: ["rent", "sale"].includes(u.get("purpose")) ? u.get("purpose") : "", type: Object.hasOwn(TYPE, u.get("type") || "") || u.get("type") === "project" ? u.get("type") : "", city: Object.hasOwn(D.cities, u.get("city") || "") ? u.get("city") : "",
    beds: num("beds", 7), baths: num("baths", 7), min: num("min"), max: num("max"), amin: num("amin"), amax: num("amax"), fresh: num("fresh", 365), photos: num("photos", 1), has: (u.get("has") || "").split(".").filter((k) => Object.hasOwn(HAS, k)), sort: ["cheap", "dear", "ppm", "big", "newest"].includes(u.get("sort")) ? u.get("sort") : "best" };
  savedOnly = u.has("saved") && !PORTALS;
  if (u.get("district")) q.place = D.places.findIndex((p) => p[0] === q.city && (p[1] === u.get("district") || p[2] === u.get("district")));
  moreReady = load("more").then((x) => { MORE = x; if (q.has.length) run({ map: true, fit: false }); else document.querySelectorAll("#list .card").forEach(dress); }).catch(() => {});
  setLang(["en", "ar"].includes(u.get("lang")) ? u.get("lang") : lang === "ar" ? "ar" : "en");
  if (location.hash.length > 1 && byId.has(location.hash.slice(1))) { const id = location.hash.slice(1); openHome(id, false); moreReady.then(() => $("#home").open && location.hash.slice(1) === id && openHome(id, false)); }
  if (!small() && !PORTALS) startMap().catch(() => { $("#map").innerHTML = ""; });
} catch (err) {
  console.error(err);
  $("#list").innerHTML = '<div class="empty"><h2>The homes did not load</h2><p>Check your connection and reload the page.</p></div>';
}
