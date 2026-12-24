"""Turn any property page into one clean record of facts.

Layers, best first: JSON-LD, then meta tags, then visible text. No headless
browser and no per-site scraper: one parser handles every source.
"""
import html
import json
import math
import re
from urllib.parse import unquote, urljoin

from places import find_city, find_district

DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹٫٬", "01234567890123456789.,")

# Order matters: the more specific word wins.
TYPES = [
    ("townhouse", r"town ?house|تاون ?هاوس"),
    ("duplex", r"duplex|دوبل[يك]*س"),
    ("studio", r"studio|ستوديو|استوديو"),
    ("penthouse", r"penthouse|بنت ?هاوس"),
    ("warehouse", r"ware ?house|مستودع|هنجر|مصنع|factory|ورشة|ورش\b"),
    ("office", r"\boffices?\b|مكتب|مكاتب"),
    ("shop", r"\bshops?\b|show ?room|gallery|retail|محل|محلات|معرض|معارض(?! ?العقاري)"),
    ("chalet", r"chalet|rest ?house|شاليه|استراحة|إستراحة|مخيم"),
    ("farm", r"\bfarms?\b|مزرعة|مزارع"),
    ("building", r"\bbuildings?\b|عمارة|عماير|عمائر|برج تجاري|commercial complex"),
    ("land", r"\blands?\b|\bplots?\b|أرض|ارض|أراضي|اراضي|قطعة"),
    ("villa", r"\bvillas?\b|فيلا|فيلل|فلل|فله|فلة|ڤيلا|قصر|palace"),
    ("floor", r"\bfloors?\b(?! ?plan)|\bدور\b|أدوار|ادوار"),
    ("apartment", r"apartments?|\bflats?\b|شقة|شقه|شقق|\bunit\b|وحدة سكنية"),
    ("room", r"\brooms? for|غرفة للإيجار|غرف للإيجار|غرفة عزاب"),
    ("hotel", r"\bhotel\b|فندق"),
]
TYPES = [(k, re.compile(p, re.I)) for k, p in TYPES]
SALE = re.compile(r"for[ -]?(sale|buy)|\bbuy\b|للبيع|للبيـع|تمليك|بيع|مزاد|auction", re.I)
RENT = re.compile(r"for[ -]?(rent|lease)|\brent(al)?\b|to[ -]?let|للإيجار|للايجار|للأيجار|إيجار|ايجار|تأجير|للتأجير", re.I)
GONE = re.compile(r"no longer available|لم يعد متاح|غير متاحة? حالي|تم البيع|تم التأجير|مباعة?$|^sold( out)?$|^rented$|^مؤجرة?$|^محجوزة?$|^reserved$", re.I)
HEADING = re.compile(r"^(عن المشروع|نبذة.*|مشاريع أخرى|(ال)?مشاريع(نا)?|عقاراتنا|الرئيسية|تفاصيل.*|أدوار|فيلا|شقق|فلل|خرائط.*|about.*|overview|our projects?|projects?|properties|home|gallery|details|welcome.*|crafted for.*|google.*)$", re.I)
CUT = re.compile(r"similar (listings|propert)|related (listings|propert|projects)|you may also|مشابه|مماثلة|ذات صلة|قد يعجبك|عقارات أخرى|عروض أخرى|مشاريع أخرى|مشاريعنا الأخرى|more properties", re.I)
NUM = r"(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)"
CUR = r"(?:ريال(?: سعودي)?|ر\.? ?س\.?|﷼|SAR|S\.?R\.?(?![a-z])|Riyals?)"
MULT = r"(مليون|million|ألف|الف|k\b|m\b)?"
# In "Duplex 1117 SAR 110,000" the currency belongs to the number after it.
PRICE = re.compile(rf"(?:{CUR})\s*{NUM}\s*{MULT}|(?<!\d)(?!\d{{1,5}}\s*(?:{CUR})\s*\d{{1,3}},\d{{3}}){NUM}\s*{MULT}\s*(?:{CUR})", re.I)
AREA = re.compile(rf"{NUM}\s*(?:م²|م2|م ?٢|متر مربع|متر\b|sq\.? ?m(?:eters?)?|sqm|m²|m2|م(?=[\s,،.)|]|$))", re.I)
LICENCE = re.compile(r"(?<!\d)(7[12]\d{8})(?!\d)")


