"""Refuse to publish a broken build. Exits non-zero when something looks wrong."""
import collections
import gzip
import json
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
d = json.loads((root / "site/data/listings.json").read_text("utf8"))
state = json.loads(gzip.decompress((root / "data/state.json.gz").read_bytes()))
sources = json.loads((root / "sources.json").read_text("utf8"))
c = {k: i for i, k in enumerate(d["cols"])}
rows, bad = d["rows"], []


def need(ok, msg):
    print(("ok    " if ok else "FAIL  ") + msg)
    if not ok:
        bad.append(msg)


last = Path("/tmp/last-status.json")     # what is live now, saved by the hourly job
if last.exists():
    before = json.loads(last.read_text("utf8")).get("listings", 0)
    need(len(rows) >= 0.6 * before, f"no sudden loss of listings ({before} before, {len(rows)} now)")
blocked = {i for i, s in enumerate(sources) if s["tier"] in ("handoff", "none")}
facts_only = {i for i, s in enumerate(sources) if s["tier"] == "facts"}
need(len(rows) >= 1500, f"{len(rows)} listings (at least 1500)")
need(len({r[c['src']] for r in rows}) >= 20, f"{len({r[c['src']] for r in rows})} sources contributing (at least 20)")
need(len({r[c['id']] for r in rows}) == len(rows), "every listing id is unique")
need(all(r[c["url"]].startswith("https://") or r[c["url"]].startswith("http://") for r in rows), "every listing links to its source")
need(not any(r[c["src"]] in blocked for r in rows), "nothing from a source that forbids collection")
need(not any(r[c["photo"]] for r in rows if r[c["src"]] in facts_only), "no photos from facts-only sources")
page = (root / "site/index.html").read_text("utf8")
more = json.loads((root / "site/data/more.json").read_text("utf8"))
need("google" not in re.search(r"Content-Security-Policy[^>]*>", page)[0].replace("fonts.googleapis.com", ""), "Google's code can't run on the main page")
app = (root / "site/app.js").read_text("utf8")
need(not any(x in page + app for x in ("portals.html", "cse.google.com", "syndicatedsearch.goog")),
     "no external search or separate results page")
need(not (root / "site/portals.html").exists(), "no second search interface")
need(len({r[c["url"]] for r in rows}) == len(rows), "every primary ad URL is unique")
status = json.loads((root / "site/data/status.json").read_text("utf8"))
need(status["units"] == sum(r[c["kind"]] == "unit" for r in rows)
     and status["units"] + status["projects"] == len(rows), "individual listings counted separately from projects")
need(all(r[c["lat"]:c["lng"]+1] == (d["places"][r[c["place"]]][3:5] if r[c["approx"]] == 1 else d["cities"][r[c["city"]]][2:4])
         for r in rows if r[c["approx"]]), "approximate positions use shared district or city coordinates")
from datetime import datetime, timezone
today = datetime.now(timezone.utc).date().isoformat()
need(all(not rec.get("expires") or rec["expires"] >= today
         for r in rows for rec in [state["pages"][r[c["url"]]]["rec"]]), "no known expired primary listings")
need(not any(more.get(r[0], {}).get("p") for r in rows if r[c["src"]] in facts_only), "no galleries from facts-only sources")
need(not any(u and re.search(r"logo|og-image|ad-cards|aqar\.fm|\{", u, re.I) for r in rows for u in [r[c["photo"]], *more.get(r[0], {}).get("p", [])]), "no logos, text cards or pictures from sites that refuse")
need(sum(bool(r[c["photo"]]) for r in rows) > 0.45 * len(rows), "almost half the listings or more have a photo")
need(all(r[c["price"]] or r[c["photo"]] for r in rows if r[c["kind"]] == "unit"), "every home has a price or a photo")
need(all(16 < r[c["lat"]] < 33 and 34 < r[c["lng"]] < 56 for r in rows), "every point is in Saudi Arabia")
need(all(r[c["price"]] is None or r[c["price"]] >= 100 for r in rows), "no nonsense prices")
lic = collections.Counter((r[c["licence"]], r[c["purpose"]], r[c["price"]], r[c["area"]], r[c["plot"]]) for r in rows if r[c["licence"]] and r[c["price"]] and r[c["area"]])
need(all(v == 1 for v in lic.values()), "no repeated licence, price, size and parcel")
text = json.dumps(rows, ensure_ascii=False)
need(not re.search(r'(?<!\d)(?:\+?966|0)5\d{8}(?!\d)', re.sub(r'https?://[^"]+', "", text)), "no phone numbers published")
sys.exit(1 if bad else 0)
