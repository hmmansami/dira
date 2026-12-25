"""data/state.json.gz -> site/data/*.json : clean, deduplicated, benchmarked."""
import collections
import gzip
import hashlib
import json
import math
import re
import shutil
import statistics
from datetime import datetime, timedelta, timezone

from version import PARSER
from places import CITIES, ENGLISH, ROOT, find_district, km

OUT = ROOT / "site" / "data"
state = json.loads(gzip.decompress((ROOT / "data" / "state.json.gz").read_bytes()))
sources = json.loads((ROOT / "sources.json").read_text("utf8"))
market = json.loads((ROOT / "data" / "market.json").read_text("utf8"))
order = {s["id"]: i for i, s in enumerate(sources) if s["tier"] in {"index", "facts"}}
YEAR = {"year": 1, "month": 12, "day": 365, None: 1}
dropped = collections.Counter()
today = datetime.now(timezone(timedelta(hours=3))).date().isoformat()
stale_before = (datetime.now(timezone.utc) - timedelta(days=10)).timestamp()

items = []
for url, page in state["pages"].items():
    r = page["rec"]
    if r and page["src"] in order:
        if r.get("expires") and r["expires"] < today:
            dropped["expired"] += 1
            continue
        if page["at"] < stale_before:
            dropped["verification overdue"] += 1
            continue
        src = sources[order[page["src"]]]
        if page.get("v", 0) < PARSER + src.get("rev", 0):
            if src.get("currentOnly"):
                dropped["awaiting status verification"] += 1
                continue
            if src.get("priceRequiresCurrent"):
                r["price"] = None
        if src["tier"] == "facts":
            r["photos"] = []
        d = r["district"]
        if d and not d[2]:      # name known, position not: try the current lookup again
            name = re.sub(r"^ح[يى] ", "", d[0]).replace("الملقاه", "الملقا")
            found = find_district(r["city"], f"حي {name}") or d
            r["district"] = found if found[1] else [name, ENGLISH.get(name, ""), *found[2:]]
        if sources[order[page["src"]]].get("strict") and "has" not in r:
            continue                # read before sold homes could be recognised there: wait until it is read again
        if sources[order[page["src"]]].get("purpose"):
            r["purpose"] = sources[order[page["src"]]]["purpose"]
            r["period"] = r["period"] or ("year" if r["purpose"] == "rent" else None)
        if r["kind"] == "project":      # room counts on a project page belong to different homes
            r["baths"], r["beds"] = None, r["beds"] if (r["beds"] or 9) <= 6 else None
        items.append({**r, "src": order[page["src"]], "url": r["url"], "first": page["first"], "checked": page["at"],
                      "date": next((x for x in (r["posted"], page["mod"][:10]) if x and re.match(r"20\d\d-\d\d-\d\d$", x) and x <= today), None)})
raw = len(items) + sum(dropped.values())

# 1. An office address repeated across a site is not the property's location.
spots = collections.defaultdict(list)
for r in items:
    if r["lat"]:
        spots[r["src"], round(r["lat"], 4), round(r["lng"], 4)].append(r)
per_site = collections.Counter(r["src"] for r in items)
for (src, *_), group in spots.items():
    areas = {(r["city"], (r["district"] or [""])[0]) for r in group}
    if len(areas) > 2 or (len(group) > 12 and len(group) > 0.25 * per_site[src]):
        for r in group:
            r["lat"] = r["lng"] = None
# A picture belongs to one listing. Logos, banners and "more homes" pictures appear on many pages.
def shots(r):
    out = {}
    for u in r["photos"] if "photos" in r else (r.get("photo"), r.get("photo2")):      # pages read before galleries had two at most
        if u:
            out.setdefault(re.sub(r"(_w\d+)?\.\w{3,4}$", "", u.split("?")[0]), u)        # the same picture in another format
    return list(out.values())


pics = collections.Counter((r["src"], u) for r in items for u in set(shots(r)))
first = collections.Counter((r["src"], shots(r)[0]) for r in items if shots(r))
for r in items:
    mine = [] if sources[r["src"]].get("signs") else shots(r)       # its pictures are "for sale" signs
    r["photos"] = [u for n, u in enumerate(mine) if pics[r["src"], u] <= 6 and not re.search(r"logo|\{|og-image|ad-cards|aqar\.fm|[?&]media=", u, re.I) and (n == 0 or not first[r["src"], u])][:10]
    r["photo"] = r["photos"][0] if r["photos"] else None
