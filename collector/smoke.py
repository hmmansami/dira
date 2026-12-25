"""Check the actual Pages artifact, with a clean session for each route."""
import contextlib
import functools
import http.server
import json
import pathlib
import sys
import threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = ROOT / (sys.argv[1] if len(sys.argv) > 1 else "site")
DATA = json.loads((SITE / "data/listings.json").read_text("utf8"))
C = {key: index for index, key in enumerate(DATA["cols"])}
BY_ID = {r[0]: r for r in DATA["rows"]}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class Server(http.server.ThreadingHTTPServer):
    def handle_error(self, *args):
        pass  # browsers can abort an in-flight asset when the page closes


def probe(browser, base, query, mobile=False):
    errors = []
    with contextlib.ExitStack() as stack:
        context = browser.new_context(viewport={"width": 390 if mobile else 1366, "height": 850})
        stack.callback(context.close)
        page = context.new_page()
        stack.callback(page.close)
        page.on("pageerror", lambda e: errors.append(str(e)[:150]))
        page.on("request", lambda req: errors.append("external search") if "cse.google.com" in req.url else None)
        if not query and SITE.name == ".publish":
            # Hold the full index back to prove that preview cards are real, usable rows.
            pending = []
            page.route("**/data/listings.json", lambda route: pending.append(route))
        page.goto(base + query, wait_until="commit")
        cards = page.locator(".card")
        cards.first.wait_for(timeout=10000)
        if not query and SITE.name == ".publish":
            first = cards.first.get_attribute("data-id")
            assert first in BY_ID and len(pending) == 1, "preview is missing or stale"
            pending[0].continue_()
            cards.nth(8).wait_for(state="attached", timeout=10000)
            assert first == cards.first.get_attribute("data-id"), "preview reordered after hydration"
        page.locator("#kinds button").first.wait_for(state="attached", timeout=5000)
        if "units=1" in query:
            for lid in cards.evaluate_all("(cards) => cards.map(x => x.dataset.id)"):
                r = BY_ID[lid]
                assert r[C["kind"]] == "unit" and r[C["approx"]] == 0
                assert r[C["price"]] and r[C["photo"]]
        if mobile:
            assert page.evaluate("document.body.scrollWidth <= innerWidth")
            assert page.locator("html").get_attribute("dir") == "rtl"
        cards.first.locator("a").first.click(timeout=5000)
        page.locator("#home[open] .offer .solid").first.wait_for(timeout=6000)
        assert not errors, errors
        print("ok", query or "entry + full index", flush=True)


with Server(("127.0.0.1", 0), functools.partial(Quiet, directory=str(SITE))) as server:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}/"
    with sync_playwright() as pw, contextlib.ExitStack() as stack:
        stack.callback(server.shutdown)
        browser = pw.chromium.launch(channel="chrome", headless=True)
        stack.callback(browser.close)
        for query in ("", "?lang=en&purpose=rent&type=apartment&city=riyadh&beds=3&max=90000",
                      "?purpose=sale&city=abha", "?lang=ar&units=1&exact=1&photos=1&min=1"):
            probe(browser, base, query, "lang=ar" in query)
