"""Saudi cities and districts: spelling, translation and coordinates.

Cities are listed here. Districts come from OpenStreetMap (data/districts.json,
ODbL), built once by build_places.py.
"""
import json
import math
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# key: (Arabic, English, lat, lng, extra spellings)
CITIES = {
    "riyadh": ("الرياض", "Riyadh", 24.7136, 46.6753, ["رياض"]),
    "jeddah": ("جدة", "Jeddah", 21.5433, 39.1728, ["جده", "jedda", "jidda"]),
    "makkah": ("مكة المكرمة", "Makkah", 21.4225, 39.8262, ["مكة", "مكه", "mecca", "makkah al mukarramah"]),
    "madinah": ("المدينة المنورة", "Madinah", 24.5247, 39.5692, ["المدينه المنوره", "المدينة المنوره", "medina", "al madinah"]),
    "dammam": ("الدمام", "Dammam", 26.4207, 50.0888, ["ad dammam", "al dammam"]),
    "khobar": ("الخبر", "Khobar", 26.2172, 50.1971, ["الخُبر", "al khobar", "alkhobar", "al-khobar"]),
    "dhahran": ("الظهران", "Dhahran", 26.2886, 50.1140, ["الضهران", "aldhahran"]),
    "taif": ("الطائف", "Taif", 21.2703, 40.4158, ["الطايف", "at taif", "al taif"]),
    "buraydah": ("بريدة", "Buraydah", 26.3260, 43.9750, ["بريده", "buraidah", "buraida"]),
    "unaizah": ("عنيزة", "Unaizah", 26.0844, 43.9936, ["عنيزه", "onaizah", "unayzah"]),
    "hail": ("حائل", "Hail", 27.5114, 41.7208, ["حايل", "ha'il"]),
    "tabuk": ("تبوك", "Tabuk", 28.3838, 36.5550, []),
    "abha": ("أبها", "Abha", 18.2164, 42.5053, ["ابها"]),
    "khamis-mushait": ("خميس مشيط", "Khamis Mushait", 18.3000, 42.7333, ["khamis mushayt", "خميس-مشيط"]),
    "jazan": ("جازان", "Jazan", 16.8892, 42.5511, ["جيزان", "jizan"]),
    "najran": ("نجران", "Najran", 17.5656, 44.2289, []),
    "jubail": ("الجبيل", "Jubail", 27.0174, 49.6225, ["al jubail"]),
    "ahsa": ("الأحساء", "Al Ahsa", 25.3830, 49.5870, ["الاحساء", "الهفوف", "المبرز", "hofuf", "al hasa", "al-ahsa"]),
    "qatif": ("القطيف", "Qatif", 26.5650, 49.9964, ["al qatif", "سيهات", "صفوى", "تاروت"]),
    "yanbu": ("ينبع", "Yanbu", 24.0895, 38.0618, []),
    "kharj": ("الخرج", "Al Kharj", 24.1556, 47.3120, ["al kharj"]),
    "diriyah": ("الدرعية", "Diriyah", 24.7370, 46.5750, ["الدرعيه", "ad diriyah"]),
    "sakaka": ("سكاكا", "Sakaka", 29.9697, 40.2064, ["skaka"]),
    "arar": ("عرعر", "Arar", 30.9753, 41.0381, []),
    "baha": ("الباحة", "Al Baha", 20.0129, 41.4677, ["الباحه", "al bahah"]),
    "hafar-al-batin": ("حفر الباطن", "Hafar Al Batin", 28.4328, 45.9708, ["hafr al batin"]),
    "rass": ("الرس", "Ar Rass", 25.8694, 43.4973, []),
    "majmaah": ("المجمعة", "Al Majmaah", 25.9040, 45.3440, ["المجمعه"]),
    "zulfi": ("الزلفي", "Az Zulfi", 26.2994, 44.8154, []),
    "bisha": ("بيشة", "Bisha", 20.0000, 42.6000, ["بيشه"]),
    "qunfudhah": ("القنفذة", "Al Qunfudhah", 19.1281, 41.0787, ["القنفذه"]),
    "rabigh": ("رابغ", "Rabigh", 22.7986, 39.0349, []),
    "kaec": ("مدينة الملك عبدالله الاقتصادية", "King Abdullah Economic City", 22.4040, 39.0920, ["king abdullah economic city"]),
    "duba": ("ضباء", "Duba", 27.3513, 35.6901, []),
    "alula": ("العلا", "AlUla", 26.6085, 37.9232, ["العُلا", "al ula"]),
    "ras-tanura": ("رأس تنورة", "Ras Tanura", 26.6440, 50.1590, ["راس تنورة", "راس تنوره"]),
    "khafji": ("الخفجي", "Al Khafji", 28.4391, 48.4913, []),
    "wadi-dawasir": ("وادي الدواسر", "Wadi Ad Dawasir", 20.4910, 44.8040, []),
    "dawadmi": ("الدوادمي", "Ad Dawadmi", 24.5077, 44.3924, []),
    "muzahmiyya": ("المزاحمية", "Al Muzahmiyya", 24.4700, 46.2700, ["المزاحميه"]),
    "red-sea": ("البحر الأحمر", "The Red Sea", 25.5400, 36.9500, ["red sea", "shura island"]),
}


