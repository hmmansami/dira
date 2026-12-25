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
    # Without Google: a robot has no business searching there.
    browser = pw.chromium.launch(channel="chrome", headless=True, args=["--host-resolver-rules=MAP cse.google.com 0.0.0.0"])
    for query in ("", "?lang=en", "?lang=en&purpose=rent&type=apartment&city=riyadh&beds=3&max=90000", "?purpose=sale&city=abha"):
        page, errors = browser.new_page(), []
        page.on("pageerror", lambda e: errors.append(str(e)[:200]))
        page.goto(base + query, wait_until="commit")
        try:
            page.wait_for_selector(".card", state="attached", timeout=20000)
            page.wait_for_selector("#kinds button", state="attached", timeout=5000)
            page.locator(".card a").first.click()
            page.wait_for_selector("#home[open] .offer .solid", timeout=5000)
        except Exception:
            errors.append("no listings on screen")
        print("ok   " if not errors else "FAIL ", query or "(home)", *errors[:2])
        bad += bool(errors)
        page.close()
    page, errors = browser.new_page(), []
    page.on("pageerror", lambda e: errors.append(str(e)[:200]))
    page.goto(base + "portals.html?lang=en&purpose=rent", wait_until="commit")
    try:
        page.wait_for_selector("#views a[aria-current]", timeout=15000)
        page.wait_for_function("document.querySelector('#google').textContent.length > 10", timeout=15000)      # says Google did not load
    except Exception as e:
        errors.append("the page for the big sites is broken: " + str(e)[:80])
    print("ok   " if not errors else "FAIL ", "portals.html", *errors[:2])
    bad += bool(errors)
    browser.close()
sys.exit(1 if bad else 0)
