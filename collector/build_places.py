"""One-off: turn an OpenStreetMap district export into data/districts.json.

Usage: python build_places.py osm.json
"""
import json
import re
import sys

from places import CITIES, ROOT, key, km

# How far each built-up area reaches (km), so Al Malqa is Riyadh and not Diriyah.
REACH = {"riyadh": 32, "jeddah": 32, "makkah": 16, "madinah": 16, "dammam": 12, "khobar": 12, "ahsa": 16}
rows = {}
for e in json.load(open(sys.argv[1], encoding="utf8"))["elements"]:
    t = e["tags"]
    ar = t.get("name:ar") or t.get("name") or ""
    en = t.get("name:en") or (t.get("name") if re.search("[a-z]", t.get("name", ""), re.I) else "") or ""
    if not re.search(r"[\u0600-\u06ff]", ar):
        ar = ""
    pos = e.get("center") or e
    if not (ar or en) or "lat" not in pos:
        continue
    dist = {c: km(pos["lat"], pos["lon"], v[2], v[3]) for c, v in CITIES.items()}
    near = min(dist, key=lambda c: dist[c] - REACH.get(c, 5))
    if dist[near] > REACH.get(near, 5) + 25:
        continue
    ar = re.sub(r"^(حي|ضاحية)\s+", "", ar).strip()
    en = re.sub(r"\s+(District|Dist\.?|Neighborhood|Neighbourhood)$", "", en, flags=re.I).strip()
    if re.search(r"\d{3,}", ar + en) or len(ar + en) < 3:
        continue
    k = key(ar or en)
    old = rows.setdefault(near, {}).get(k)
    if not old or (en and not old[1]):
        rows[near][k] = [ar, en, round(pos["lat"], 5), round(pos["lon"], 5)]

out = {c: list(v.values()) for c, v in sorted(rows.items())}
(ROOT / "data").mkdir(exist_ok=True)
(ROOT / "data" / "districts.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), "utf8")
print({c: len(v) for c, v in out.items()}, "with English:", sum(bool(r[1]) for v in out.values() for r in v))
