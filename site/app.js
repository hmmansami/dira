// Dira: everything runs in the browser. No server and no tracking of its own. Only the Google part (portals.html) talks to Google.
// The id of a Google Programmable Search Engine that covers the portals (not a secret). Empty: that part stays off.
const GOOGLE = "b5cae85ef4bbe4b36";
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
const TYPE = {
  apartment: ["an apartment", "apartment", "شقة", "شقق"], villa: ["a villa", "villa", "فيلا", "فلل"],
  floor: ["a floor", "floor", "دور", "أدوار"], townhouse: ["a townhouse", "townhouse", "تاون هاوس", "تاون هاوس"],
  duplex: ["a duplex", "duplex", "دوبلكس", "دوبلكس"], studio: ["a studio", "studio", "استوديو", "استوديوهات"],
  penthouse: ["a penthouse", "penthouse", "بنتهاوس", "بنتهاوس"], room: ["a room", "room", "غرفة", "غرف"],
  land: ["land", "land", "أرض", "أراضي"], building: ["a building", "building", "عمارة", "عمائر"],
  office: ["an office", "office", "مكتب", "مكاتب"], shop: ["a shop", "shop", "محل", "محلات"],
  warehouse: ["a warehouse", "warehouse", "مستودع", "مستودعات"], farm: ["a farm", "farm", "مزرعة", "مزارع"],
  chalet: ["a chalet", "chalet", "استراحة", "استراحات"], hotel: ["a hotel", "hotel", "فندق", "فنادق"],
};
const T = {
  en: {
    brand: "Dira", skip: "Skip to results", sources: "Sources", saved: "Saved", sort: "Sort by", any: "anything", project: "a new project or compound",
    buy: "buy", rent: "rent", either: "rent or buy", anywhere: "Saudi Arabia", anyBeds: "any number of", anyPrice: "any price",
    say: "Or type it: 3 bed apartment in Al Malqa under 90k", place: "City or district", map: "Map", list: "List",
    newest: "newest", cheap: "lowest price", dear: "highest price", ppm: "lowest price per m²", big: "largest", deal: "furthest below average rent",
    results: (n) => `${n} ${n === "1" ? "place" : "places"}`, updated: (t) => `Updated ${t}`, area: "Only this map area, clear", isNew: "New",
    portals: "On the big sites, found by Google", askThere: "Price on their page", allSites: "All", portalsNone: "Google found no single home for this search there. Try another site.", allPortals: "Show all of these", fewer: "Show fewer", live: "Live here", beside: "Live beside", liveNav: "The same search on other sites", loading: (s) => `Loading ${s}'s own page`, newTab: "New tab", backMap: "Map",
    whole: "Their own live page", left: (l) => `Their own live page. Set the ${l} there`, front: "Their own front page", save: "Save", unsave: "Remove from saved", share: "Copy link", copied: "Link copied", noPrice: "Price not listed",
    year: "a year", month: "a month", day: "a day", from: "from ", beds: (n) => `${n} bed`, m2: "m²", on: "On", also: "also on", open: "Open on",
    below: (p, w) => `${p}% below average rent in ${w}`, above: (p, w) => `${p}% above average rent in ${w}`, around: (w) => `Around the average rent in ${w}`,
    none: "Nothing matches all of that", noneHelp: "Loosen one part of the sentence, or see what other sites have right now.", clear: "Clear the search",
    named: (s) => `Projects and sites named “${s}”`, unknown: (s) => `No place, type or project matches “${s}”. Try a city, a district or a price.`,
    noSaved: "Nothing saved yet", noSavedHelp: "Tap the bookmark on any listing to keep it here on this device.",
  },
  ar: {
    brand: "ديرة", skip: "انتقل إلى النتائج", sources: "المصادر", saved: "المحفوظات", sort: "الترتيب", any: "أي عقار", project: "مشروع جديد أو مجمع",
    buy: "أشتري", rent: "أستأجر", either: "أستأجر أو أشتري", anywhere: "السعودية", anyBeds: "أي عدد", anyPrice: "أي سعر",
    say: "أو اكتبها: شقة ٣ غرف في الملقا أقل من ٩٠ ألف", place: "المدينة أو الحي", map: "الخريطة", list: "القائمة",
    newest: "الأحدث", cheap: "الأقل سعراً", dear: "الأعلى سعراً", ppm: "الأقل لسعر المتر", big: "الأكبر مساحة", deal: "الأقل عن متوسط الإيجار",
    results: (n) => `${n} عقار`, updated: (t) => `آخر تحديث ${t}`, area: "ضمن نطاق الخريطة فقط، إلغاء", isNew: "جديد",
    portals: "في المواقع الكبرى، عبر بحث Google", askThere: "السعر في صفحتهم", allSites: "الكل", portalsNone: "لم يجد Google عقاراً لهذا البحث هناك. جرّب موقعاً آخر.", allPortals: "عرض كل هذه النتائج", fewer: "عرض أقل", live: "مباشر هنا", beside: "مباشر بجانبك", liveNav: "البحث نفسه في مواقع أخرى", loading: (s) => `جارٍ فتح صفحة ${s}`, newTab: "تبويب جديد", backMap: "الخريطة",
    whole: "صفحتهم مباشرة", left: (l) => `صفحتهم مباشرة. حدد هناك: ${l}`, front: "صفحتهم الرئيسية", save: "حفظ", unsave: "إزالة من المحفوظات", share: "نسخ الرابط", copied: "تم نسخ الرابط", noPrice: "السعر غير مذكور",
    year: "سنوياً", month: "شهرياً", day: "يومياً", from: "من ", beds: (n) => `${n} غرف`, m2: "م²", on: "على", also: "وأيضاً على", open: "افتح في",
    below: (p, w) => `أقل بنسبة ${p}% من متوسط الإيجار في ${w}`, above: (p, w) => `أعلى بنسبة ${p}% من متوسط الإيجار في ${w}`, around: (w) => `قريب من متوسط الإيجار في ${w}`,
    none: "لا يوجد عقار يطابق كل ذلك", noneHelp: "خفّف أحد شروط الجملة، أو شاهد المتاح الآن في المواقع الأخرى.", clear: "مسح البحث",
    named: (s) => `مشاريع ومواقع باسم «${s}»`, unknown: (s) => `لا يوجد حي أو نوع أو مشروع باسم «${s}». جرّب مدينة أو حياً أو سعراً.`,
    noSaved: "لا توجد محفوظات بعد", noSavedHelp: "اضغط علامة الحفظ على أي إعلان ليبقى هنا على هذا الجهاز.",
  },
};
let lang = store.get("lang", (navigator.language || "").startsWith("ar") ? "ar" : "en");
const t = (k, ...a) => { const v = T[lang][k]; return typeof v === "function" ? v(...a) : v; };
const nf = (n, o) => new Intl.NumberFormat("en-US", o).format(n);
const sar = (n) => (lang === "ar" ? `${nf(n, { maximumFractionDigits: 0 })} ريال` : `SAR ${nf(n, { maximumFractionDigits: 0 })}`);
const short = (n) => (n >= 1e6 ? `${nf(n / 1e6, { maximumFractionDigits: 2 })}M` : n >= 1e3 ? `${nf(n / 1e3, { maximumFractionDigits: n < 1e4 ? 1 : 0 })}K` : nf(n));

