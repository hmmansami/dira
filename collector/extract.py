"""Turn any property page into one clean record of facts.

Read JSON-LD, meta tags and visible text. For known listing templates,
prefer the advert’s own labelled fields over page-wide matches.
"""
import html
from datetime import datetime, timezone
import json
import math
import re
from urllib.parse import unquote, urljoin

from places import CITIES, district_by_name, find_city, find_district, km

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
# A home's own status stands right beside its title. The same words further away belong to other homes or single units.
STATUS = re.compile(r"^(?:الحالة\s*:?\s*)?(?:مؤجرة?|مباعة?|تم (?:ال)?(?:إيجار|ايجار|تأجير|تاجير|بيع)|sold(?: out)?|rented|leased)(?: بالكامل)?$", re.I)
ALL_SOLD = re.compile(r"^(?:الحالة\s*:?\s*)?(?:مباع|تم البيع|تم التأجير) بالكامل$|^fully sold$", re.I)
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


NOT_PHOTO = re.compile(r"logo|icon|avatar|placeholder|flag|sprite|agent|whats|loader|loading|badge|\bqr|store|banner|footer|header|rega\b|vision|partner|/themes?/|/plugins/|profile|favicon|blank|default|payment|gtag|pixel|air-condition|\.svg|chart|/users/|aqar\.fm|[?&]url=.*[?&]media=|ad-cards|iso-?\d|share-card|_map\b|captcha", re.I)
RELATED = re.compile(r"(?is)<h[2-6][^>]*>(?:(?!</h).){0,200}?(?:مشابه|ذات صلة|قد يعجبك|عقارات أخرى|مشاريع أخرى|إعلانات أخرى|similar|related|you may also|other (?:projects|properties|listings)|latest (?:properties|projects))")
SIZED = re.compile(r"-(\d{2,4})x(\d{2,4})(?=\.\w{3,4}$)")


def photos(page, url, homes, src={}):
    """The listing's own pictures, largest sensible size, in page order. The build step removes any shared with other pages."""
    found = {}

    def add(u):
        if not isinstance(u, str) or not u:
            return
        u = html.unescape(u).replace("\\/", "/").strip()
        m = re.search(r"/_next/image/?\?(?:.*&)?url=([^&]+)", u)
        u = urljoin(url, unquote(m.group(1)) if m else u).replace("http://", "https://")
        if not u.startswith("https://") or "{" in u or NOT_PHOTO.search(unquote(u)):
            return
        size = SIZED.search(u.split("?")[0]) or re.search(r"(?:=|[?&]w=|_w)(?:w)?(\d{2,4})(?=$|[&.])", u)
        width = int(size.group(1)) if size else 1100
        key = re.sub(r"=w\d+.*$|-scaled|_w\d+(?=\.)|\.\w{3,4}$", "", SIZED.sub("", u.split("?")[0]))
        if width < 400 and SIZED.search(u.split("?")[0]):
            u, width = SIZED.sub("", u), 1050          # only a thumbnail was offered: the original has the same name
        if key not in found or abs(width - 1024) < abs(found[key][1] - 1024):
            found[key] = (u, width)

    if not src.get("noog"):
        add(meta(page, "og:image", "og:image:secure_url", "twitter:image"))
    for n in homes:
        pics = n.get("image") or n.get("photo") or []
        for i in pics if isinstance(pics, list) else [pics]:
            add(i.get("url") or i.get("contentUrl") if isinstance(i, dict) else i)
    at = page.lower().find("<h1")
    end = RELATED.search(page, max(at, 0))
    for part in (page[max(at, 0):end.start() if end else len(page)], page[:max(at, 0)][-60000:]):
        part = re.sub(r"(?is)<(header|footer|nav)\b.*?</\1>", " ", part)
        for tag in re.findall(r"(?is)<(?:img|source|a|div|li|figure)\b[^>]*>", part):
            if tag[:4].lower() == "<img":
                for u in re.findall(r"""(?:data-src|data-lazy-src|src)=["']([^"']+)["']""", tag, re.I):
                    add(u)
            for u in re.findall(r"""(?:data-(?:src|lazy-src|large_image|full|image|bg|thumb)|src|href)=["']([^"']+?\.(?:jpe?g|png|webp|avif)[^"']*)["']""", tag, re.I) + re.findall(r"""url\(["']?([^"')]+?\.(?:jpe?g|png|webp|avif))""", tag, re.I):
                add(u)
        if len(found) >= 4:
            break
    return [u for u, _ in list(found.values())[:12]]


