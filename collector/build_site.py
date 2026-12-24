"""data/state.json.gz -> site/data/*.json : clean, deduplicated, benchmarked."""
import collections
import gzip
import hashlib
import json
import math
import re
import shutil
import statistics
from datetime import datetime, timezone

from places import CITIES, ROOT, find_district, km

OUT = ROOT / "site" / "data"
state = json.loads(gzip.decompress((ROOT / "data" / "state.json.gz").read_bytes()))
sources = json.loads((ROOT / "sources.json").read_text("utf8"))
market = json.loads((ROOT / "data" / "market.json").read_text("utf8"))
order = {s["id"]: i for i, s in enumerate(sources)}
YEAR = {"year": 1, "month": 12, "day": 365, None: 1}
dropped = collections.Counter()
today = datetime.now(timezone.utc).date().isoformat()

items = []
for url, page in state["pages"].items():
    r = page["rec"]
    if r and page["src"] in order:
        d = r["district"]
        if d and not d[2]:      # name known, position not: try the current lookup again
            r["district"] = find_district(r["city"], f"حي {d[0]}") or d
        items.append({**r, "src": order[page["src"]], "url": r["url"], "first": page["first"],
                      "date": next((x for x in (r["posted"], page["mod"][:10]) if x and re.match(r"20\d\d-\d\d-\d\d$", x) and x <= today), None)})
raw = len(items)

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
# A logo repeated across a site is not a photo of the property.
pics = collections.Counter((r["src"], r.get(f)) for r in items for f in ("photo", "photo2") if r.get(f))
for r in items:
    good = [r.get(f) for f in ("photo", "photo2") if r.get(f) and pics[r["src"], r[f]] <= 6 and "logo" not in r[f].lower()]
    r["photo"] = good[0] if good else None
    # Coordinates far from the named city are wrong.
    if r["lat"] and km(r["lat"], r["lng"], *CITIES[r["city"]][2:4]) > 70:
        r["lat"] = r["lng"] = None

# 2. Impossible or misread prices.
def yearly(r):
    return r["price"] * YEAR[r["period"]] if r["price"] else None


for r in items:
    y = yearly(r)
    if r["kind"] == "unit" and y:
        low, high = (3000, 6e6) if r["purpose"] == "rent" else (30000, 9e8)
        if not low <= y <= high:
            r["price"] = None
groups = collections.defaultdict(list)
for r in items:
    if r["kind"] == "unit" and r["price"] and r["area"]:
        groups[r["purpose"], r["type"], r["city"]].append(yearly(r) / r["area"])
mid = {k: statistics.median(v) for k, v in groups.items() if len(v) >= 10}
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
    if r["kind"] == "unit" and not (r["price"] or r["area"]):
        dropped["no price or area"] += 1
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
        buckets["L", r["licence"], r["purpose"]].append(i)
    if r["kind"] == "unit" and r["district"] and r["price"] and r["area"]:
        buckets["F", r["purpose"], r["type"], r["city"], r["district"][0], round(math.log(yearly(r)) / 0.05)].append(i)
matches = collections.Counter()
for k, idx in buckets.items():
    for x in range(len(idx)):
        for y in range(x + 1, min(len(idx), x + 60)):
            a, b = items[idx[x]], items[idx[y]]
            same_site = a["src"] == b["src"]
            if k[0] == "L":
                # One licence can cover a whole project, so units must also agree on size.
                ok = near(a["area"], b["area"], 0.02) and (same_price(a, b) or (not same_site and bool(a["area"])))
            else:
                ok = (not same_site and same_price(a, b) and near(a["area"], b["area"], 0.02)
                      and (a["beds"] == b["beds"] or not a["beds"] or not b["beds"])
                      and not (a["licence"] and b["licence"] and a["licence"] != b["licence"]))
            if ok and root(idx[x]) != root(idx[y]):
                parent[root(idx[y])] = root(idx[x])
                matches["licence" if k[0] == "L" else "fingerprint"] += 1

merged = collections.defaultdict(list)
for i in range(len(items)):
    merged[root(i)].append(items[i])