def num(v):
    if v is None or isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        return float(v) if math.isfinite(v) else None
    m = re.search(NUM, str(v).translate(DIGITS))
    return float(m.group(1).replace(",", "")) if m else None


def scaled(value, mult):
    v = float(value.replace(",", ""))
    m = (mult or "").lower()
    if m in ("مليون", "million", "m"):
        return v * 1e6
    if m in ("ألف", "الف", "k"):
        return v * 1e3
    return v


def text_lines(page):
    s = re.sub(r"(?is)<(script|style|svg|noscript|select|nav|footer)\b[^>]*>.*?</\1>", " ", page)
    s = re.sub(r"(?i)<(br|/p|/div|/li|/h\d|/tr|/td|/section|/span|/a|/dt|/dd|/strong)\b[^>]*>", "\n", s)
    s = html.unescape(re.sub(r"<[^>]+>", " ", s)).translate(DIGITS)
    return [l for l in (re.sub(r"\s+", " ", x).strip() for x in s.split("\n")) if l]


def json_ld(page):
    out = []

    def walk(o):
        if isinstance(o, list):
            for x in o:
                walk(x)
        elif isinstance(o, dict):
            out.append(o)
            for v in o.values():
                if isinstance(v, (dict, list)):
                    walk(v)

    for block in re.findall(r"(?is)<script[^>]+ld\+json[^>]*>(.*?)</script>", page):
        try:
            walk(json.loads(html.unescape(block) if "&quot;" in block else block, strict=False))
        except ValueError:
            continue
    return out


def kinds(node):
    t = node.get("@type")
    return set(t if isinstance(t, list) else [t])


HOMES = {"RealEstateListing", "Residence", "Apartment", "House", "SingleFamilyResidence", "Accommodation",
         "ApartmentComplex", "Product", "Place", "Offer"}


def meta(page, *names):
    for n in names:
        for pat in (rf'<meta[^>]+(?:name|property)=["\']{n}["\'][^>]*?content="([^"]*)"',
                    rf"<meta[^>]+(?:name|property)=[\"']{n}[\"'][^>]*?content='([^']*)'",
                    rf'<meta[^>]+content="([^"]*)"[^>]+(?:name|property)=["\']{n}["\']'):
            m = re.search(pat, page, re.I)
            if m and m.group(1).strip():
                return re.sub(r"\s+", " ", html.unescape(m.group(1))).strip().translate(DIGITS)
    return ""


def in_saudi(lat, lng):
    return lat and lng and 16 < lat < 32.6 and 34.4 < lng < 55.8


def first_type(*texts):
    for t in texts:
        best = None
        for k, p in TYPES:
            m = p.search(t or "")
            if m and (best is None or m.start() < best[0]):
                best = (m.start(), k)
        if best:
            return best[1]
    return None


def purpose_of(*texts):
    for t in texts:
        s, r = SALE.search(t or ""), RENT.search(t or "")
        if s and r:
            return "sale" if s.start() < r.start() else "rent"
        if s or r:
            return "sale" if s else "rent"
    return None


MONTHLY = re.compile(r"(?im)^(?:monthly|شهري)\s*\n\s*(?:SAR\s*)?([\d,]{4,})|Rent for SAR ([\d,]{4,})\s*\n\s*month")
TERM = re.compile(r"^(monthly|quarterly|semi-annual|annual|شهري|ربع سنوي|نصف سنوي|سنوي)$", re.I)
ROOM_LABEL = re.compile(r"(?im)^(\d{1,2})\n(غرف(?: ال?نوم)?|bedrooms?|دورات (?:ال)?مياه|الحمامات|bathrooms?)\n(?=\d)")
ANNUAL = re.compile(r"(?im)^(?:annual|سنوي)\s*\n\s*(?:SAR\s*)?([\d,]{4,})|Rent for SAR ([\d,]{4,})\s*\n\s*annual")


