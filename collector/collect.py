"""Collect listings the light way.

1. Read each site's own sitemap (the list it publishes for crawlers).
2. Compare with last run, and fetch only pages that are new or changed.
3. Parse facts, drop listings the site has removed.

Polite by design: identifies itself, obeys robots.txt and Content-Signal, a few
requests at a time per site, and stops at a site the moment it is refused.
"""
import argparse
import asyncio
import gzip
import json
import re
import time
import zlib
from concurrent.futures import ProcessPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import unquote, urljoin, urlparse, urlsplit

import httpx

from extract import extract
from version import PARSER

ROOT = Path(__file__).resolve().parent.parent
STATE = ROOT / "data" / "state.json.gz"
UA = "PropertyIndexBot/1.0 (respects robots.txt)"
PER_SITE = 4          # simultaneous requests to one site
GAP = 0.25            # seconds between request starts to one site
RECHECK_DAYS = 7      # backup when lastmod is supplied
ROLLING_LIMIT = 120   # per site per pass, in addition to new/changed pages
OVERRIDE = None       # --again
AGAIN = 400           # but at most this many unchanged pages per site and run, so nobody is asked for everything at once
GRACE_DAYS = 3        # keep listings this long when a site is unreachable
GENERIC = r"/(projects?|propert(?:y|ies)|units?|developments?|communities|portfolio|compounds|المشاريع|مشاريع|مشروع|مشاريعنا|عقارات)/[^/?]+/?$"


class Refused(Exception):
    pass


class Browser:
    """Used only for public pages that arrive as an empty shell and draw themselves with JavaScript."""

    def __init__(self, budget, deadline):
        self.deadline = deadline
        self.left, self.pw, self.ctx, self.lock, self.sem = budget, None, None, asyncio.Lock(), asyncio.Semaphore(8)

    async def html(self, url, settle=250, more=""):
        """The page as a visitor sees it. `more` is the text of a "load more" button to press until the list is complete."""
        async with self.sem:
            if self.left <= 0 or time.monotonic() > self.deadline:
                return None
            self.left -= 1
            async with self.lock:
                if not self.ctx:
                    try:
                        from playwright.async_api import async_playwright
                    except ImportError:
                        self.left = 0
                        return None
                    self.pw = await async_playwright().start()
                    self.app = await self.pw.chromium.launch(channel="chrome", headless=True)
                    self.ctx = await self.app.new_context(user_agent=UA, locale="ar-SA")
                    await self.ctx.route(re.compile(r"\.(png|jpe?g|webp|gif|svg|woff2?|mp4|css)(\?|$)"), lambda r: r.abort())
            page = await self.ctx.new_page()
            try:
                await page.goto(url, wait_until="domcontentloaded", timeout=9000)
                await page.wait_for_function("document.body.innerText.length > 350 && !/جارٍ التحميل/.test(document.body.innerText)", timeout=6000)
                await page.wait_for_timeout(settle)
                for _ in range(60 if more else 0):
                    button = page.get_by_text(more, exact=True).first
                    try:
                        await button.click(timeout=5000)      # waits while the next part of the list loads
                        await page.wait_for_timeout(400)
                    except Exception:
                        break                                 # the button is gone: that was the whole list
                return await page.content()
            except Exception:
                return ""           # preserve the previous record on a rendering failure
            finally:
                await page.close()

    async def close(self):
        try:
            if self.ctx:
                await self.ctx.close()
        finally:
            try:
                if hasattr(self, "app"):
                    await self.app.close()
            finally:
                if self.pw:
                    await self.pw.stop()


def due(url, page, now):
    """Spread work across hosts and time. A sitemap without dates needs faster polling."""
    if not page["mod"]:
        return now - page["at"] > (12 + zlib.crc32(url.encode()) % 12) * 3600
    return now - page["at"] > (RECHECK_DAYS - 3 + zlib.crc32(url.encode()) % 600 / 100) * 86400


def is_shell(page):
    body = re.sub(r"(?is)<(script|style|noscript|svg)\b[^>]*>.*?</\1>|<!--.*?-->|<head.*?</head>", "", page)
    return len(re.sub(r"<[^>]+>|\s+", " ", body).strip()) < 300


def origin_matches(src, url):
    p = urlsplit(url)
    return (p.scheme in ("https", "http") and p.netloc.lower().removeprefix("www.") ==
            src["site"].lower().removeprefix("www."))


