"""Carry on from the live site's state, plus any page the repository's copy read more recently."""
import calendar
import gzip
import json
import sys
import time

live, mine = (json.loads(gzip.decompress(open(f, "rb").read())) for f in sys.argv[1:3])
seen = calendar.timegm(time.strptime(live["at"][:19], "%Y-%m-%dT%H:%M:%S"))
taken = 0
for url, page in mine["pages"].items():
    have = live["pages"].get(url)
    if page["at"] > (have["at"] if have else seen - 6 * 3600):
        live["pages"][url] = page
        taken += 1
open(sys.argv[2], "wb").write(gzip.compress(json.dumps(live, ensure_ascii=False).encode(), 6))
print("pages from the live site", len(live["pages"]) - taken, "| newer in the repository", taken)