# What the page says the home has. A word followed or preceded by "no" does not count.
HAS = {k: re.compile(p, re.I) for k, p in {
    "lift": r"مصعد|\belevators?\b|\blifts?\b", "parking": r"مواقف|موقف (?:خاص|سيار|قبو)|\bparking\b|\bgarage\b|كراج", "kitchen": r"مطبخ (?:راكب|مجهز|مركب|جاهز)|(?:fitted|equipped|installed) kitchen",
    "ac": r"مكيف(?:ات)? (?:راكب|سبليت|مركزي)|تكييف|air[- ]condition|split ac|central ac", "pool": r"مسبح|\bswimming pool\b|\bpool\b", "gym": r"\bgym\b|نادي رياضي|صالة رياضية|جيم",
    "garden": r"حديقة|\bgarden\b", "maid": r"غرفة (?:ال)?(?:خادمة|عاملة|شغالة)|maid'?s? room", "driver": r"غرفة (?:ال)?سائق|driver'?s? room", "furnished": r"(?<!غير )(?<!غير ال)مفروش|(?<!غير )مؤثث|(?<!un)(?<!un-)(?<!not )\bfurnished\b",
    "balcony": r"بلكون|شرفة|\bbalcon(?:y|ies)\b", "roof": r"سطح خاص|private roof|روف خاص", "entrance": r"مدخل (?:خاص|مستقل)|private entrance", "security": r"حراسة|\bsecurity\b|كاميرات مراقبة", "smart": r"منزل ذكي|سمارت هوم|دخول ذكي|smart (?:home|lock|entry)",
}.items()}
NO_AFTER = re.compile(r"^\W{0,3}(?:لا\b|لايوجد|غير متوفر|غير متاح|no\b|none|not available|0\b|✗|×)", re.I)
NO_BEFORE = re.compile(r"(?:بدون|بلا|لا يوجد|لايوجد|without|\bno)\W{0,2}$", re.I)


def features(text):
    out = {"has": [k for k, p in HAS.items() if any(not NO_AFTER.search(text[m.end():m.end() + 24]) and not NO_BEFORE.search(text[max(0, m.start() - 10):m.start()]) for m in p.finditer(text))]}
    m = re.search(r"(?:عمر (?:العقار|المبنى|البناء)|(?:property|building) age|year built)\s*[:\-]?\s*\n?\s*(\d{1,4}|جديد|new)", text, re.I)
    if m:
        v = m.group(1)
        out["age"] = 0 if not v.isdigit() else datetime.now().year - int(v) if len(v) == 4 else int(v) if len(v) < 3 else None
    m = re.search(r"(?:عرض الشارع|street width)\s*[:\-]?\s*\n?\s*(\d{1,3})", text, re.I)
    if m and 4 <= int(m.group(1)) <= 120:
        out["street"] = int(m.group(1))
    m = re.search(r"(?:الواجهة|\bfac(?:ing|ade)\b)\s*[:\-]?\s*\n?\s*(شمال|جنوب|شرق|غرب|north|south|east|west)", text, re.I)
    if m:
        out["facing"] = {"شمال": "n", "جنوب": "s", "شرق": "e", "غرب": "w"}.get(m.group(1)) or m.group(1)[0].lower()
    return out


def labelled(lines, label, offset=1):
    """Only the value adjacent to a known field, never the next listing's description."""
    if label in lines:
        i = lines.index(label) + offset
        if 0 <= i < len(lines):
            return lines[i]
    return ""


def asking_price(value):
    """An explicit total, including compound Arabic amounts like مليون و 950 ألف."""
    value = re.sub(rf"\s*{CUR}$", "", value).strip()
    if re.fullmatch(r"(?:\d{1,3}(?:,\d{3})+|\d{5,9})", value):
        return int(value.replace(",", ""))
    value = value.replace("ألف", "الف")
    m = re.fullmatch(r"(?:(\d{1,3}(?:\.\d{1,6})?)\s*)?مليون(?:\s*و?\s*(\d{1,3})\s*الف)?", value)
    if m:
        return round(float(m[1] or 1) * 1_000_000 + int(m[2] or 0) * 1000)
    m = re.fullmatch(r"(\d{1,3}(?:\.\d+)?)\s*الف", value)
    return round(float(m[1]) * 1000) if m else None


def sakan_pin(r, lat, lng):
    # Some sellers leave the map at a city centre. Avoid reporting those as exact pins.
    city, district = r["city"], r["district"]
    if not city or not in_saudi(lat, lng):
        return
    distance = km(lat, lng, *CITIES[city][2:4])
    if distance < 0.5 or distance > 70:
        return
    if district and district[2] and km(lat, lng, *district[2:4]) > 5:
        return
    r["lat"], r["lng"] = round(lat, 5), round(lng, 5)