def robots_group(txt):
    """Select the named crawler group in preference to the wildcard group."""
    groups = []
    names, directives = [], []
    for raw in txt.splitlines():
        key, sep, val = raw.split("#", 1)[0].partition(":")
        if not sep:
            continue
        key, val = key.strip().lower(), val.strip()
        if key == "user-agent":
            if directives:
                groups.append((names, directives))
                names, directives = [], []
            names.append(val.lower())
        elif key in {"allow", "disallow", "crawl-delay", "content-signal"}:
            directives.append((key, val))
    groups.append((names, directives))
    token = UA.split("/")[0].lower()
    agent = token if any(token in group for group, _ in groups) else "*"
    return [rule for names, rules in groups if agent in names for rule in rules]


def robots_rules(txt):
    rules = []
    for k, v in robots_group(txt):
        if k in ("allow", "disallow") and v:
            pat = re.escape(unquote(v)).replace(r"\*", ".*").replace(r"\$", "$")
            rules.append((len(v), k == "allow", re.compile(pat)))
        if k == "content-signal" and re.search(r"search\s*=\s*no", v, re.I):
            rules.append((9999, False, re.compile("")))
    return sorted(rules, key=lambda r: (-r[0], not r[1]))


def allowed(rules, url):
    p = urlparse(url)
    path = unquote(p.path + ("?" + p.query if p.query else "")) or "/"
    return next((ok for _, ok, pat in rules if pat.match(path)), True)


class Site:
    def __init__(self, client, src, deadline):
        self.c, self.src, self.deadline = client, src, deadline
        self.sem, self.lock, self.last = asyncio.Semaphore(PER_SITE), asyncio.Lock(), 0.0
        self.refusals, self.errors, self.rules, self.late = 0, 0, [], False
        self.gap = src.get("gap", GAP)

    async def get(self, url, check=True, gone=False):
        if not origin_matches(self.src, url) or (check and not allowed(self.rules, url)):
            return None
        async with self.sem:
            if self.refusals:
                return None
            if time.monotonic() > self.deadline:
                self.late = True
                return None
            async with self.lock:
                wait = self.last + self.gap - time.monotonic()
                if time.monotonic() + max(0, wait) >= self.deadline:
                    self.late = True
                    return None
                if wait > 0:
                    await asyncio.sleep(wait)
                if self.refusals:
                    return None
                self.last = time.monotonic()
            try:
                for _ in range(5):
                    r = await self.c.get(url, follow_redirects=False)
                    if not r.is_redirect:
                        break
                    target = urljoin(url, r.headers.get("location", ""))
                    if (not origin_matches(self.src, target) or not allowed(self.rules, target)
                            or target == url or (url.startswith("https:") and not target.startswith("https:"))):
                        self.errors += 1
                        return None
                    url = target
                    await asyncio.sleep(self.gap)
                    if self.refusals or time.monotonic() > self.deadline:
                        return None
            except httpx.HTTPError:
                self.errors += 1
                return None
            if r.status_code in (401, 403, 429, 503):
                self.refusals += 1      # refused: stop, never work around it
                self.code = r.status_code
                return None
            self.errors += r.status_code >= 500
            if gone and r.status_code in (404, 410):
                return r
            return r if r.status_code == 200 else None


def sitemap_text(r):
    b = r.content
    if b[:2] == b"\x1f\x8b":
        b = gzip.decompress(b)
    return b.decode("utf8", "ignore")