def norm(s):
    """Fold Arabic and English spelling variants together."""
    s = (s or "").lower()
    s = re.sub(r"[\u064b-\u0652\u0640\u200e\u200f]", "", s)
    s = re.sub("[أإآٱ]", "ا", s).replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")
    s = re.sub(r"[^\w\u0600-\u06ff]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


ART = re.compile(r"^(ال|al |an |ar |as |at |ad |ash |adh |az |ath )")


def key(s):
    s = norm(s)
    s = re.sub(r"^(حي|district|dist|ضاحيه|مخطط) ", "", s)
    s = re.sub(r" (district|dist|neighborhood|neighbourhood|حي)$", "", s)
    s = ART.sub("", s).replace(" ", "")
    if re.match("[a-z]", s):        # Al Malqa = Al Malga, Olaya = Ulaya, Yasmeen = Yasmin
        for a, b in (("ee", "i"), ("oo", "u"), ("ou", "u"), ("[qg]", "k"), ("o", "u"), ("e", "i"), ("dh", "d"), (r"(.)\1", r"\1"), ("a?h?$", "")):
            s = re.sub(a, b, s)
    return s


_city = []
for _k, (_ar, _en, *_rest, _alts) in CITIES.items():
    for _name in [_ar, _en, *_alts]:
        _n = norm(_name)
        _city.append((_n, _k, re.compile(rf"(?:^|(?<=\s))[بفلو]?{re.escape(_n)}(?=\s|$)")))
_city.sort(key=lambda x: -len(x[0]))


def find_city(*texts):
    for t in texts:
        t = norm(t)
        if not t:
            continue
        hits = []
        for n, k, p in _city:
            m = p.search(t)
            if m:
                # "حي الرياض" or "طريق المدينة" is a district or road, not the city.
                if re.search(r"(?:حي|شارع|طريق|مخطط|street|road|st) $", t[:m.start()]):
                    continue
                hits.append((m.start(), -len(n), k))
        if hits:
            # Regions share names with their capitals: "Makkah, Jeddah" means Jeddah.
            if len({h[2] for h in hits}) > 1 and len(t) < 260:
                inner = [h for h in hits if h[2] not in REGIONS]
                hits = inner or [h for h in hits if h[2] != min(hits)[2]] if min(hits)[2] in REGIONS else hits
            return min(hits)[2]
    return None


REGIONS = {"riyadh", "makkah", "madinah", "tabuk", "hail", "jazan", "najran", "baha"}


def km(a, b, c, d):
    p = math.pi / 180
    h = 0.5 - math.cos((c - a) * p) / 2 + math.cos(a * p) * math.cos(c * p) * (1 - math.cos((d - b) * p)) / 2
    return 12742 * math.asin(math.sqrt(h))


_path = ROOT / "data" / "districts.json"
# {city: [[ar, en, lat, lng], ...]}
DISTRICTS = json.loads(_path.read_text("utf8")) if _path.exists() else {}
_index = {}
for _c, _rows in DISTRICTS.items():
    _d = _index[_c] = {}
    for _i, _row in enumerate(_rows):
        for _name in _row[:2]:
            if _name:
                _d.setdefault(key(_name), _i)

_AR = re.compile(r"(?:^|\s)[بلو]?(?:حي|بحي|لحي|ضاحية|ضاحيه)\s+((?:[\u0600-\u06ff0-9]+\s?){1,3})")
_EN = re.compile(r"((?:(?:al|an|ar|as|at|ad|ash|adh|az|ath)[ -])?[a-z']+(?: [a-z']+)?) (?:district|dist|neighborhood|neighbourhood)\b", re.I)


for _c, _d in _index.items():
    for _alt, _std in (("yasmin", "ياسمين"), ("malka", "ملقا"), ("nakhil", "نخيل"), ("rabi", "ربيع"), ("hamra", "حمراء")):
        if _std in _d:
            _d.setdefault(_alt, _d[_std])


def district_by_name(city, name):
    """Match one structured district field, preserving numbered districts."""
    if city == "riyadh":
        name = {"west naseem": "النسيم الغربي", "east naseem": "النسيم الشرقي"}.get(norm(name), name)
    i = _index.get(city, {}).get(key(name))
    return DISTRICTS[city][i] if i is not None else None


def find_district(city, *texts):
    """Return [Arabic, English, lat, lng] when the district is known, or a bare name."""
    idx = _index.get(city, {})
    loose = None
    for t in texts:
        if not t:
            continue
        flat = re.sub(r"[-_/|,،.()–—:]+", " , ", t)
        for m in list(_AR.finditer(flat)) + list(_EN.finditer(flat)):
            words = m.group(1).split()
            for n in range(len(words), 0, -1):
                hit = idx.get(key(" ".join(words[:n])))
                if hit is None and n < len(words):
                    hit = idx.get(key(" ".join(words[-n:])))
                if hit is not None:
                    return DISTRICTS[city][hit]
            if loose is None and re.search(r"[\u0600-\u06ff]", m.group(1)):
                first = words[0] if len(words[0]) > 3 else " ".join(words[:2])
                if not re.search("سكني|جديد|راقي|هادي|مميز|من|في", first):
                    loose = [first, "", None, None]
        # Names between separators ("Riyadh, Al Malqa") or closing a phrase ("... jeddah ar rawdah").
        for part in re.split(r"\s,\s|\sفي\s|\sin\s|\n", flat):
            words = re.sub(r"\d+", " ", part).split()
            if not words or len(part) > 90:
                continue
            for n in range(min(3, len(words)), 0, -1):
                tail = " ".join(words[-n:])
                if len(tail) > 3 and not find_city(tail):
                    hit = idx.get(key(tail))
                    if hit is not None:
                        return DISTRICTS[city][hit]
    return loose


# English spellings for districts the open data names only in Arabic.
ENGLISH = dict(x.split("=") for x in """المشرقية=Al Mashriqiyah|الشقه=Ash Shiqqah|الشقة=Ash Shiqqah|مخطط السلمان=As Salman|سلطانة=Sultanah|الجزيرة=Al Jazirah|الخبيبية=Al Khubaybiyah|النقيب=An Naqib|الإسكان=Al Iskan|البصر=Al Busr|البساتين=Al Basatin|الفرسان=Al Fursan|انقع=Anqa|البشر=Al Bishr
|ضراس=Dharas|الأخضر=Al Akhdar|العريضمي=Al Uraydhimi|التعليم=At Talim|المريدسية=Al Muraydisiyah|السبيعية=As Subayiyah|الافراح=Al Afrah|الندوة=An Nadwah|ريحة=Rihah|البيان=Al Bayan|الرحبة=Ar Rahbah|السويس=As Suways|السر=As Sirr|سما نجد=Sama Najd|المعارض=Al Maarid|النعيم=An Naim|النخبة=An Nukhbah
|القهيب=Al Quhayb|الرحاب=Ar Rihab|الحوية=Al Hawiyah|الأمواج=Al Amwaj|الهنية=Al Haniyah|مطار=Airport|الفروسية=Al Furusiyah|المعيزلة=Al Muayzilah|البحر=Al Bahar|محاسن=Mahasin|السلام=As Salam|البستان=Al Bustan|جلمودة=Jalmudah|إشبيلية=Ishbiliyah|الدفي=Ad Dafi|الهدا=Al Hada|الدوحه=Ad Dawhah|الدوحة=Ad Dawhah
|الصدفة=As Sadafah|الراكة=Ar Rakah|القصور=Al Qusur|السيف=As Sayf|قصر الخليج=Qasr Al Khalij|شاطي=Ash Shati|الشاطي=Ash Shati|الوسام=Al Wisam""".replace("\n", "").split("|"))