def listing_fields(r, src, lines, page):
    """Give explicitly labelled listing fields precedence over unstructured prose."""
    sid = src.get("id")
    if sid == "sakan":
        if any("no longer available" in line.lower() for line in lines[:30]):
            return False
        if labelled(lines, "Status").lower() in ("inactive", "sold", "rented", "expired"):
            return False
        # Sakan distinguishes parcel size from built-up area.
        size = re.fullmatch(rf"{NUM}\s*m²", labelled(lines[:90], "Size"))
        if size and 12 <= num(size[1]) <= 5_000_000:
            r["area"] = num(size[1])
        # The last component is a district, even if the city itself contains
        # a district name (e.g. Hafar Al-Batin, Al Yarmuk).
        address = next((line for line in lines[:25] if line.startswith("Saudi Arabia, ")), "")
        if address.count(",") == 3:
            name = address.rsplit(",", 1)[1].strip()
            r["district"] = district_by_name(r["city"], name) or r["district"]
        r["lat"] = r["lng"] = None
        pin = re.search(r"var show_exact_location\s*=\s*true;.{0,300}?new google\.maps\.LatLng\((\d+\.\d+),\s*(\d+\.\d+)\)", page, re.S)
        if pin and not re.search(r"var has_latLng\s*=\s*false", page):
            sakan_pin(r, float(pin[1]), float(pin[2]))
    elif sid == "daraa":
        # Other statuses include مُباعة (sold) and محجوزة (reserved).
        if labelled(lines, "حالة الشقة") != "متاحة":
            return False
        if "بعد خصم الدعم السكني" in lines:
            r["price"] = None
    elif sid == "aqar-salam":
        # The bare amount before the overview is the seller's price. Related
        # ads and the page footer also contain prices and district names.
        lines = lines[:lines.index("عقارات مشابهة")] if "عقارات مشابهة" in lines else lines
        if "نظرة عامة" not in lines or labelled(lines, "حالة العقار") not in ("جاهز", "جديد", "تحت الانشاء", "تحت الإنشاء"):
            return False
        amount = asking_price(labelled(lines, "نظرة عامة", -1))
        if not amount:
            for line in lines:
                m = re.fullmatch(r"(?:السعر(?: المطلوب)?|(?:ال)?مطلوب)\s*:?\s*(.+?)(?: صافي| نهائي)?", line)
                if m and (amount := asking_price(m[1])):
                    break
        r["price"] = amount
        r["type"] = first_type(labelled(lines, "نوع العقار").replace("أراضى", "أراضي")) or r["type"]
        field = labelled(lines, "نظرة عامة", -2)
        r["district"] = find_district(r["city"], field, lines[0])
        if not r["district"] and re.match(r"^(?:مخطط |جوهرة العروس)", field):
            r["district"] = [field, "", None, None]
        area = re.fullmatch(rf"{NUM}\s*(?:متر|م²|م)?", labelled(lines, "المساحة"))
        r["area"] = num(area[1]) if area and 12 <= num(area[1]) <= 5_000_000 else None
        for name, label in (("beds", "غرف نوم"), ("baths", "الحمام")):
            val = labelled(lines, label)
            r[name] = int(val) if val.isdigit() and 0 < int(val) < 40 else None
    elif sid == "amlak-al-ahsa":
        # Expired adverts remain in this sitemap. Ignore the table of other
        # available plots under the main listing.
        lines = lines[:lines.index("عروض المخطط")] if "عروض المخطط" in lines else lines
        expiry = labelled(lines, "ينتهي في:")
        if not re.fullmatch(r"20\d\d-\d\d-\d\d", expiry) or expiry < datetime.now(timezone.utc).date().isoformat():
            return False
        r["expires"] = expiry
        specs = lines[:lines.index("الحصول على المزيد من المعلومات")] if "الحصول على المزيد من المعلومات" in lines else lines
        r["type"] = first_type(labelled(specs, "نوع العقار")) or r["type"]
        r["purpose"] = purpose_of(labelled(specs, "نوع العقد")) or r["purpose"]
        area = num(labelled(specs, "المساحة"))
        r["area"] = area if area and 12 <= area <= 5_000_000 else None
        r["price"] = asking_price(labelled(specs, "السعر"))
        qualifier = labelled(specs, "السعر", 2)
        if "سوم" in qualifier:
            r["price"] = None
        if qualifier == "سعر المتر":
            unit = num(labelled(specs, "السعر"))
            r["price"] = round(unit * area) if unit and 0 < unit <= 60000 and r["area"] else None
        district = labelled(specs, "الحي").split(" /")[0]
        if district and district != "-":
            r["district"] = district_by_name(r["city"], district) or [district, "", None, None]
    elif sid == "saaei":
        # The project average (متوسط السعر) is not a unit price. The unit's
        # own price is next to its area above the specifications.
        unavailable = {"مباع", "مباعة", "محجوز", "محجوزة", "غير فعال", "منتهي", "منتهية"}
        if any(s in lines[:30] for s in ("استفسر عن المشروع", "استفسر عن المخطط")):
            return False
        if any(re.sub(r"[\u064b-\u0652]", "", l) in unavailable for l in lines[:20]):
            return False
        licence = labelled(lines, "ترخيص الاعلان", 3)
        if LICENCE.fullmatch(licence):
            r["licence"] = licence
        address = labelled(lines, "رخصة فال", 4).split(" - ")
        city = find_city(address[1]) if len(address) == 2 else None
        if city and re.fullmatch(r"[ء-ي0-9 ]{2,44}", address[0]):
            r["city"] = city
            r["district"] = district_by_name(r["city"], address[0]) or [address[0], "", None, None]
        # Plots in the same development can share a licence, area, map pin,
        # and price. The official block and plot numbers distinguish them.
        plot = re.search(r"قطعة (?:رقم )?(\d+)،? بلوك (\d+)\b", lines[0]) if lines else None
        if r["type"] == "land" and plot:
            r["plot"] = f"{plot[2]}/{plot[1]}"
            r["name"] = f"قطعة {plot[1]}، بلوك {plot[2]}"
        r["price"] = None
        if "المساحة الاجمالية" in lines:
            unit = lines[lines.index("المساحة الاجمالية"):]
            area = num(labelled(unit, "المساحة الاجمالية"))
            if not area or not 12 <= area <= 5_000_000:
                return False
            r["area"] = area
            for line in unit[:10]:
                m = re.fullmatch(rf"(السعر|سعر المتر)\s*:?\s*{NUM}\s*(?:{CUR})?", line)
                if m:
                    value = num(m[2])
                    if m[1] == "السعر":
                        r["price"] = round(value)
                    elif r["type"] == "land" and r["purpose"] == "sale" and 0 < value <= 60000:
                        r["price"] = round(value * area)
                    break
    return True