async def discover(site, browser):
    """All listing URLs the site publishes, with their change dates."""
    src, base = site.src, f"https://{site.src['site']}"
    r = await site.get(base + "/robots.txt", check=False, gone=True)
    if r is None:
        raise Refused
    txt = r.text if r.status_code == 200 and "<html" not in r.text[:300].lower() else ""
    site.rules = robots_rules(txt)
    for key, val in robots_group(txt):
        if key == "crawl-delay" and re.fullmatch(r"\d+(?:\.\d+)?", val):
            site.gap = max(site.gap, float(val))
    include = re.compile(src.get("include", GENERIC))
    maps = src.get("maps") or re.findall(r"(?im)^sitemap:\s*(\S+)", txt) or [
        base + p for p in ("/sitemap.xml", "/sitemap_index.xml", "/wp-sitemap.xml")]
    found, seen, queue = {}, set(), [urljoin(base + "/", m) for m in maps]

    def keep(u, mod=""):
        p = urlparse(u)
        path = unquote(p.path + ("?" + p.query if p.query else ""))
        if origin_matches(src, u) and allowed(site.rules, u) and include.search(path):
            found[u.split("?")[0] if src.get("strip") else u] = mod
            return True

    while queue and len(seen) < 80:
        batch = [u for u in dict.fromkeys(queue) if u not in seen][:PER_SITE]
        queue = [u for u in queue if u not in seen and u not in batch]
        seen.update(batch)
        if not batch:
            break
        for r in await asyncio.gather(*(site.get(u) for u in batch)):
            if not r:
                continue
            t = sitemap_text(r)
            blocks = re.findall(r"(?s)<(url|sitemap)>(.*?)</\1>", t)
            for tag, b in blocks:
                m = re.search(r"(?s)<loc>\s*(?:<!\[CDATA\[)?\s*(.*?)\s*(?:\]\]>)?\s*</loc>", b)
                if not m:
                    continue
                loc = m.group(1).replace("&amp;", "&")
                mod = re.search(r"<lastmod>\s*(?:<!\[CDATA\[)?\s*([^<\]]+)", b)
                if tag == "sitemap":
                    if re.search(src.get("mapfilter", "."), loc):
                        queue.append(urljoin(base + "/", loc))
                else:
                    keep(urljoin(base + "/", loc), mod.group(1).strip()[:25] if mod else "")
    for s in src.get("seeds", []) if len(found) < 3 else []:
        r = await site.get(base + s)

        def links(page):
            hits = 0
            for href in re.findall(r'href=["\']([^"\'#]+)', page):
                u = urljoin(str(r.url), href.replace("&amp;", "&"))
                if urlparse(u).netloc.replace("www.", "") == src["site"].replace("www.", ""):
                    hits += bool(keep(u))
            return hits
        # A list drawn by JavaScript has no links in it until a browser has run the page.
        if r and (not links(r.text) or src.get("more")):
            links(await browser.html(str(r.url), 2500, src.get("more", "")) or "")
    # One language only, so a bilingual site is not counted twice.
    if "include" not in src:
        paths = {u: unquote(urlparse(u).path) for u in found}
        en = {u for u, p in paths.items() if re.match(r"/en(/|-)", p)}
        if en and len(en) < len(found):
            found = {u: m for u, m in found.items() if u not in en}
    return found