# A feature that every page of a site mentions is part of its template, not a fact about the home.
said, pages_of = collections.Counter(), collections.Counter()
for r in items:
    pages_of[r["src"]] += "has" in r
    said.update((r["src"], k) for k in r.get("has") or [])
for r in items:
    r["has"] = [k for k in r.get("has") or [] if pages_of[r["src"]] < 20 or said[r["src"], k] < 0.9 * pages_of[r["src"]]]
for r in items:
    # Coordinates far from the named city are wrong.
    if r["lat"] and (km(r["lat"], r["lng"], *CITIES[r["city"]][2:4]) > 70 or
                     (r["lat"], r["lng"]) == CITIES[r["city"]][2:4]):
        r["lat"] = r["lng"] = None

# 2. Impossible or misread prices.
def yearly(r):
    return r["price"] * YEAR[r["period"]] if r["price"] else None


for r in items:
    y = yearly(r)
    if y:
        low, high = (3000, 6e6) if r["purpose"] == "rent" else (30000, 9e8)
        if not low <= y <= high:
            r["price"] = None
groups = collections.defaultdict(list)
for r in items:
    if r["kind"] == "unit" and r["price"] and r["area"]:
        groups[r["purpose"], r["type"], r["city"]].append(yearly(r) / r["area"])
mid = {k: statistics.median(v) for k, v in groups.items() if len(v) >= 10}
OLD = (datetime.now(timezone.utc) - timedelta(days=548)).strftime("%Y-%m-%d")
kept = []
for r in items:
    r["odd"] = 0
    m = mid.get((r["purpose"], r["type"], r["city"]))
    if m and r["price"] and r["area"] and r["kind"] == "unit":
        ratio = yearly(r) / r["area"] / m
        if ratio > 12 or ratio < 1 / 12:
            dropped["impossible price for its size"] += 1
            continue
        r["odd"] = int(ratio > 4 or ratio < 1 / 4)
    if r["kind"] == "unit" and not r["price"] and not (r["photo"] and r["area"]):
        dropped["too little to judge it by"] += 1      # no price, and no picture or size either
        continue
    if r["kind"] == "unit" and r["date"] and r["date"] < OLD:
        dropped["ad older than 18 months"] += 1
        continue
    kept.append(r)
items = kept

# 3. Duplicates. REGA's ad licence number is an exact match across sites.
parent = list(range(len(items)))


def root(i):
    while parent[i] != i:
        parent[i] = parent[parent[i]]
        i = parent[i]
    return i


def near(a, b, tol):
    return a == b or (a and b and abs(a - b) <= tol * max(a, b))


def same_price(a, b):
    return near(yearly(a), yearly(b), 0.02)


buckets = collections.defaultdict(list)
for i, r in enumerate(items):
    if r["licence"]:
        buckets["L", r["licence"], r["purpose"], r.get("plot")].append(i)
    if r["kind"] == "unit" and r["price"] and r["area"]:
        # Strong location or shared gallery evidence, including units with no named district.
        key = (r["purpose"], r["type"], r["city"], r["area"], yearly(r))
        if r["lat"]:
            buckets[("G", round(r["lat"], 4), round(r["lng"], 4), *key)].append(i)
        for photo in r["photos"][:3]:
            buckets[("P", photo.split("?")[0], *key)].append(i)
    if r["kind"] == "unit" and r["district"] and r["price"] and r["area"]:
        buckets["F", r["purpose"], r["type"], r["city"], r["district"][0], round(math.log(yearly(r)) / 0.05)].append(i)
matches = collections.Counter()
for k, idx in buckets.items():
    for x in range(len(idx)):
        for y in range(x + 1, min(len(idx), x + 60)):
            a, b = items[idx[x]], items[idx[y]]
            same_site = a["src"] == b["src"]
            if a["kind"] != b["kind"] or a.get("plot") != b.get("plot"):
                continue
            if k[0] == "L":
                # One licence can cover a whole project, so units must also agree on size.
                ok = near(a["area"], b["area"], 0.02) and (same_price(a, b) or (not same_site and bool(a["area"])))
            elif a["lat"] and b["lat"] and km(a["lat"], a["lng"], b["lat"], b["lng"]) > 0.15:
                continue
            elif k[0] in ("G", "P"):
                ok = (a["beds"] == b["beds"] and not (a["licence"] and b["licence"] and a["licence"] != b["licence"])
                      and (k[0] == "P" or not same_site))
            else:
                ok = (not same_site and same_price(a, b) and near(a["area"], b["area"], 0.02)
                      and (a["beds"] == b["beds"] or not a["beds"] or not b["beds"])
                      and not (a["licence"] and b["licence"] and a["licence"] != b["licence"]))
            if ok and root(idx[x]) != root(idx[y]):
                parent[root(idx[y])] = root(idx[x])
                matches[{"G": "coordinates", "L": "licence", "P": "photo URL", "F": "fingerprint"}[k[0]]] += 1

