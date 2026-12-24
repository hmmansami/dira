"""Print field coverage and samples from the current state, for checking by eye."""
import collections, gzip, json, sys
from pathlib import Path
s = json.loads(gzip.decompress((Path(__file__).resolve().parent.parent / "data/state.json.gz").read_bytes()))
by = collections.defaultdict(list)
for u, p in s["pages"].items():
    by[p["src"]].append((u, p["rec"]))
F = ["type", "purpose", "price", "area", "beds", "city", "district", "lat", "licence", "photo"]
want, n = set(sys.argv[2:]), int(sys.argv[1]) if len(sys.argv) > 1 else 0
for k, v in sorted(by.items(), key=lambda x: -len(x[1])):
    if want and k not in want:
        continue
    g = [r for _, r in v if r]
    print(f"{k[:30]:30} pages={len(v):5} live={len(g):5}", " ".join(f"{f}:{round(100 * sum(r.get(f) is not None for r in g) / max(1, len(g)))}" for f in F))
    for u, r in [x for x in v if x[1]][:n]:
        print("    ", [r["name"], *[(r[f][0] if f == "district" and r[f] else r[f]) for f in F[:9]]], u[-60:])
    for u in [u for u, r in v if not r][:n]:
        print("     none:", u[-90:])