def extract(page, url, src):
    """Return a dict of facts, or None when the page is not a usable, live listing."""
    path = unquote(url)
    title = meta(page, "og:title", "twitter:title")
    m = re.search(r"(?is)<title[^>]*>(.*?)</title>", page)
    if not title and m:
        title = re.sub(r"\s+", " ", html.unescape(m.group(1))).strip().translate(DIGITS)
    h1 = " ".join(re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", x))).strip()
                  for x in re.findall(r"(?is)<h1[^>]*>(.*?)</h1>", page)[:1]).translate(DIGITS)
    desc = meta(page, "description", "og:description")

    lines = text_lines(page)
    start = 0
    if h1:
        for i, l in enumerate(lines):
            if l and (l in h1 or h1 in l) and len(l) > 4 and not (src.get("top") and start):
                start = i           # the last title is closest to the facts, except on sites marked `top`
    def section(ls):
        for i, l in enumerate(ls[6:160], 6):
            if CUT.search(l) and len(l) < 60:
                return ls[:i]
        return ls[:160]

    body = section(lines[start:])
    if h1 and not (PRICE.search("\n".join(body)) or AREA.search("\n".join(body))):
        # The title is often repeated in a contact form at the bottom: read from the heading itself instead.
        body = section(text_lines(page[re.search(r"(?i)<h1", page).start():]))
    text = "\n".join(body)

    nodes = json_ld(page)
    homes = [n for n in nodes if kinds(n) & HOMES]
    ld_name = next((str(n["name"]) for n in homes if n.get("name") and not kinds(n) & {"Offer", "Place"}), "")

    # A dead listing never reaches the index.
    if any("SoldOut" in str(n.get("availability", "")) or "Discontinued" in str(n.get("availability", "")) for n in nodes):
        return None
    top = [l for i, l in enumerate(body[:30]) if len(l) < 70 and not (i and TERM.search(body[i - 1]))]
    if any(GONE.search(l) for l in top) and not any(re.search(r"^(available|متاحة?)$", l, re.I) for l in top):
        return None

    if src.get("must") and not re.search(src["must"], "\n".join(lines), re.S):
        return None         # this source keeps old pages online: only list what it marks as available

    project = src.get("kind") == "project"
    r = {"url": url, "kind": "project" if project else "unit"}

    heads = (h1, ld_name, title, path, desc)
    r["type"] = first_type(*heads) or first_type(text[:600])
    if project and r["type"] == "shop" and first_type(h1, ld_name, title, path) != "shop":
        r["type"] = None        # "معرض" in the body is usually the photo gallery
    if src.get("types") and r["type"] not in src["types"]:
        r["type"] = src.get("type")
    r["purpose"] = src.get("purpose") or purpose_of(*heads, text[:500]) or ("sale" if project else None)

    # Price
    price = None
    for n in nodes:
        if kinds(n) & {"Offer", "AggregateOffer", "PriceSpecification", "UnitPriceSpecification"}:
            cur = str(n.get("priceCurrency") or "SAR").upper()
            price = num(n.get("price") or n.get("lowPrice"))
            if price and cur == "SAR":
                break
            price = None
    if not price:
        for blob in (title, desc, text):
            found = [scaled(a or c, b or d) for a, b, c, d in PRICE.findall(blob)]
            found = [f for f in found if f >= (50000 if project and r["purpose"] == "sale" else 500)]
            if found:
                price = min(found) if project else found[0]
                break
    # A table of monthly, quarterly and yearly payments: take the yearly one, or the monthly one when it is the only offer.
    stated = None
    if r["purpose"] == "rent":
        for pattern, per in ((ANNUAL, "year"), (MONTHLY, "month")):
            m = pattern.search(text)
            if m:
                price, stated = num(m.group(1) or m.group(2)), per
                break
    r["price"] = round(price) if price and price >= 500 else None

    blob = f"{title} {desc} {text[:1500]}"
    r["period"] = None
    if r["purpose"] == "rent":
        near = re.search(r"(شهري|per month|/ ?month|monthly|يومي|per night|per day|daily)", blob, re.I)
        yearly = re.search(r"(سنوي|per year|/ ?year|yearly|annual)", blob, re.I)
        r["period"] = "year"
        if near and not yearly and r["price"]:
            word = near.group(1).lower()
            r["period"] = "month" if re.search("شهر|month", word) else "day"
        r["period"] = stated or r["period"]

    # Area
    area = None
    for n in nodes:
        fs = n.get("floorSize") or n.get("area") or n.get("lotSize")
        if isinstance(fs, dict):
            area = num(fs.get("value") or fs.get("minValue"))
        elif isinstance(fs, (str, int, float)):
            area = num(fs)
        if area:
            break
    if not area or area < 12:
        labelled = re.search(rf"(?:المساحة|مساحة|\barea|\bsize)\s*[:/\-–]?\s*\n?\s*{NUM}", text, re.I)
        options = [m_.group(1) for m_ in (AREA.search(title), AREA.search(desc), labelled, AREA.search(text)) if m_]
        area = next((v for v in map(num, options) if v and v >= 25), None)
    r["area"] = round(area, 1) if area and 12 <= area <= 5_000_000 else None

    # Sites marked `above` print "4 / Bedrooms / 3 / Bathrooms" down the page: join each number to the label under it.
    if src.get("above"):
        text = ROOM_LABEL.sub(r"\1 \2\n", text)

    def rooms(keys, pats):
        for n in nodes:
            for k in keys:
                v = n.get(k)
                v = num(v.get("value") if isinstance(v, dict) else v)
                if v and 0 < v < 40:
                    return int(v)
        for blob_ in (title, desc, text):
            for p in pats:
                mm = re.search(p, blob_, re.I)
                if mm and 0 < int(mm.group(1)) < 40:
                    return int(mm.group(1))
        return None

    r["beds"] = rooms(("numberOfBedrooms", "numberOfRooms"),
                      (r"(?<!\d )(?:غرف النوم|عدد الغرف|عدد غرف النوم|bedrooms?|(?<!bed)rooms)\s*[:/\-]?\s*\n?\s*(\d{1,2})(?!\d|,\d)",
                       r"(?<![\d.,])(\d{1,2})\s*(?:-?\s*bed(?:room)?s?|br\b|غرف|غرفة نوم|غرفه)"))
    r["baths"] = rooms(("numberOfBathroomsTotal", "numberOfFullBathrooms", "numberOfBathrooms"),
                       (r"(?<!\d )(?:دورات المياه|عدد الحمامات|عدد دورات المياه|bathrooms?)\s*[:/\-]?\s*\n?\s*(\d{1,2})(?!\d|,\d)",
                        r"(?<![\d.,])(\d{1,2})\s*(?:bath(?:room)?s?|دورات (?:ال)?مياه|دورة مياه|حمام)"))
    if r["type"] in ("land", "warehouse", "shop") or src.get("nobeds"):
        r["beds"] = r["baths"] = None

    # Place
    addr = []
    for n in nodes:
        if "PostalAddress" in kinds(n):
            addr.append(" , ".join(str(n.get(k) or "") for k in ("addressLocality", "addressRegion", "streetAddress")))
    addr_text = " | ".join(addr[:2]).translate(DIGITS)
    city = src.get("city") or find_city(h1, ld_name, title, path, addr_text, desc, text[:1500])
    r["city"] = city
    r["district"] = find_district(city, h1, ld_name, title, addr_text, path.replace("-", " "), desc, text[:1500])

    # Coordinates
    lat = lng = None
    for n in nodes:
        if "GeoCoordinates" in kinds(n):
            a, b = num(n.get("latitude")), num(n.get("longitude"))
            if in_saudi(a, b):
                lat, lng = a, b
                break
    if not lat:
        for pat in (r'(?:data-lat|"lat(?:itude)?"|lat)["\']?\s*[:=]\s*["\']?(\d{2}\.\d{3,}).{0,60}?(?:data-(?:lng|long)|"(?:lng|lon|long|longitude)"|lng|lon)["\']?\s*[:=]\s*["\']?(\d{2}\.\d{3,})',
                    r"(?:maps[^\"'\s]*?(?:[?&]q=|[?&]ll=|@|destination=|query=))(\d{2}\.\d{3,})(?:,|%2C)\s*(\d{2}\.\d{3,})",
                    r"!3d(\d{2}\.\d{3,})!4d(\d{2}\.\d{3,})"):
            mm = re.search(pat, page, re.S)
            if mm and in_saudi(float(mm.group(1)), float(mm.group(2))):
                lat, lng = float(mm.group(1)), float(mm.group(2))
                break
    r["lat"], r["lng"] = (round(lat, 5), round(lng, 5)) if lat else (None, None)

    lic = LICENCE.search(text) or LICENCE.search(desc) or LICENCE.search(path) or LICENCE.search(
        " ".join(str(n.get("value", "")) for n in nodes if "PropertyValue" in kinds(n)))
    r["licence"] = lic.group(1) if lic else None

    posted = next((str(n[k])[:10] for n in nodes for k in ("datePosted", "datePublished") if n.get(k)), None)
    r["posted"] = posted if posted and re.match(r"20\d\d-\d\d-\d\d", posted) else None

    img = meta(page, "og:image", "og:image:secure_url", "twitter:image")
    if not img:
        for n in homes:
            i = n.get("image")
            i = i[0] if isinstance(i, list) and i else i
            i = i.get("url") if isinstance(i, dict) else i
            if isinstance(i, str):
                img = i
                break
    r["photo"] = urljoin(url, img).replace("http://", "https://") if img and src["tier"] == "index" else None

    # Some sites put only their logo in og:image; remember the first real photo too.
    r["photo2"] = None
    if src["tier"] == "index":
        cut = page.lower().find("<h1")
        for part in (page[cut:] if cut > 0 else "", page):
            for i in re.findall(r"""(?:src|href|content|data-[a-z-]*src)=["']([^"'\s]+\.(?:jpe?g|webp|png)(?:\?[^"'\s]*)?)["']""", part, re.I):
                if not re.search(r"logo|icon|avatar|placeholder|flag|sprite|agent|whats|loader|badge|qr|store|banner|footer|header|rega|vision|partner|/themes?/|/plugins/|\d{2}x\d{2}\b", i, re.I):
                    r["photo2"] = urljoin(url, html.unescape(i)).replace("http://", "https://")
                    break
            if r["photo2"]:
                break

    if project:
        slug = re.sub(r"[-_]+", " ", path.split("?")[-1 if "project=" in path else 0].rstrip("/").split("/")[-1].split("=")[-1]).strip().title()
        name = ""
        for n in (h1, ld_name, title, slug):
            n = re.split(r"\s[|–—]\s|\s-\s", n or "")[0].strip(" -|")
            if 2 < len(n) and not HEADING.search(n) and not n.isdigit():
                name = n
                break
        if re.search(r"\btest(ing)?\b", name, re.I):
            return None
        if src.get("noarea") or r["area"] and r["area"] > 1500:
            r["area"] = None        # the whole development, not a home in it
        r["name"] = name[:80]
        return r if city and 2 < len(name) else None

    r["name"] = None
    usable = r["type"] and r["purpose"] and city and (r["price"] or r["area"])
    return r if usable else None