merged = collections.defaultdict(list)
for i in range(len(items)):
    merged[root(i)].append(items[i])


# Identical units in one development read as one listing with a count.
twins = {}
for k in list(merged):
    r = merged[k][0]
    if r["kind"] == "project":
        sig = (r["src"], r["name"], r["city"], r["price"])
    elif not r["area"] or not (r["price"] or (r["src"] == order.get("saaei") and not r.get("plot"))):
        continue
    else:
        sig = (r["src"], r["purpose"], r["type"], r["city"], (r["district"] or [""])[0], r["price"], r["area"], r["beds"],
               r["period"], r.get("plot"), round(r["lat"], 3) if r["lat"] else None, round(r["lng"], 3) if r["lng"] else None)
    # Matching galleries corroborate repeated ads. Numbered plots remain separate.
    look = r["kind"] == "unit" and r["photo"] and r["price"] and ("photo", r["src"], r["purpose"], r["type"], r["period"], r["city"],
        (r["district"] or [""])[0], r["beds"], r["photo"], r["area"], r.get("plot"))
    if sig not in twins and look and look in twins:
        sig = look
    if look:
        twins[look] = twins.get(sig, k)
    if sig in twins and twins[sig] != k:
        merged[twins[sig]].extend(merged.pop(k))
    else:
        twins[sig] = k


def fullness(r):
    return sum(r[f] is not None for f in ("price", "area", "beds", "baths", "lat", "licence", "photo", "district"))


# 4. Publish.
OUT.mkdir(parents=True, exist_ok=True)
places, place_ix = [], {}


def place_id(r):
    d = r["district"]
    if not d:
        return -1
    k = (r["city"], d[0] or d[1])
    if k not in place_ix:
        place_ix[k] = len(places)
        places.append([r["city"], d[0], d[1], d[2], d[3]])
    return place_ix[k]


cols = ["id", "kind", "purpose", "type", "price", "period", "area", "beds", "baths", "city", "place", "lat", "lng",
        "approx", "src", "url", "photo", "licence", "first", "date", "odd", "name", "units", "also", "plot", "checked", "posted"]
rows, ids, more = [], set(), {}
for group in merged.values():
    group.sort(key=lambda r: (not r["photos"], -fullness(r), r["price"] or 0))
    best = dict(group[0])
    for other in group[1:]:
        best["has"] = best["has"] + [k for k in other["has"] if k not in best["has"]] if other["src"] != best["src"] else best["has"]
        for f in ("price", "area", "beds", "baths", "lat", "lng", "licence", "district"):
            if best[f] is None:
                best[f] = other[f]
                if f == "price":
                    best["period"] = other["period"]
    seen = {best["src"]}
    also = []
    for o in group[1:]:
        if o["src"] not in seen:
            seen.add(o["src"])
            also.append([o["src"], o["url"]])
    h = hashlib.sha1(best["url"].encode())
    lid = h.hexdigest()[:9]
    if lid in ids:
        # Keep old links stable while resolving any truncated-id collision.
        lid = h.hexdigest()[:16]
        if lid in ids:
            raise ValueError("Repeated canonical URL " + best["url"])
    ids.add(lid)
    approx = 0
    if not best["lat"]:
        d = best["district"]
        # Plot a labelled shared center, never invent a street address or a random offset.
        best["lat"], best["lng"] = (d[2], d[3]) if d and d[2] else CITIES[best["city"]][2:4]
        approx = 1 if d and d[2] else 2
    extra = {"p": best["photos"][1:], "h": best["has"], **{k[0]: best[k] for k in ("age", "street", "facing") if best.get(k) is not None}}
    if any(v or v == 0 for v in extra.values()):
        more[lid] = {k: v for k, v in extra.items() if v or v == 0}
    rows.append([lid, best["kind"], best["purpose"], best["type"], best["price"], best["period"], best["area"],
                 best["beds"], best["baths"], best["city"], place_id(best), best["lat"], best["lng"], approx,
                 best["src"], best["url"], best["photo"], best["licence"], min(r["first"] for r in group), best["date"], best["odd"],
                 best["name"], sum(o["src"] == best["src"] for o in group), also or 0, best.get("plot"), best["checked"], int(bool(best["posted"] and best["posted"] == best["date"]))])