async def collect(client, src, old, deadline, pool, browser):
    loop = asyncio.get_running_loop()
    site, t0, now = Site(client, src, deadline), time.monotonic(), int(time.time())
    mine = {u: s for u, s in old.items() if s["src"] == src["id"]}
    info = {"id": src["id"], "status": "ok", "found": 0, "fetched": 0, "live": 0}
    try:
        found = await discover(site, browser)
        info["found"] = len(found)
        if not found or site.refusals or ((site.errors or site.late) and len(found) < len(mine)):
            raise Refused               # the site's list did not load properly: keep what we had for now
        state = {}
        todo, again, rolling, version = [], [], [], PARSER + src.get("rev", 0)      # raise a site's `rev` to read only that site again
        for u, mod in found.items():
            s = mine.get(u)
            if s:
                state[u] = s
            if not s or s["mod"] != mod:
                todo.append(u)
            elif s.get("v") != version:
                again.append(u)
            elif due(u, s, now):
                rolling.append(u)
        rolling.sort(key=lambda u: mine[u]["at"])
        todo += rolling[:ROLLING_LIMIT]
        todo += again[:OVERRIDE or src.get("again", AGAIN)]
        todo.sort(key=lambda u: (u in mine, found[u] and -int(re.sub(r"\D", "", found[u])[:8] or 0) or 0))

        async def one(u):
            r = await site.get(u, gone=True)
            if not r:
                site.errors += 1
                return
            page, rec = r.text if r.status_code == 200 else "", None
            if re.search(r"(?i)\b(?:noindex|none)\b", r.headers.get("X-Robots-Tag", "")):
                page = ""
            if page and (is_shell(page) or src.get("draw")):
                drawn = await browser.html(u, 900 if src.get("draw") else 250)
                if not drawn:
                    site.errors += 1
                    return
                page = drawn
            info["fetched"] += 1
            if page and re.search(r"""(?is)<meta\b(?=[^>]*name=["'](?:robots|PropertyIndexBot)["'])(?=[^>]*content=["'][^"']*\b(?:noindex|none)\b)""", page):
                page = ""
            if page and (urlparse(str(r.url)).path not in ("", "/") or urlparse(u).query):
                rec = await loop.run_in_executor(pool, extract, page, u, src)
                if rec and src.get("type") and not rec.get("type"):
                    rec["type"] = src["type"]
            first = mine.get(u, {}).get("first", now)
            state[u] = {"src": src["id"], "mod": found[u], "at": now, "first": first, "v": version, "rec": rec}

        # Bound the coroutine backlog even for six-figure sitemaps.
        pending = iter(todo)

        async def worker():
            for u in pending:
                if site.refusals or site.late:
                    return
                await one(u)

        results = await asyncio.gather(*(worker() for _ in range(PER_SITE)), return_exceptions=True)
        for result in results:
            if isinstance(result, Exception):
                raise result
        info["remaining"] = len(todo) - info["fetched"] + max(0, len(rolling) - ROLLING_LIMIT) + max(0, len(again) - (OVERRIDE or src.get("again", AGAIN)))
    except Refused:
        info["status"] = "refused" if site.refusals else "empty"
        state = {u: s for u, s in mine.items() if now - s["at"] < (GRACE_DAYS + RECHECK_DAYS) * 86400}
    if site.late or ((site.errors or info.get("remaining")) and info["status"] == "ok"):
        info["status"] = "partial"
    if site.refusals:
        info["status"] = f"refused {site.code}"
    info["live"] = sum(bool(s["rec"]) for s in state.values())
    info["seconds"] = round(time.monotonic() - t0)
    if info["status"] == "ok":
        info["at"] = now
    return state, info


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--minutes", type=float, default=8)
    ap.add_argument("--again", type=int, help="override how many unchanged pages per site may be read again")
    ap.add_argument("--render", type=int, default=400, help="most pages to draw in a browser per run")
    ap.add_argument("--only", default="", help="comma separated source ids")
    a = ap.parse_args()
    globals()["OVERRIDE"] = a.again
    everything = json.loads((ROOT / "sources.json").read_text("utf8"))
    srcs = [s for s in everything if s["tier"] in ("index", "facts")]
    only = set(filter(None, a.only.split(",")))
    old = json.loads(gzip.decompress(STATE.read_bytes())) if STATE.exists() else {"pages": {}, "sources": {}}
    # `every`: a list that is costly for the site to produce is read that many hours apart.
    rested = lambda s: time.time() - old["sources"].get(s["id"], {}).get("at", 0) > s.get("every", 0) * 3600 - 1200
    run = [s for s in srcs if (s["id"] in only if only else rested(s))]
    deadline = time.monotonic() + a.minutes * 60
    limits = httpx.Limits(max_connections=160, max_keepalive_connections=80)
    async with httpx.AsyncClient(headers={"User-Agent": UA, "Accept-Language": "ar,en;q=0.8"}, timeout=25,
                                 follow_redirects=True, limits=limits) as client:
        browser = Browser(a.render, deadline)
        by_source = {}
        for u, page in old["pages"].items():
            by_source.setdefault(page["src"], {})[u] = page
        try:
            with ProcessPoolExecutor(4) as pool:
                results = await asyncio.gather(*(collect(client, s, by_source.get(s["id"], {}), deadline, pool, browser) for s in run), return_exceptions=True)
        finally:
            await browser.close()
    live_ids = {s["id"] for s in srcs}
    ran = set()
    pages, report = {}, dict(old["sources"])
    for s, res in zip(run, results):
        if isinstance(res, Exception):
            report[s["id"]] = {**report.get(s["id"], {}), "id": s["id"], "status": "error"}
            print(f"{s['id']}: ERROR {type(res).__name__}: {res}")
            continue
        ran.add(s["id"])
        pages.update(res[0])
        if "at" not in res[1] and s["id"] in report:
            res[1]["at"] = report[s["id"]].get("at", 0)
        report[s["id"]] = res[1]
    pages.update({u: p for u, p in old["pages"].items() if p["src"] not in ran and p["src"] in live_ids})
    out = {"at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "pages": pages, "sources": report}
    STATE.parent.mkdir(exist_ok=True)
    STATE.write_bytes(gzip.compress(json.dumps(out, ensure_ascii=False).encode(), 6))
    for s in run:
        i = {"status": "error", "found": 0, "fetched": 0, "live": 0, "seconds": 0, **report.get(s["id"], {})}
        print(f"{s['id'][:34]:34} {i['status']:8} found={i['found']:5} fetched={i['fetched']:5} live={i['live']:5} {i['seconds']}s")
    print("TOTAL live", sum(bool(p["rec"]) for p in pages.values()), "of", len(pages), "pages")


if __name__ == "__main__":
    asyncio.run(main())