/* ---------- data ---------- */
let D, M, S, C = {}, rows = [], byId = new Map(), placeStats = [];
const PER = { year: 1, month: 12, day: 365 };
const col = (r, k) => r[C[k]];
const yearly = (r) => (r[C.price] ? r[C.price] * (PER[r[C.period]] || 1) : null);
const cityName = (k) => D.cities[k][lang === "ar" ? 0 : 1];
const districtName = (i) => (i < 0 ? "" : (lang === "ar" ? D.places[i][1] || D.places[i][2] : (D.places[i][2] || D.places[i][1]).replace(/[`‘’']/g, "")));
const whereText = (r) => [districtName(r[C.place]), cityName(r[C.city])].filter(Boolean).join(lang === "ar" ? "، " : ", ");
const srcName = (i) => (lang === "ar" && S[i].ar) || S[i].name;
const typeName = (k) => (k ? TYPE[k][lang === "ar" ? 2 : 1] : "");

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

/* ---------- search state ---------- */
const EMPTY = { purpose: "", type: "", city: "", place: -1, beds: 0, max: 0, text: "", sort: "newest" };
let q = { ...EMPTY }, box = null, savedOnly = false, hits = [], shown = 0;
let saved = new Set(store.get("saved", []));
const lastVisit = store.get("visit", 0);

function filter() {
  const { purpose, type, city, place, beds, max, text } = q;
  const out = [];
  for (const r of rows) {
    if (savedOnly) { if (saved.has(r[C.id])) out.push(r); continue; }
    if (text && !(r.words ??= fold(`${r[C.name] || ""} ${S[r[C.src]].name} ${S[r[C.src]].ar || ""}`)).includes(text)) continue;
    if (purpose && r[C.purpose] !== purpose) continue;
    if (type && (type === "project" ? r[C.kind] !== "project" : r[C.type] !== type)) continue;
    if (city && r[C.city] !== city) continue;
    if (place >= 0 && r[C.place] !== place) continue;
    if (beds && !(r[C.beds] >= beds)) continue;
    if (max) { const y = yearly(r); if (!y || y > max) continue; }
    if (box && !(r[C.lng] >= box[0] && r[C.lat] >= box[1] && r[C.lng] <= box[2] && r[C.lat] <= box[3])) continue;
    out.push(r);
  }
  const by = {
    cheap: (r) => yearly(r) ?? Infinity, dear: (r) => -(yearly(r) ?? -Infinity), big: (r) => -(r[C.area] ?? 0),
    ppm: (r) => (r[C.price] && r[C.area] && r[C.kind] === "unit" ? yearly(r) / r[C.area] : Infinity),
    deal: (r) => (r.bench ??= benchmark(r) ?? 0, r.bench.local ? r.bench.pct : Infinity),
  }[q.sort];
  if (by) {
    const keys = new Map(out.map((r) => [r, by(r) + (r[C.odd] ? 1e15 : 0)]));
    out.sort((a, b) => (keys.get(a) > keys.get(b)) - (keys.get(a) < keys.get(b)));
  }
  return out;
}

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

/* ---------- the sentence ---------- */
const STEPS = { rent: [15e3, 2e4, 3e4, 4e4, 5e4, 6e4, 8e4, 1e5, 15e4, 2e5, 3e5, 5e5], sale: [3e5, 5e5, 7e5, 85e4, 1e6, 12e5, 15e5, 2e6, 3e6, 5e6, 1e7, 2e7] };
function blank(name, label, options, value) {
  const now = options.find((o) => o[0] === String(value)) || options[0];
  return `<span class="blank${now === options[0] ? " any" : ""}">${esc(now[1])}<select data-k="${name}" aria-label="${esc(label)}">${options
    .map((o) => `<option value="${esc(o[0])}"${o === now ? " selected" : ""}>${esc(o[2] || o[1])}</option>`).join("")}</select></span>`;
}
function drawSentence() {
  const ar = lang === "ar", have = new Set(rows.map((r) => r[C.type]));
  const purpose = blank("purpose", ar ? "شراء أو إيجار" : "Rent or buy", [["", t("either")], ["rent", t("rent")], ["sale", t("buy")]], q.purpose);
  const type = blank("type", ar ? "نوع العقار" : "Property type", [["", t("any")], ["project", t("project")],
    ...Object.keys(TYPE).filter((k) => have.has(k)).map((k) => [k, TYPE[k][ar ? 2 : 0], TYPE[k][ar ? 3 : 1]])], q.type);
  const beds = blank("beds", ar ? "أقل عدد غرف" : "Minimum bedrooms", [["0", t("anyBeds")], ...[1, 2, 3, 4, 5, 6, 7].map((n) => [String(n), ar ? `${n} أو أكثر` : `${n}+`])], q.beds);
  const steps = [...new Set([...STEPS[q.purpose === "rent" ? "rent" : "sale"], ...(q.purpose ? [] : STEPS.rent), q.max].filter(Boolean))].sort((a, b) => a - b);
  const max = blank("max", ar ? "أعلى سعر" : "Highest price", [["0", t("anyPrice")], ...steps.map((n) => [String(n), ar ? `${nf(n)} ريال` : `SAR ${nf(n)}`])], q.max);
  const label = q.place >= 0 ? `${districtName(q.place)}${ar ? "، " : ", "}${cityName(q.city)}` : q.city ? cityName(q.city) : t("anywhere");
  const place = `<button type="button" id="placeBtn" class="blank${q.city ? "" : " any"}" aria-haspopup="listbox">${esc(label)}</button>`;
  const noBeds = ["land", "warehouse", "shop", "office", "farm", "building"].includes(q.type);
  $("#sentence").innerHTML = ar
    ? `أبغى ${purpose} ${type} في ${place}${noBeds ? "" : ` بعدد غرف ${beds}`} وبسعر حتى ${max}${q.purpose === "rent" && q.max ? " سنوياً" : ""}`
    : `I want to ${purpose} ${type} in ${place}${noBeds ? "" : ` with ${beds} bedrooms`} for up to ${max}${q.purpose === "rent" && q.max ? " a year" : ""}`;
}

/* ---------- drawing results ---------- */
const HUE = { land: "#c9d8b8", farm: "#c9d8b8", villa: "#ffd97a", building: "#c4c9ea", office: "#c4c9ea", shop: "#f3c4b4", warehouse: "#d5d8e4" };
const tile = (r) => `<svg class="tile" viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="160" height="120" fill="${HUE[r[C.type]] || "#bfe0d8"}"/><path fill="#1d2156" opacity=".85" d="M48 84l16-28 16 28zM80 84l16-28 16 28zM64 52l16-28 16 28z"/></svg>`;
const photo = (r) => (r[C.photo] ? `<img src="${esc(safeUrl(r[C.photo]))}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : tile(r));
const MARK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-5-6 5z" stroke-linejoin="round"/></svg>';

function priceText(r) {
  if (!r[C.price]) return esc(t("noPrice"));
  const n = nf(r[C.price]), per = r[C.purpose] === "rent" ? ` <span>${t(r[C.period] || "year")}</span>` : "";
  return `${r[C.kind] === "project" ? `<span>${t("from")}</span>` : ""}${lang === "ar" ? `${n} ريال` : `SAR ${n}`}${per}`;
}
function whatText(r) {
  const ar = lang === "ar", ty = typeName(r[C.type]);
  if (r[C.name]) return r[C.name];
  const act = r[C.purpose] === "rent" ? (ar ? "للإيجار" : "for rent") : (ar ? "للبيع" : "for sale");
  const bits = ar ? [`${ty} ${act}`, r[C.beds] && t("beds", r[C.beds])] : [`${r[C.beds] ? `${t("beds", r[C.beds])} ` : ""}${ty} ${act}`];
  if (r[C.area]) bits.push(`${nf(r[C.area], { maximumFractionDigits: 0 })}\u00a0${t("m2")}`);
  const s = bits.filter(Boolean).join(ar ? "، " : ", ");
  return s[0].toUpperCase() + s.slice(1);
}
function versus(r) {
  const b = (r.bench ??= benchmark(r) ?? 0);
  if (!b?.local) return "";       // a whole-city average says little about one district
  const [c, s] = b.pct <= -5 ? ["low", t("below", -b.pct, b.where)] : b.pct >= 5 ? ["high", t("above", b.pct, b.where)] : ["mid", t("around", b.where)];
  return `<div class="versus ${c}">${esc(s)}</div>`;
}
const fromText = (r) => `${t("on")} ${srcName(r[C.src])}${r[C.also] ? `${lang === "ar" ? "، " : ", "}${t("also")} ${r[C.also].map((a) => srcName(a[0])).join(", ")}` : ""}`;
const unitsText = (r) => (r[C.units] > 1 ? (lang === "ar" ? `، ${r[C.units]} وحدات متطابقة` : `, ${r[C.units]} matching units`) : "");
const isNew = (r) => lastVisit && r[C.first] > lastVisit;
const keepBtn = (id) => `<button type="button" class="keep" data-save="${id}" aria-pressed="${saved.has(id)}" aria-label="${esc(t(saved.has(id) ? "unsave" : "save"))}">${MARK}</button>`;
const rowHtml = (r) => `<article class="row" data-id="${r[C.id]}" tabindex="0" role="button">
  <div class="pic">${photo(r)}</div>
  <div><div class="price">${priceText(r)}${isNew(r) ? `<span class="new">${t("isNew")}</span>` : ""}</div>
  <div class="what">${esc(whatText(r))}</div><div class="where">${esc(whereText(r))}</div>${versus(r)}<div class="from">${esc(fromText(r) + unitsText(r))}</div></div>
  ${keepBtn(r[C.id])}</article>`;

const more = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) grow(); }, { rootMargin: "900px" });
function grow() {
  const next = hits.slice(shown, shown + 30);
  if (!next.length) return;
  shown += next.length;
  $("#more")?.remove();
  $("#list").insertAdjacentHTML("beforeend", next.map(rowHtml).join("") + (shown < hits.length ? '<div id="more" style="height:1px"></div>' : ""));
  if ($("#more")) more.observe($("#more"));
}
function ago(iso) {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso)) / 6e4)), f = new Intl.RelativeTimeFormat(lang === "ar" ? "ar-u-nu-latn" : "en", { numeric: "auto" });
  return m < 60 ? f.format(-m, "minute") : m < 2880 ? f.format(-Math.round(m / 60), "hour") : f.format(-Math.round(m / 1440), "day");
}
function run({ map = true, fit = true } = {}) {
  hits = filter();
  shown = 0;
  const list = $("#list");
  list.innerHTML = "";
  if (hits.length) grow();
  else {
    const s = savedOnly && !saved.size;
    list.innerHTML = `<div class="empty"><h2>${t(s ? "noSaved" : "none")}</h2><p>${t(s ? "noSavedHelp" : "noneHelp")}</p>${s ? "" : `<button type="button" id="clear">${t("clear")}</button> ${others().filter((h) => h.embed && h.exact).slice(0, 2).map((h) => `<button type="button" data-live="${h.id}">${esc(h.name)}</button>`).join(" ")}`}</div>`;
  }
  $("#count").innerHTML = `${t("results", nf(hits.length))}<small>${esc(t("updated", ago(D.at)))}</small>`;
  $("#heard").textContent = q.text ? t(hits.length ? "named" : "unknown", $("#say").value.trim()) : "";
  $("#areaBtn").hidden = !box;
  drawLive();
  askPortals();
  $("#savedBtn").textContent = `${t("saved")}${saved.size ? ` ${saved.size}` : ""}`;
  $("#savedBtn").setAttribute("aria-pressed", savedOnly);
  const p = new URLSearchParams();
  for (const k of ["purpose", "type", "city", "beds", "max"]) if (q[k]) p.set(k, q[k]);
  if (q.place >= 0) p.set("district", D.places[q.place][1] || D.places[q.place][2]);
  if (q.sort !== "newest") p.set("sort", q.sort);
  history.replaceState(null, "", `${location.pathname}${p.size ? `?${p}` : ""}${location.hash}`);
  if (map) drawMap(fit);
}
function set(patch, opt) { Object.assign(q, patch); drawSentence(); run(opt); }

/* ---------- map ---------- */
let map, ready = false, moving = false;
function features() {
  return { type: "FeatureCollection", features: hits.map((r) => ({ type: "Feature", geometry: { type: "Point", coordinates: [r[C.lng], r[C.lat]] },
    properties: { id: r[C.id], p: r[C.price] ? short(r[C.price]) : "•" } })) };
}
function drawMap(fit) {
  if (!ready) return;
  map.getSource("homes").setData(features());
  if (fit && !hits.length && q.city) { moving = true; map.jumpTo({ center: [D.cities[q.city][3], D.cities[q.city][2]], zoom: 10 }); }
  if (!fit || box || !hits.length) return;
  const xs = hits.map((r) => r[C.lng]).sort((a, b) => a - b), ys = hits.map((r) => r[C.lat]).sort((a, b) => a - b), at = (a, f) => a[Math.floor((a.length - 1) * f)];
  const trim = hits.length > 40 ? 0.02 : 0;
  moving = true;
  map.fitBounds([[at(xs, trim), at(ys, trim)], [at(xs, 1 - trim), at(ys, 1 - trim)]], { padding: 60, maxZoom: 14, duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500 });
}
function pill(fill) {
  const c = document.createElement("canvas"), k = 2, x = c.getContext("2d");
  c.width = 40 * k; c.height = 26 * k; x.scale(k, k);
  x.beginPath(); x.roundRect(1.5, 1.5, 37, 23, 7); x.fillStyle = fill; x.fill(); x.lineWidth = 2; x.strokeStyle = "#fff"; x.stroke();
  return [x.getImageData(0, 0, 40 * k, 26 * k), { pixelRatio: k, stretchX: [[20, 60]], stretchY: [[18, 34]], content: [14, 8, 66, 44] }];
}
async function startMap() {
  const css = Object.assign(document.createElement("link"), { rel: "stylesheet", href: "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css", crossOrigin: "anonymous", integrity: "sha256-V2sIX92Uh6ZaGSFTKMHghsB85b9toJtmazgG09AI2uk=" });
  document.head.append(css);
  await new Promise((ok, no) => document.head.append(Object.assign(document.createElement("script"), { src: "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js", crossOrigin: "anonymous", integrity: "sha256-vpYzxNhw4m+zfxz+XFp3GBZnEUAD6hYgeseFDY2ordE=", onload: ok, onerror: no })));
  const gl = window.maplibregl;
  gl.setRTLTextPlugin("https://unpkg.com/@mapbox/mapbox-gl-rtl-text@0.2.3/mapbox-gl-rtl-text.js", true);
  map = new gl.Map({ container: "map", style: "https://tiles.openfreemap.org/styles/positron", center: [45.2, 24], zoom: 4.6, attributionControl: { compact: true }, dragRotate: false });
  map.addControl(new gl.NavigationControl({ showCompass: false }), "top-right");
  await map.once("style.load");
  mapLang();
  map.addImage("pill", ...pill("#1d2156"));
  map.addImage("pill-on", ...pill("#b5371f"));
  map.addSource("homes", { type: "geojson", data: features(), cluster: true, clusterRadius: 46, clusterMaxZoom: 13 });
  map.addLayer({ id: "groups", type: "circle", source: "homes", filter: ["has", "point_count"], paint: { "circle-color": "#ffc72c", "circle-stroke-color": "#1d2156", "circle-stroke-width": 2, "circle-radius": ["interpolate", ["linear"], ["get", "point_count"], 2, 14, 50, 21, 500, 30, 3000, 40] } });
  map.addLayer({ id: "counts", type: "symbol", source: "homes", filter: ["has", "point_count"], layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Bold"], "text-size": 13, "text-allow-overlap": true }, paint: { "text-color": "#1d2156" } });
  map.addLayer({ id: "homes", type: "symbol", source: "homes", filter: ["!", ["has", "point_count"]], layout: { "icon-image": "pill", "icon-text-fit": "both", "text-field": ["get", "p"], "text-font": ["Noto Sans Bold"], "text-size": 12, "icon-allow-overlap": true, "text-allow-overlap": true }, paint: { "text-color": "#fff" } });
  map.on("click", "homes", (e) => openSheet(e.features[0].properties.id));
  map.on("click", "groups", async (e) => {
    const f = e.features[0], z = await map.getSource("homes").getClusterExpansionZoom(f.properties.cluster_id);
    map.easeTo({ center: f.geometry.coordinates, zoom: Math.min(z + 0.3, 16) });
  });
  for (const l of ["homes", "groups"]) { map.on("mouseenter", l, () => { map.getCanvas().style.cursor = "pointer"; }); map.on("mouseleave", l, () => { map.getCanvas().style.cursor = ""; }); }
  map.on("moveend", (e) => {
    if (moving) { moving = false; return; }
    if (!e.originalEvent && !e.byHand) { if (map.getZoom() < 6) return; }
    const b = map.getBounds();
    box = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
    run({ map: false });
  });
  ready = true;
  drawMap(true);
}
function mapLang() {
  if (!map?.getSource("homes") && !ready && !map?.style?.stylesheet) return;
  for (const l of map.getStyle().layers) if (l.type === "symbol" && l.source !== "homes" && l.layout?.["text-field"] && JSON.stringify(l.layout["text-field"]).includes("name"))
    map.setLayoutProperty(l.id, "text-field", ["coalesce", ["get", lang === "ar" ? "name:ar" : "name:en"], ["get", "name"]]);
}
function light(id) { if (ready) map.setLayoutProperty("homes", "icon-image", id ? ["case", ["==", ["get", "id"], id], "pill-on", "pill"] : "pill"); }

/* ---------- one listing ---------- */
function openSheet(id) {
  const r = byId.get(id);
  if (!r) return;
  const ar = lang === "ar", L = (en, a) => (ar ? a : en), b = (r.bench ??= benchmark(r) ?? 0);
  const facts = [
    [L("Type", "النوع"), typeName(r[C.type]).replace(/^./, (x) => x.toUpperCase())], [L("Bedrooms", "غرف النوم"), r[C.beds]], [L("Bathrooms", "دورات المياه"), r[C.baths]],
    [L("Area", "المساحة"), r[C.area] && `${nf(r[C.area])} ${t("m2")}`],
    [L("Per m²", "سعر المتر"), r[C.price] && r[C.area] && r[C.kind] === "unit" && `${sar(yearly(r) / r[C.area])}${r[C.purpose] === "rent" ? ` ${t("year")}` : ""}`],
    [L("Matching units", "وحدات متطابقة"), r[C.units] > 1 && r[C.units]],
    [L("REGA ad licence", "رخصة الإعلان"), r[C.licence]],
    [L("Map position", "الموقع على الخريطة"), r[C.approx] ? L(r[C.approx] === 1 ? "District centre, not the exact building" : "City only", r[C.approx] === 1 ? "وسط الحي، وليس موقع المبنى" : "المدينة فقط") : L("Given by the advertiser", "حدده المعلن")],
    [L("Ad date on the site", "تاريخ الإعلان في الموقع"), r[C.date] && new Date(r[C.date]).toLocaleDateString(ar ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric" })],
    [L("First seen here", "أول ظهور هنا"), new Date(r[C.first] * 1e3).toLocaleDateString(ar ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric" })],
  ].filter((f) => f[1]).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("");
  let gov = "";
  const p = r[C.place], sale = r[C.purpose] === "sale" && ((p >= 0 && M.sales[`${r[C.city]}|${D.places[p][1]}`]) || M.sales[`${r[C.city]}|`]);
  if (b) {
    const at = (v) => Math.max(6, Math.min(94, 50 + (v / b.avg - 1) * 50)), u = b.perM ? L(" per m²", " للمتر") : "";
    const gap = Math.abs(at(b.mine) - 50) < 1;
    gov = `<section class="gov"><h3>${L("Compared with registered rents", "مقارنة بالإيجارات المسجلة")}</h3>${versus(r)}
      <div class="scale" dir="ltr"><i style="left:50%"></i><b class="dn" dir="auto" style="left:50%">${L("Average", "المتوسط")} ${sar(b.avg)}${u}</b><i class="me" style="left:${gap ? 50 : at(b.mine)}%"></i><b class="up" dir="auto" style="left:${Math.max(24, Math.min(76, at(b.mine)))}%">${L("This one", "هذا العقار")} ${sar(b.mine)}${u}</b></div>
      <small>${L(`From ${nf(b.n)} registered ${typeName(r[C.type])} contracts in ${b.where}, ${M.rentPeriod.join(" and ")}. Real Estate General Authority rent indicators, KSA Open Data License.`, `من ${nf(b.n)} عقد ${typeName(r[C.type])} مسجل في ${b.where}، ${M.rentPeriod.join(" و")}. مؤشرات الإيجار، الهيئة العامة للعقار، رخصة البيانات المفتوحة.`)}</small></section>`;
  } else if (sale && r[C.kind] === "unit") {
    const w = p >= 0 && M.sales[`${r[C.city]}|${D.places[p][1]}`] ? districtName(p) : cityName(r[C.city]);
    gov = `<section class="gov"><h3>${L("What sold nearby", "ما بيع في المنطقة")}</h3><p>${L(`Registered residential sales in ${esc(w)} had a median of <strong>SAR ${nf(sale[0])} per m²</strong> across ${nf(sale[1])} deals.`, `وسيط الصفقات السكنية المسجلة في ${esc(w)} هو <strong>${nf(sale[0])} ريال للمتر</strong> من ${nf(sale[1])} صفقة.`)}${sale[2] != null && Math.abs(sale[2]) < 1 ? L(" That is about the same as the year before.", " وهو قريب من السنة السابقة.") : sale[2] != null ? L(` That is ${sale[2] >= 0 ? "up" : "down"} ${Math.abs(sale[2])}% on the year before.`, ` ${sale[2] >= 0 ? "بارتفاع" : "بانخفاض"} ${Math.abs(sale[2])}% عن السنة السابقة.`) : ""}</p>
      <small>${L(`Land, villas and flats are counted together, so use it as a guide to the area, not a valuation. Ministry of Justice, ${M.salesPeriod.join(" to ")}, KSA Open Data License.`, `تشمل الأراضي والفلل والشقق معاً، فهي مؤشر للمنطقة وليست تقييماً. وزارة العدل، ${M.salesPeriod.join(" إلى ")}، رخصة البيانات المفتوحة.`)}</small></section>`;
  }
  const dist = (x) => (x[C.lat] - r[C.lat]) ** 2 + ((x[C.lng] - r[C.lng]) * 0.9) ** 2, y = yearly(r);
  const near = rows.filter((x) => x !== r && x[C.city] === r[C.city] && x[C.purpose] === r[C.purpose] && x[C.type] === r[C.type] && (!y || !x[C.price] || Math.abs(yearly(x) / y - 1) < 0.35)).sort((a, z) => dist(a) - dist(z)).slice(0, 5);
  const links = [[r[C.src], r[C.url]], ...(r[C.also] || [])];
  const sheet = $("#sheet");
  sheet.innerHTML = `<button type="button" class="x" data-close aria-label="${L("Close", "إغلاق")}">×</button>
    ${r[C.photo] ? `<div class="hero">${photo(r)}</div>` : ""}<div class="inner"><h2>${priceText(r)}</h2><p class="lead">${esc(whatText(r))}</p><div class="where">${esc(whereText(r))}</div>
    <div class="acts">${links.map(([s, u], i) => `<a class="${i ? "ghost" : "solid"}" href="${esc(safeUrl(u))}" target="_blank" rel="noopener noreferrer">${esc(`${t("open")} ${srcName(s)}`)}</a>`).join("")}
    <button type="button" class="ghost" data-save="${id}" data-label="1">${t(saved.has(id) ? "unsave" : "save")}</button><button type="button" class="ghost" data-share>${t("share")}</button></div>
    ${gov}<dl class="facts">${facts}</dl>${r[C.odd] ? `<p class="high">${L("This price is far from similar listings in the city. Check it with the advertiser.", "هذا السعر بعيد عن الإعلانات المشابهة في المدينة. تأكد منه مع المعلن.")}</p>` : ""}
    ${r[C.kind] === "project" ? `<p class="where">${L("This is a whole project. Ask the developer which homes are still available.", "هذا مشروع كامل. اسأل المطور عن الوحدات المتبقية.")}</p>` : ""}
    ${near.length ? `<h3>${L("Similar and nearby", "مشابه وقريب")}</h3><ul class="near">${near.map((x) => `<li><button type="button" data-id="${x[C.id]}"><span>${esc(whatText(x))}<br><small class="where">${esc(whereText(x))}</small></span><strong>${x[C.price] ? short(x[C.price]) : ""}</strong></button></li>`).join("")}</ul>` : ""}</div>`;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
  history.replaceState(null, "", `${location.pathname}${location.search}#${id}`);
  light(id);
}

/* ---------- the same search, live on the sites that do not allow indexing ----------
   Nothing is copied. Sites that permit framing show their own page inside Dira; the rest open in one window beside it.
   Both follow the search as it changes. */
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
  const rent = q.purpose !== "sale", c = q.city && D.cities[q.city], en = c ? q.city : "", dealCity = en === "abha" ? "" : { ahsa: "الاحساء", "ras-tanura": "راس_تنورة" }[en] || (c ? c[0].replace(/ /g, "_") : "");
  const plural = { apartment: "apartments", villa: "villas" }[q.type];
  const arPl = { apartment: "شقق", villa: "فلل", land: "أراضي", building: "عمائر", office: "مكاتب", shop: "محلات", chalet: "استراحات", farm: "مزارع" }[q.type];
  const e = (s) => s.split("/").map(encodeURIComponent).join("/"), query = (o) => { const s = Object.entries(o).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join("&"); return s && `?${s}`; };
  const dealType = { apartment: "شقق_وغرف", villa: "فلل_وقصور", floor: "دور", land: "أراضي", building: "عمائر_وأبراج", shop: "محلات_ومعارض", farm: "مزارع_و_أحواش", chalet: "شاليهات_واستراحات" }[q.type];
  const harajCity = { riyadh: "الرياض", jeddah: "جده", makkah: "مكه", madinah: "المدينة", abha: "ابها" }[en] || (PF[en]?.[0] === "eastern" ? "الشرقيه" : "");
  const harajType = { apartment: ["شقق للايجار", "شقق للبيع"], villa: ["فلل للايجار", "فلل للبيع"], floor: ["ادوار للايجار", "دور للبيع"], land: ["اراضي للبيع", "اراضي للبيع"], building: ["عماره للايجار", "عمارة للبيع"],
    shop: ["محلات للايجار", "محلات للتقبيل"], office: ["مكاتب للايجار", "مكاتب للايجار"], warehouse: ["مستودعات للايجار", "مستودعات للايجار"], chalet: ["استراحات للايجار", "استراحات للبيع"], farm: ["مزارع للبيع", "مزارع للبيع"], room: ["غرف للايجار", "غرف للايجار"] }[q.type]?.[rent ? 0 : 1];
  const [region, town, names] = PF[en] || [], pfType = plural || (q.type === "land" && !rent && region ? "land" : "properties");
  const district = q.type === "apartment" && q.place >= 0 && names?.split(" ").find((n) => sound(n.replace(`${town}-`, "").replace(/-/g, " ")) === sound(D.places[q.place][2] || ""));
  const beds = plural && q.beds ? [1, 2, 3, 4, 5, 6, 7].filter((n) => n >= q.beds) : [];      // "3+" here means naming 3, 4, 5... there
  // Each entry: the address, then the parts of the search it carries.
  const all = {
    deal: ["https://dealapp.sa/ar/" + e(`السوق/الاعلانات/${dealCity || "عقارات_المملكة"}/${dealType || "جميع_العقارات"}/${{ rent: "للإيجار", sale: "للبيع" }[q.purpose] || "بيع_و_إيجار"}`) + query({ maxPrice: q.max }), `max ${dealCity ? "city" : ""} ${dealType ? "type" : ""}`],
    "property-finder": [`https://www.propertyfinder.sa/en/${rent ? "rent" : "buy"}/${region ? `${region}/` : ""}${pfType}-for-${rent ? "rent" : "sale"}${district || town ? `-${district || town}` : ""}.html${query({ "bdr[]": beds.join("&bdr[]="), pt: q.max })}`,
      `max ${plural || pfType === "land" ? "type" : ""} ${plural ? "beds" : ""} ${town ? "city" : ""} ${district ? "place" : ""}`],
    compoundin: rent && [`https://compoundin.com/compounds${["riyadh", "jeddah", "khobar"].includes(en) ? `/${en}` : ""}`, `type ${["riyadh", "jeddah", "khobar"].includes(en) ? "city" : ""}`],
    "saleh-property": (!en || en === "riyadh") && [`https://salehproperty.com/Properties/${rent ? "Rent" : "Sale"}?PageNo=1`, "city"],
    aqar: ["https://sa.aqar.fm/" + e(`${arPl ? `${arPl}${rent ? "-للإيجار" : "-للبيع"}` : "عقارات"}${c ? `/${c[0].replace(/ /g, "-")}` : ""}`), `city ${arPl ? "type" : ""}`],
    bayut: [`https://www.bayut.sa/en/${rent ? "to-rent" : "for-sale"}/${plural || "properties"}/${BAYUT[en] || "ksa"}/${query({ beds_in: beds.join(","), price_max: q.max })}`, `max ${BAYUT[en] ? "city" : ""} ${plural ? "type beds" : ""}`],
    wasalt: [`https://wasalt.sa/en/${plural || "properties"}-for-${rent ? "rent" : "sale"}-in-${WASALT[en] || "saudi-arabia"}`, `${WASALT[en] ? "city" : ""} ${plural ? "type" : ""}`],
    haraj: ["https://haraj.com.sa/tags/" + encodeURIComponent(`${harajCity ? `${harajCity}_` : ""}${harajType || "حراج العقار"}`), `${harajCity ? "city" : ""} ${harajType ? "type" : ""}`],
    rightcompound: rent && [`https://rightcompound.com/compounds${["riyadh", "jeddah", "khobar"].includes(en) ? `/${en}` : ""}`, "type city"],
  };
  const ask = [["type", q.type], ["city", q.city], ["place", q.place >= 0], ["beds", q.beds], ["max", q.max]].filter((x) => x[1]).map((x) => x[0]), rank = Object.keys(all);
  return S.map((s, i) => {
    if (s.tier !== "handoff") return null;
    const id = s.id;
    if (id in all && !all[id]) return null;
    if (!(id in all) && (s.only && q.purpose && s.only !== q.purpose || s.cities && en && !s.cities.includes(en))) return null;
    if (s.cat === "developer" && ["land", "farm", "warehouse", "shop", "office", "hotel", "room", "chalet"].includes(q.type)) return null;
    const [url, has] = all[id] || [`https://${s.site}${s.page || "/"}`, s.page ? (s.cities ? "city" : "") : null];
    return { id, name: srcName(i), url, embed: !!s.embed, exact: has != null, left: ask.filter((k) => !has?.split(" ").includes(k)), at: id in all ? rank.indexOf(id) : s.cat === "portal" ? 90 : s.page ? 91 : 92 };
  }).filter(Boolean).sort((a, b) => a.at - b.at);
}
const WIN = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3.5h12v9H2zM9 3.5v9"/></svg>';
let live = "", frames = new Map(), side = null, sideId = "", sideUrl = "", follow, waiting;
/* ---------- the big portals, in the list ---------- */
let portal = "", portalsOpen = false, portalsSize = {}, asking;
const PORTALS = ["aqar", "bayut", "wasalt", "property-finder"];
// Google is asked for pages of single homes. Each site marks those in its own way: in the address, or by a singular title.
function portalQuery() {
  const ty = TYPE[q.type], c = q.city && D.cities[q.city], pl = q.place >= 0 && D.places[q.place], act = { rent: ["للإيجار", "for rent"], sale: ["للبيع", "for sale"] }[q.purpose];
  const title = [ty?.[2], act ? act[0] : !ty && "للبيع"].filter(Boolean).join(" "), words = [title, q.beds && `${q.beds} غرف`, pl && `حي ${pl[1]}`, c && c[0]].filter(Boolean).join(" ");
  const en = [ty ? ty[1] : "property", act?.[1], q.beds && `${q.beds} bedrooms`, pl && (pl[2] || pl[1]), c ? c[1] : "Saudi Arabia"].filter(Boolean).join(" "), mine = lang === "ar" ? words : en;
  return { aqar: `${words} site:sa.aqar.fm intitle:"${title}"`, bayut: `${mine} site:www.bayut.sa inurl:details`, wasalt: `${mine} site:wasalt.sa inurl:property`, "property-finder": `${words} site:www.propertyfinder.sa intitle:"${title}"` }[portal]
    || `${words} (intitle:"${title} في"${ty && act ? ` OR intitle:"${ty[1]} ${act[1]}"` : ""})`;
}
function tellPortals() {
  const w = (k) => t(k);
  $("#portalsFrame").contentWindow.search?.({ query: portalQuery(), lang, purpose: q.purpose, max: q.max, beds: q.beds, words: { year: w("year"), month: w("month"), day: w("day"), m2: w("m2"), on: w("on"), beds: t("beds", "{n}"), price: lang === "ar" ? "{n} ريال" : "SAR {n}", ask: t("askThere") } });
}
function askPortals() {
  if (!GOOGLE) return;
  clearTimeout(asking);
  if (savedOnly) { $("#portals").hidden = true; return; }
  asking = setTimeout(() => {
    const f = $("#portalsFrame"), name = (id) => { const i = S.findIndex((s) => s.id === id); return srcName(i); };
    window.diraSites = Object.fromEntries(S.map((s, i) => [s.site?.replace(/^www\./, ""), srcName(i)]).filter((x) => x[0]));
    f.title = $("#portalsName").textContent = t("portals");
    $("#portalsPick").innerHTML = ["", ...PORTALS].map((id) => `<button type="button" data-portal="${id}" aria-pressed="${portal === id}">${id ? esc(name(id)) : t("allSites")}</button>`).join("");
    const src = `portals.html?id=${encodeURIComponent(GOOGLE)}&hl=${lang}`;
    if (f.getAttribute("src") !== src) f.src = src;
    else tellPortals();
  }, 700);
}
window.diraPortalsReady = tellPortals;
window.diraPortals = (size) => {
  portalsSize = size;
  if ((size.rows || size.check) && $("#portals").hidden && !savedOnly) {
    $("#portals").hidden = false;                                      // stays put afterwards, so another site can be picked
    setTimeout(() => $("#portalsFrame").contentWindow.fit(), 60);      // sizes are only real once it is on screen
  }
  $("#portalsNone").hidden = !!(size.rows || size.check);
  $("#portalsNone").textContent = t("portalsNone");
  $("#portalsFrame").style.height = size.rows || size.check ? `${Math.ceil(portalsOpen || !size.fourth ? size.height : size.fourth)}px` : "0";
  $("#portalsMore").hidden = !(size.fourth && size.height > size.fourth + 8);
  $("#portalsMore").textContent = t(portalsOpen ? "fewer" : "allPortals");
};
$("#portalsPick").addEventListener("click", (e) => { const b = e.target.closest("[data-portal]"); if (b) { portal = b.dataset.portal; askPortals(); } });
$("#portalsMore").addEventListener("click", () => { portalsOpen = !portalsOpen; window.diraPortals(portalsSize); });
function drawLive() {
  const all = others(), here = all.filter((h) => h.embed), out = all.filter((h) => !h.embed), nav = $("#live"), at = [...nav.children].map((x) => x.scrollLeft);
  if (live && !here.some((h) => h.id === live)) showLive("");
  nav.setAttribute("aria-label", t("liveNav"));
  nav.innerHTML = `<div><button type="button" data-live="" aria-pressed="${!live}">${t("backMap")}</button><span>${t("live")}</span>${here.map((h) => `<button type="button" data-live="${h.id}" aria-pressed="${live === h.id}">${esc(h.name)}</button>`).join("")}</div>
    <div><span>${t("beside")}</span>${out.map((h) => `<a data-beside="${h.id}" href="${esc(h.url)}" target="_blank" rel="noopener noreferrer">${esc(h.name)}${WIN}</a>`).join("")}</div>`;
  [...nav.children].forEach((x, i) => { x.scrollLeft = at[i] || 0; });
  clearTimeout(follow);
  follow = setTimeout(() => {          // wait for a pause in typing, then bring the open pages along
    if (live) showLive(live);
    const h = sideId && others().find((x) => x.id === sideId);
    if (h && side && !side.closed && sideUrl !== h.url) steer(h);
  }, 600);
}
/* A page is loaded once, kept while you compare, and only reloaded when the search it carries has changed. */
function warm(h) {
  let f = frames.get(h.id);
  if (!f) {
    f = Object.assign(document.createElement("iframe"), { title: h.name, src: h.url, hidden: true });
    f.setAttribute("sandbox", "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox");
    f.addEventListener("load", () => { f.done = true; if (live === h.id) $("#wait").hidden = true; });
    $("#frames").append(f);
  } else if (f.url !== h.url) { f.done = false; f.contentWindow.location.replace(h.url); }
  f.url = h.url;
  frames.delete(h.id); frames.set(h.id, f);
  for (const [id, old] of frames) if (frames.size > 3 && id !== live && id !== h.id) { old.remove(); frames.delete(id); }
  return f;
}
function showLive(id) {
  const h = id && others().find((x) => x.id === id);
  live = h ? id : "";
  $("#frames").hidden = !h;
  document.querySelectorAll("#live [data-live]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.live === live));
  if (!h) return;
  const f = warm(h), word = lang === "ar" ? { type: "النوع", city: "المدينة", place: "الحي", beds: "عدد الغرف", max: "السعر" } : { type: "type", city: "city", place: "district", beds: "bedrooms", max: "price" };
  for (const x of frames.values()) x.hidden = x !== f;
  $("#wait").hidden = !!f.done; $("#wait").textContent = t("loading", h.name);
  clearTimeout(waiting); waiting = setTimeout(() => { $("#wait").hidden = true; }, 8000);      // some sites never report that they finished
  $("#frameNote").textContent = !h.exact ? t("front") : h.left.length ? t("left", new Intl.ListFormat(lang, { type: "conjunction" }).format(h.left.map((k) => word[k]))) : t("whole");
  $("#frameName").textContent = h.name;
  $("#frameOut").textContent = t("newTab"); $("#frameOut").href = h.url;
}
function steer(h) { try { side.location.href = h.url; sideUrl = h.url; } catch { /* that site closed the link; the next click opens it again */ } }
function openBeside(id) {
  const h = others().find((x) => x.id === id), w = Math.min(780, Math.round(screen.availWidth * 0.48)), had = side && !side.closed;
  if (had) { try { side.location.href = h.url; } catch { side = null; } }
  if (!had || !side) side = window.open(h.url, "dira-beside", `popup,width=${w},height=${screen.availHeight},left=${(screen.availLeft || 0) + (lang === "ar" ? 0 : screen.availWidth - w)},top=${screen.availTop || 0}`);
  if (!side) return false;
  sideId = id; sideUrl = h.url; side.focus();
  return true;
}
function openPanel(html) { const p = $("#panel"); p.innerHTML = `<button type="button" class="x" data-close aria-label="×">×</button><div class="inner">${html}</div>`; if (!p.open) p.showModal(); p.scrollTop = 0; }
function showSources() {
  const ar = lang === "ar", cell = (s) => (s.site ? `<a href="https://${esc(s.site)}" target="_blank" rel="noopener noreferrer">${esc((ar && s.ar) || s.name)}</a>` : esc((ar && s.ar) || s.name));
  const g = { on: [], quiet: [], live: [], hand: [], none: [] };
  for (const s of S) (s.tier === "handoff" ? (s.embed ? g.live : g.hand) : s.tier === "none" ? g.none : s.live ? g.on : g.quiet).push(s);
  g.on.sort((a, b) => b.live - a.live);
  const why = { copy: ar ? "شروط الموقع تمنع نسخ محتواه" : "Its terms forbid copying its content", draws: ar ? "صفحاته لا تُقرأ آلياً بدقة، فنعرضها كما هي" : "Its pages can't be read accurately, so you see them as they are", terms: ar ? "شروط الموقع تمنع الجمع الآلي" : "Its terms forbid automated collection", blocks: ar ? "الموقع يحجب الوصول الآلي" : "It blocks automated access" };
  const table = (cap, list, f) => (list.length ? `<table class="srcs"><caption>${cap} (${list.length})</caption>${list.map((s) => `<tr><td>${cell(s)}</td><td>${f(s)}</td></tr>`).join("")}</table>` : "");
  openPanel(`<h2>${ar ? "من أين تأتي الإعلانات" : "Where listings come from"}</h2><p>${ar ? "نقرأ فقط ما تنشره المواقع لمحركات البحث، ونلتزم بملف robots.txt وشروط كل موقع، ونعرض الحقائق مع رابط الإعلان الأصلي. لا ننشر أرقام المعلنين." : "We read only what each site publishes for search engines, follow its robots.txt and terms, and show the facts with a link to the original ad. We never publish advertisers' phone numbers."}</p>
    ${table(ar ? "مفهرسة الآن" : "Indexed now", g.on, (s) => `${nf(s.live)} ${ar ? "إعلان" : s.live === 1 ? "listing" : "listings"}${s.why === "copy" ? (ar ? "، حقائق فقط بلا صور" : ", facts only, no photos") : ""}`)}
    ${table(ar ? "صفحتهم مباشرة داخل ديرة" : "Their own live page, inside Dira", g.live, (s) => why[s.why])}
    ${table(ar ? "صفحتهم مباشرة في نافذة بجانبك" : "Their own live page, in a window beside Dira", g.hand, (s) => why[s.why])}
    ${table(ar ? "لا إعلانات قابلة للقراءة حالياً" : "Checked, nothing readable right now", g.quiet, () => (ar ? "نعيد المحاولة كل ساعة" : "Tried again every hour"))}
    ${table(ar ? "لم نتأكد من موقع رسمي" : "No official website confirmed", g.none, () => "")}
    ${GOOGLE ? `<p style="margin-top:22px">${ar ? "قسم «في المواقع الكبرى» نتائج من بحث Google، لا نجمعها ولا نحفظها. يصل بحثك في هذا القسم إلى Google، وقد يعرض إعلاناته." : "The “On the big sites” part shows Google search results. We don't collect or store them. Google receives your search for that part and may show its own ads."}</p>` : ""}
    <p style="margin-top:22px">${ar ? "تملك أحد هذه المواقع وتريد تعديلاً أو إزالة؟" : "Run one of these sites and want something changed or removed?"} <a href="https://github.com/hmmansami/dira/issues/new" target="_blank" rel="noopener noreferrer">${ar ? "أخبرنا هنا" : "Tell us here"}</a>${ar ? "، وتختفي الإعلانات مع التحديث التالي." : " and its listings go with the next update."}</p>
    <p>${ar ? "الأسعار الحكومية: وزارة العدل والهيئة العامة للعقار، رخصة البيانات المفتوحة. أسماء الأحياء والخريطة: © مساهمو OpenStreetMap." : "Government prices: Ministry of Justice and Real Estate General Authority, KSA Open Data License. District names and map: © OpenStreetMap contributors."}</p>`);
}

/* ---------- place picker ---------- */
let pick = 0, options = [];
function drawPlaces() {
  const text = fold($("#placeInput").value), k = sound(text);
  const all = [{ city: "", place: -1, n: rows.length }, ...placeStats];
  options = (text ? all.filter((p) => p.city && [p.place < 0 ? D.cities[p.city][0] : D.places[p.place][1], p.place < 0 ? D.cities[p.city][1] : D.places[p.place][2]].some((n) => n && (fold(n).includes(text) || (k.length > 2 && sound(n).startsWith(k))))) : all.filter((p) => p.place < 0 || p.city === q.city)).slice(0, 40);
  pick = Math.min(pick, Math.max(0, options.length - 1));
  $("#placeList").innerHTML = options.map((p, i) => `<li role="option" data-i="${i}" aria-selected="${i === pick}"><span>${esc(!p.city ? t("anywhere") : p.place < 0 ? cityName(p.city) : districtName(p.place))}${p.place >= 0 ? ` <small>${esc(cityName(p.city))}</small>` : ""}</span><small>${nf(p.n)}</small></li>`).join("");
  $('#placeList [aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
}
function openPlaces() {
  const b = $("#placeBtn").getBoundingClientRect(), el = $("#placeBox"), w = Math.min(360, innerWidth - 32);
  el.hidden = false;
  el.style.top = `${b.bottom + scrollY + 8}px`;
  el.style.left = `${Math.max(16, Math.min(innerWidth - w - 16, lang === "ar" ? b.right - w : b.left))}px`;
  $("#placeInput").value = ""; $("#placeInput").placeholder = t("place"); $("#placeInput").setAttribute("aria-label", t("place"));
  pick = 0; drawPlaces(); $("#placeInput").focus();
}
function choose(i) { const p = options[i]; if (!p) return; $("#placeBox").hidden = true; box = null; set({ city: p.city, place: p.place, text: "" }); $("#placeBtn").focus(); }

/* ---------- wiring ---------- */
function toast(s) { const el = $("#toast"); el.textContent = s; el.classList.add("show"); setTimeout(() => el.classList.remove("show"), 1800); }
function toggleSave(id) {
  saved.has(id) ? saved.delete(id) : saved.add(id);
  store.set("saved", [...saved]);
  document.querySelectorAll(`[data-save="${id}"]`).forEach((b) => { if (b.dataset.label) b.textContent = t(saved.has(id) ? "unsave" : "save"); else { b.setAttribute("aria-pressed", saved.has(id)); b.setAttribute("aria-label", t(saved.has(id) ? "unsave" : "save")); } });
  $("#savedBtn").textContent = `${t("saved")}${saved.size ? ` ${saved.size}` : ""}`;
  if (savedOnly) run();
}
function setLang(l) {
  lang = l; store.set("lang", l);
  document.documentElement.lang = l; document.documentElement.dir = l === "ar" ? "rtl" : "ltr";
  document.querySelectorAll("[data-t]").forEach((el) => { el.textContent = t(el.dataset.t); });
  $("#langBtn").textContent = l === "ar" ? "English" : "العربية"; $("#langBtn").lang = l === "ar" ? "en" : "ar";
  $("#say").placeholder = t("say"); $("#say").setAttribute("aria-label", t("say"));
  $("#sort").innerHTML = ["newest", "cheap", "dear", "ppm", "big", "deal"].map((k) => `<option value="${k}"${q.sort === k ? " selected" : ""}>${t(k)}</option>`).join("");
  $("#areaBtn").textContent = `${t("area")} ×`;
  $("#flip").textContent = t(document.body.classList.contains("map-on") ? "list" : "map");
  drawSentence(); run({ fit: false }); mapLang();
}
function flip(open) {      // phones show either the list or the map and live pages
  document.body.classList.toggle("map-on", open);
  $("#flip").textContent = t(open ? "list" : "map");
  if (open && !live) { if (!map) startMap().catch(() => {}); else { map.resize(); drawMap(true); } }
}
function pickLive(id) {
  showLive(id);
  if (matchMedia("(max-width: 860px)").matches) { flip(true); $("#live").scrollIntoView({ block: "start" }); }
}
$("#live").addEventListener("pointerover", (e) => {      // start loading while the pointer is still on its way
  const id = e.pointerType === "mouse" && e.target.closest("[data-live]")?.dataset.live, h = id && !frames.has(id) && others().find((x) => x.id === id);
  if (h) warm(h);
});
document.addEventListener("click", (e) => {
  const el = e.target, on = (s) => el.closest(s);
  if (!on("#placeBox") && !on("#placeBtn")) $("#placeBox").hidden = true;
  if (on("[data-save]")) return toggleSave(on("[data-save]").dataset.save);
  if (on("[data-close]") || el.tagName === "DIALOG") return on("dialog").close();
  if (on("[data-share]")) return void navigator.clipboard?.writeText(location.href).then(() => toast(t("copied")));
  if (on("[data-id]")) return openSheet(on("[data-id]").dataset.id);
  if (on("#placeBtn")) return openPlaces();
  if (on("#placeList li")) return choose(+on("li").dataset.i);
  if (on("#clear")) { box = null; savedOnly = false; $("#say").value = ""; $("#heard").textContent = ""; return set({ ...EMPTY }); }
  if (on("#areaBtn")) { box = null; return run(); }
  if (on("[data-live]")) return pickLive(on("[data-live]").dataset.live);
  if (on("[data-beside]")) { if (!e.metaKey && !e.ctrlKey && matchMedia("(min-width: 861px)").matches && openBeside(on("[data-beside]").dataset.beside)) e.preventDefault(); return; }
  if (on("#sourcesBtn")) return showSources();
  if (on("#savedBtn")) { savedOnly = !savedOnly; box = null; return run(); }
  if (on("#langBtn")) return setLang(lang === "ar" ? "en" : "ar");
  if (on("#flip")) flip(!document.body.classList.contains("map-on"));
});
document.addEventListener("change", (e) => {
  const k = e.target.dataset?.k;
  if (k) {
    const v = ["beds", "max"].includes(k) ? +e.target.value : e.target.value, patch = { [k]: v, text: "" };
    if (k === "purpose") patch.max = 0;
    box = null; savedOnly = false; set(patch);
    $(`[data-k="${k}"]`)?.focus();
  } else if (e.target.id === "sort") { q.sort = e.target.value; run({ map: false }); }
});
let timer;
$("#say").addEventListener("input", (e) => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const s = e.target.value.trim();
    box = null; savedOnly = false;
    set(s ? understand(s) : { ...EMPTY, sort: q.sort });
  }, 90);
});
$("#say").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.target.blur(); $("#list").focus(); } });
$("#placeInput").addEventListener("input", () => { pick = 0; drawPlaces(); });
$("#placeInput").addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); pick = Math.max(0, Math.min(options.length - 1, pick + (e.key === "ArrowDown" ? 1 : -1))); drawPlaces(); }
  else if (e.key === "Enter") choose(pick);
  else if (e.key === "Escape") { $("#placeBox").hidden = true; $("#placeBtn").focus(); }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "/" && !/INPUT|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); $("#say").focus(); }
  const row = document.activeElement.closest?.(".row");
  if (row && e.target === row) {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openSheet(row.dataset.id); }
    if (e.key === "ArrowDown") { e.preventDefault(); row.nextElementSibling?.focus(); }
    if (e.key === "ArrowUp") { e.preventDefault(); row.previousElementSibling?.focus(); }
  }
});
$("#list").addEventListener("mouseover", (e) => light(e.target.closest(".row")?.dataset.id));
$("#list").addEventListener("mouseleave", () => light(null));
document.addEventListener("error", (e) => { if (e.target.tagName === "IMG") { const h = e.target.closest(".hero"); if (h) h.remove(); else { const r = byId.get(e.target.closest("[data-id]")?.dataset.id); if (r) e.target.outerHTML = tile(r); } } }, true);
$("#sheet").addEventListener("close", () => { history.replaceState(null, "", location.pathname + location.search); light(null); });