def extract(page, url, src):
    """Return a dict of facts, or None when the page is not a usable, live listing."""
    if src.get("id") == "alkhdair":
        from alkhdair import parse
        return parse(page, url, src)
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
    if any(re.search(r"SoldOut|OutOfStock|Discontinued", str(n.get("availability", ""))) for n in nodes) or re.fullmatch(r"(?i)\s*out of stock\s*", meta(page, "product:availability") or ""):
        return None
    named = [i for i, l in enumerate(lines) if i > 1 and h1 and l and (l in h1 or h1 in l) and len(l) > 4][:4]
    own = src.get("kind") != "project" and any(STATUS.search(l) for i in named for l in lines[max(2, i - 3):i + 6])      # project pages list the status of each unit
    if own or re.search(r"(?i)\bfully\s+(?:leased|sold|booked)\b", "\n".join(lines[:40])) or any(ALL_SOLD.search(l) for l in [*body, *(x for i in named for x in lines[max(2, i - 3):i])]) or re.search(r"\(\s*sold\s*\)|\bsold out\b|مباع بالكامل", f"{h1} {title}", re.I):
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

    # Land is often priced by the metre: "400 ريال (للمتر)". The total is what compares.
    metre = re.search(rf"{NUM}\s*(?:{CUR})?\s*[(/]?\s*(?:للمتر|لكل متر|per (?:sq\.? ?m|m²|m2|square met))", text, re.I) if r["purpose"] == "sale" and r["type"] == "land" else None
    if metre and r["area"] and 20 <= num(metre.group(1)) <= 60000 and (not r["price"] or r["price"] == round(num(metre.group(1)))):
        r["price"] = round(num(metre.group(1)) * r["area"])
    elif not r["price"]:
        label = re.search(r"(?m)^(?:السعر|سعر الوحدة|Price)\s*:?\s*\n?\s*(\d{1,3}(?:[,.]\d{3})+)\s*$", text)      # a labelled price without a currency
        r["price"] = int(re.sub(r"\D", "", label.group(1))) if label else None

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

    r["photos"] = photos(page, url, homes, src) if src["tier"] == "index" else []
    r.update(features("\n".join([desc, text])))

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
    if not listing_fields(r, src, lines, page):
        return None
    usable = r["type"] and r["purpose"] and city and (r["price"] or r["area"])
    return r if usable else None
