"""Open the built site in a real browser and refuse to publish a page that crashes or shows nothing."""
import functools
import http.server
import pathlib
import sys
import threading

from playwright.sync_api import sync_playwright

SITE = pathlib.Path(__file__).resolve().parent.parent / "site"


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(SITE)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}/"
bad = 0
with sync_playwright() as pw:
    # Without Google: a robot has no business searching there, and the page must work when Google does not.
    browser = pw.chromium.launch(channel="chrome", headless=True, args=["--host-resolver-rules=MAP cse.google.com 0.0.0.0"])
    for query in ("", "?lang=en", "?lang=en&purpose=rent&type=apartment&city=riyadh&beds=3&max=90000", "?purpose=sale&city=abha"):
        page, errors = browser.new_page(), []
        page.on("pageerror", lambda e: errors.append(str(e)[:200]))
        page.goto(base + query, wait_until="commit")
        try:
            page.wait_for_selector(".row", state="attached", timeout=20000)
            page.wait_for_selector("#live [data-live], #live [data-beside]", state="attached", timeout=5000)
        except Exception:
            errors.append("no listings on screen")
        print("ok   " if not errors else "FAIL ", query or "(home)", *errors[:2])
        bad += bool(errors)
        page.close()
    browser.close()
sys.exit(1 if bad else 0)
