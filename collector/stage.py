"""Package a single-request first paint from the same verified inventory as search."""
import base64
import collections
import hashlib
import json
from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
PUBLIC = ROOT / ".publish"


def render():
    data = json.loads((SITE / "data/listings.json").read_text("utf8"))
    sources = json.loads((SITE / "data/sources.json").read_text("utf8"))
    rows = data.pop("rows")
    c = {key: i for i, key in enumerate(data["cols"])}
    # Match the browser's stable "best" sort, including its source rotation.
    counts = collections.Counter()
    ranked = []
    for i, row in enumerate(rows):
        src = row[c["src"]]
        ranked.append((i + 225 * counts[src], row))
        counts[src] += 1
    first = [r for _, r in sorted(ranked, key=lambda pair: pair[0])[:8]]
    # Sparse lookup tables retain production ids without shipping the full directory twice.
    def subset(table, field):
        wanted = {r[c[field]] for r in first}
        return [obj if i in wanted else None for i, obj in enumerate(table)]

    data.update(rows=first, total=len(rows), projects=sum(r[c["kind"]] == "project" for r in rows),
                sources=[{k: s.get(k) for k in ("name", "ar", "tier", "big", "plans", "live")} for s in sources],
                sourceCount=sum(bool(s["live"]) for s in sources), places=subset(data["places"], "place"))
    preview = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    html = (SITE / "index.html").read_text("utf8")
    js = (SITE / "app.js").read_text("utf8")
    css = (SITE / "app.css").read_text("utf8")
    if "</script" in js.lower() or "</style" in css.lower() or "<!--DIRA_PREVIEW-->" not in html:
        raise ValueError("Cannot safely inline assets")
    digest = base64.b64encode(hashlib.sha256(js.encode()).digest()).decode()
    html = html.replace("script-src 'self'", f"script-src 'self' 'sha256-{digest}'")
    html = html.replace('<link rel="modulepreload" href="app.js">', '')
    html = html.replace('<link rel="stylesheet" href="app.css">', f"<style>{css}</style>")
    html = html.replace("<!--DIRA_PREVIEW-->", f'<script id="preview" type="application/json">{preview}</script>')
    html = html.replace('<script src="app.js" type="module"></script>', f'<script type="module">{js}</script>')
    if 'src="app.js"' in html or f"'sha256-{digest}'" not in html:
        raise ValueError("Check production template and CSP")
    return html


if __name__ == "__main__":
    page = render()
    PUBLIC.mkdir(exist_ok=True)
    (PUBLIC / "index.html").write_text(page, "utf8")
    shutil.copyfile(SITE / "icon.svg", PUBLIC / "icon.svg")
    shutil.copytree(SITE / "data", PUBLIC / "data", dirs_exist_ok=True)
    print("Published HTML bytes", len(page.encode()))
