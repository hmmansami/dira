"""Merge checked pages without reviving ads removed by a newer sitemap."""
import gzip
import json
import sys
from datetime import datetime
from pathlib import Path


def merge(live, seed):
    cutoff = datetime.fromisoformat(live["at"]).timestamp()
    taken = 0
    for url, page in seed["pages"].items():
        have = live["pages"].get(url)
        src = page["src"]
        # New sources have never been seen on the live site. For known ones
        # a missing URL in a later snapshot is a removal, even on a new deploy.
        minimum = have["at"] if have else (cutoff if src in live["sources"] else 0)
        # During deployment an older collector can finish just after a corrected
        # parser. Only prefer a recent correction for an ad that is still present.
        # Keep its modification stamp so the next run notices any intervening edit.
        corrected = (have and have.get("rec") and page["at"] >= cutoff - 1800
                     and page.get("v", 0) > have.get("v", 0))
        if corrected or page["at"] > minimum:
            live["pages"][url] = page
            taken += 1
    for src, report in seed["sources"].items():
        current = live["sources"].get(src)
        if not current or report.get("at", 0) > current.get("at", cutoff):
            live["sources"][src] = report
    live["at"] = max(live["at"], seed["at"])
    print("Merged", taken, "newer pages into", len(live["pages"]), "stored pages")
    return live


if __name__ == "__main__":
    live, seed = (json.loads(gzip.decompress(Path(f).read_bytes())) for f in sys.argv[1:3])
    result = merge(live, seed)
    Path(sys.argv[2]).write_bytes(gzip.compress(json.dumps(result, ensure_ascii=False).encode(), 6, mtime=0))