# The order people see first: real pictures, a price, full details, recent. Oddly priced ads go last.
c = {k: i for i, k in enumerate(cols)}


def best(r):
    g, x = (lambda k: r[c[k]]), more.get(r[0], {})
    pics = (2 if sources[g("src")].get("plans") or sources[g("src")].get("posters") else 3.5) + min(1.5, len(x.get("p", [])) / 4) if g("photo") else 0
    days = (datetime.now(timezone.utc).date() - datetime.strptime(g("date"), "%Y-%m-%d").date()).days if g("date") else 200
    fresh = 1.5 if days <= 14 else 1 if days <= 60 else 0.5 if days <= 180 else 0 if days <= 365 else -1
    return (pics + (1.5 if not g("approx") else 0) + (3 if g("price") else 0) + (g("beds") is not None or g("type") in ("land", "warehouse", "shop", "office", "farm")) + bool(g("area"))
            + 0.5 * (g("baths") is not None) + min(0.8, 0.2 * len(x.get("h", []))) + fresh - 6 * g("odd") - 1.5 * (g("kind") == "project" and not g("price")))


rows.sort(key=lambda r: (-best(r), r[0]))
live = collections.Counter(r[c["src"]] for r in rows)
for r in rows:
    for s, _ in r[c["also"]] or []:
        live[s] += 1

city_counts = collections.Counter(r[c["city"]] for r in rows)
used_cities = [city for city, _ in city_counts.most_common()]
units = [r for r in rows if r[c["kind"]] == "unit"]
coverage = {"units": len(units), "projects": len(rows) - len(units),
            "unitsWithPrice": sum(bool(r[c["price"]]) for r in units),
            "unitsWithPhoto": sum(bool(r[c["photo"]]) for r in units),
            "unitsWithPhotoAndPrice": sum(bool(r[c["price"]] and r[c["photo"]]) for r in units),
            "unitsWithSourcePin": sum(not r[c["approx"]] for r in units),
            "unitsWithPhotoPriceAndSourcePin": sum(bool(r[c["price"]] and r[c["photo"]] and not r[c["approx"]]) for r in units),
            "unitCities": len({r[c["city"]] for r in units})}


def dump(name, obj):
    (OUT / name).write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), "utf8")


dump("listings.json", {"at": state["at"], "cols": cols, "rows": rows, "places": places,
                       "cities": {k: [CITIES[k][0], CITIES[k][1], CITIES[k][2], CITIES[k][3]] for k in CITIES},
                       "used": used_cities})
dump("market.json", market)
dump("more.json", more)              # extra pictures and features: loaded after the first homes are on screen
report = state["sources"]
dump("sources.json", [{"name": s["name"], "ar": s.get("ar"), "cat": s["category"], "site": s["site"], "tier": s["tier"], "id": s["id"], "page": s.get("page"), "cities": s.get("cities"), "only": s.get("purpose"),
                       "plans": bool(s.get("plans")), "big": bool(s.get("big")),
                       "why": s.get("why"), "live": live.get(i, 0), "status": report.get(s["id"], {}).get("status"),
                       "found": report.get(s["id"], {}).get("found")} for i, s in enumerate(sources)])
dump("status.json", {"at": state["at"], "built": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                     "listings": len(rows), **coverage, "raw": raw, "merged": raw - sum(dropped.values()) - len(rows),
                     "matches": matches, "dropped": dropped, "sources": sum(v > 0 for v in live.values())})
shutil.copy(ROOT / "data" / "state.json.gz", OUT / "state.json.gz")
print(json.dumps(json.loads((OUT / "status.json").read_text()), indent=1))
print("rows", len(rows), "| cities", len(used_cities), "| places", len(places),
      "| bytes", (OUT / "listings.json").stat().st_size)