/* ---------- start ---------- */
const load = (f) => fetch(`data/${f}.json`).then((r) => { if (!r.ok) throw new Error(f); return r.json(); });
try {
  [D, M, S] = await Promise.all(["listings", "market", "sources"].map(load));
  D.cols.forEach((k, i) => { C[k] = i; });
  rows = D.rows;
  const n = new Map();
  for (const r of rows) {
    byId.set(r[C.id], r);
    for (const k of [`${r[C.city]}|-1`, `${r[C.city]}|${r[C.place]}`]) n.set(k, (n.get(k) || 0) + (k.endsWith("|-1") && r[C.place] < 0 ? 0.5 : 1));
  }
  placeStats = [...n].map(([k, v]) => { const [city, p] = k.split("|"); return { city, place: +p, n: Math.round(v) }; }).sort((a, b) => (a.place >= 0) - (b.place >= 0) || b.n - a.n);
  const u = new URLSearchParams(location.search);
  q = { ...EMPTY, purpose: ["rent", "sale"].includes(u.get("purpose")) ? u.get("purpose") : "", type: Object.hasOwn(TYPE, u.get("type") || "") || u.get("type") === "project" ? u.get("type") : "", city: Object.hasOwn(D.cities, u.get("city") || "") ? u.get("city") : "", beds: Math.min(7, Math.max(0, parseInt(u.get("beds")) || 0)), max: Math.max(0, parseInt(u.get("max")) || 0),
    sort: ["cheap", "dear", "ppm", "big", "deal"].includes(u.get("sort")) ? u.get("sort") : "newest" };
  if (u.get("district")) q.place = D.places.findIndex((p) => p[0] === q.city && (p[1] === u.get("district") || p[2] === u.get("district")));
  setLang(["en", "ar"].includes(u.get("lang")) ? u.get("lang") : lang === "ar" ? "ar" : "en");
  if (location.hash.length > 1) openSheet(location.hash.slice(1));
  store.set("visit", Math.floor(Date.now() / 1e3));
  if (matchMedia("(min-width: 861px)").matches) startMap().catch(() => { $("#map").hidden = true; });
} catch (err) {
  console.error(err);
  $("#list").innerHTML = '<div class="empty"><h2>Listings did not load</h2><p>Check your connection and reload the page.</p></div>';
}