# Identical units in one development read as one listing with a count.
twins = {}
for k in list(merged):
    r = merged[k][0]
    if r["kind"] == "project":
        sig = (r["src"], r["name"], r["city"], r["price"])
    elif not (r["price"] and r["area"]):
        continue
    else:
        sig = (r["src"], r["purpose"], r["type"], r["city"], (r["district"] or [""])[0], r["price"], r["area"], r["beds"])
    if sig in twins:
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
        "approx", "src", "url", "photo", "licence", "first", "date", "odd", "name", "units", "also"]
rows, ids = [], set()
for group in merged.values():
    group.sort(key=lambda r: -fullness(r))
    best = dict(group[0])
    for other in group[1:]:
        for f in ("price", "area", "beds", "baths", "lat", "lng", "licence", "photo", "district"):
            if best[f] is None and not (f == "photo" and sources[best["src"]]["tier"] == "facts"):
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
        continue
    ids.add(lid)
    approx = 0
    if not best["lat"]:
        d = best["district"]
        spread = 0.004 if d and d[2] else 0.03
        base = (d[2], d[3]) if d and d[2] else CITIES[best["city"]][2:4]
        a, b = h.digest()[0] / 255 - 0.5, h.digest()[1] / 255 - 0.5
        best["lat"], best["lng"] = round(base[0] + a * spread, 5), round(base[1] + b * spread, 5)
        approx = 1 if d and d[2] else 2
    rows.append([lid, best["kind"], best["purpose"], best["type"], best["price"], best["period"], best["area"],
                 best["beds"], best["baths"], best["city"], place_id(best), best["lat"], best["lng"], approx,
                 best["src"], best["url"], best["photo"], best["licence"], min(r["first"] for r in group), best["date"], best["odd"],
                 best["name"], sum(o["src"] == best["src"] for o in group), also or 0])

# Newest first, by month the site last dated the ad; within a month, complete listings lead.
c = {k: i for i, k in enumerate(cols)}
rows.sort(key=lambda r: sum(r[c[f]] is not None for f in ("price", "photo", "beds", "area")), reverse=True)
rows.sort(key=lambda r: (r[c["date"]] or "")[:7], reverse=True)
rows.sort(key=lambda r: (r[c["odd"]], r[c["kind"]] == "project" and not r[c["price"]]))
live = collections.Counter(r[c["src"]] for r in rows)
for r in rows:
    for s, _ in r[c["also"]] or []:
        live[s] += 1

used_cities = sorted({r[c["city"]] for r in rows}, key=lambda k: -sum(r[c["city"]] == k for r in rows))


def dump(name, obj):
    (OUT / name).write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), "utf8")


dump("listings.json", {"at": state["at"], "cols": cols, "rows": rows, "places": places,
                       "cities": {k: [CITIES[k][0], CITIES[k][1], CITIES[k][2], CITIES[k][3]] for k in CITIES},
                       "used": used_cities})
dump("market.json", market)
report = state["sources"]
dump("sources.json", [{"name": s["name"], "ar": s.get("ar"), "cat": s["category"], "site": s["site"], "tier": s["tier"], "id": s["id"], "page": s.get("page"), "cities": s.get("cities"), "only": s.get("purpose"),
                       "embed": bool(s.get("embed") and state.get("frames", {}).get(s["id"], {}).get("ok", True)),
                       "why": s.get("why"), "live": live.get(i, 0), "status": report.get(s["id"], {}).get("status"),
                       "found": report.get(s["id"], {}).get("found")} for i, s in enumerate(sources)])
dump("status.json", {"at": state["at"], "built": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                     "listings": len(rows), "raw": raw, "merged": raw - sum(dropped.values()) - len(rows),
                     "matches": matches, "dropped": dropped, "sources": sum(v > 0 for v in live.values())})
shutil.copy(ROOT / "data" / "state.json.gz", OUT / "state.json.gz")
print(json.dumps(json.loads((OUT / "status.json").read_text()), indent=1))
print("rows", len(rows), "| cities", len(used_cities), "| places", len(places),
      "| bytes", (OUT / "listings.json").stat().st_size)
