"""Government open data -> data/market.json (district prices used on every listing).

Sources: Ministry of Justice registered sales and REGA rent indicators, KSA Open
Data License. Reads the consolidated CSV files; run when a new quarter appears.

Usage: python build_market.py <folder with sales-YYYY-Qn.csv and rent-*.csv>
"""
import collections
import csv
import glob
import json
import statistics
import sys

from places import DISTRICTS, ROOT, _index, find_city, key

RENT_TYPES = {"شقة": "apartment", "دور": "floor", "فيلا": "villa", "استديو": "studio", "دوبلاكس": "duplex",
              "مكتب": "office", "محل": "shop"}
folder = sys.argv[1]


def number(v):
    try:
        return float(str(v).replace(",", "").strip())
    except ValueError:
        return 0.0


def rows(path):
    with open(path, encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            yield {(k or "").strip(): (v or "").strip() for k, v in r.items()}


def place(city_text, district_text):
    city = find_city(city_text)
    if not city:
        return None, None
    i = _index.get(city, {}).get(key(district_text))
    name = DISTRICTS[city][i][0] if i is not None else None
    return city, name


# Sales: residential deals, median price per square metre, last four quarters.
files = sorted(glob.glob(f"{folder}/sales-*.csv"))
recent, before = files[-4:], files[-8:-4]
sales = {"now": collections.defaultdict(list), "old": collections.defaultdict(list)}
count = 0
for era, group in (("now", recent), ("old", before)):
    for path in group:
        for r in rows(path):
            if r.get("تصنيف العقار") != "سكني" or number(r.get("عدد العقارات")) != 1:
                continue
            price, area = number(r["السعر"]), number(r["المساحة"])
            if price < 20000 or not 40 <= area <= 5000:
                continue
            ppm = price / area
            if not 50 <= ppm <= 60000:
                continue
            city, district = place(r["المدينة"], r["المدينة / الحي"].split("/")[-1])
            if city:
                count += 1
                sales[era][city, None].append(ppm)
                if district:
                    sales[era][city, district].append(ppm)

# Rents: contract-weighted average per type, latest two quarters.
rent = collections.defaultdict(lambda: [0.0, 0, 0.0, 0])
periods = set()
all_rent = [r for p in glob.glob(f"{folder}/rent-*.csv") for r in rows(p)]
stamp = sorted({(int(number(r["السنة"])), int(number(r["الربع"]))) for r in all_rent if r.get("السنة")})[-2:]
seen = set()
for r in all_rent:
    t = RENT_TYPES.get(r.get("نوع العقار", ""))
    when = (int(number(r.get("السنة"))), int(number(r.get("الربع"))))
    if not t or when not in stamp:
        continue
    avg = next((number(v) for k, v in r.items() if k.startswith("متوسط الايجار") and "متر" not in k), 0)
    ppm = next((number(v) for k, v in r.items() if k.startswith("متوسط الايجار") and "متر" in k), 0)
    n = int(number(r.get("عدد الصفقات")))
    sig = (when, r.get("المدينة"), r.get("الحي"), t, n, avg)
    if avg < 1000 or n < 1 or sig in seen:
        continue
    seen.add(sig)
    city, district = place(r["المدينة"], r["الحي"])
    if not city:
        continue
    for d in {None, district}:
        a = rent[city, d, t]
        a[0] += avg * n
        a[1] += n
        if ppm > 10:
            a[2] += ppm * n
            a[3] += n

out = {"sales": {}, "rent": {},
       "salesPeriod": [recent[0][-11:-4], recent[-1][-11:-4]],
       "rentPeriod": [f"{y}-Q{q}" for y, q in stamp], "deals": count}
for (city, d), v in sales["now"].items():
    if len(v) >= (5 if d else 20):
        prev = sales["old"].get((city, d), [])
        change = round((statistics.median(v) / statistics.median(prev) - 1) * 100) if len(prev) >= 10 and len(v) >= 10 else None
        out["sales"][f"{city}|{d or ''}"] = [round(statistics.median(v)), len(v), change]
for (city, d, t), (s, n, ps, pn) in rent.items():
    if n >= 5:
        out["rent"][f"{city}|{d or ''}|{t}"] = [round(s / n), round(ps / pn) if pn else None, n]
(ROOT / "data" / "market.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), "utf8")
print("deals used", count, "| sale areas", len(out["sales"]), "| rent rows", len(out["rent"]), out["salesPeriod"], out["rentPeriod"])
for k in ("riyadh|", "jeddah|", "riyadh|الملقا", "riyadh|النرجس"):
    print(k, out["sales"].get(k), {t: out["rent"].get(f"{k}|{t}") for t in ("apartment", "villa", "floor")})
