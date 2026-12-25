"""Offline regressions for collection, amount parsing and snapshot reconciliation."""
import asyncio
import time
import unittest
from types import SimpleNamespace

import httpx

from collect import Site, allowed, collect, discover, robots_rules
from extract import asking_price, listing_fields
from merge import merge
from version import PARSER


class Facts(unittest.TestCase):
    def test_amounts(self):
        examples = {"مليون و950 ألف": 1950000, "1.5 مليون": 1500000, "السوم": None,
                    "500": None, "1,300,000": 1300000, "1 مليون و 500 ألف": 1500000}
        for text, amount in examples.items():
            self.assertEqual(asking_price(text), amount)

    def test_unavailable(self):
        for status in ("مُباعة", "محجوزة", "غير متاحة"):
            self.assertFalse(listing_fields({}, {"id": "daraa"}, ["حالة الشقة", status], ""))
        self.assertFalse(listing_fields({}, {"id": "amlak-al-ahsa"}, ["ينتهي في:", "2000-01-01"], ""))

    def test_parcel(self):
        for number in ("11", "13"):
            rec = {"type": "land", "purpose": "sale"}
            lines = [f"قطعة {number} بلوك 2 ", "المساحة الاجمالية", "600", "سعر المتر 2,000", "متوسط السعر", "999"]
            self.assertTrue(listing_fields(rec, {"id": "saaei"}, lines, ""))
            self.assertEqual((rec["plot"], rec["price"]), ("2/" + number, 1200000))

    def test_removal(self):
        base = {"at": "2026-01-01T00:00:00+00:00", "sources": {"a": {"at": 200}}, "pages": {}}
        seed = {"at": "2025-12-31T23:00:00+00:00", "sources": {"a": {"at": 100}, "b": {}},
                "pages": {"removed": {"src": "a", "at": 100}, "added": {"src": "b", "at": 100}}}
        result = merge(base, seed)
        self.assertEqual(list(result["pages"]), ["added"])
        self.assertEqual(result["sources"]["a"]["at"], 200)

    def test_rules(self):
        rules = robots_rules("User-agent: *\nAllow: /\nUser-agent: PropertyIndexBot\nDisallow: /a\nAllow: /a/ok$")
        self.assertFalse(allowed(rules, "https://test.invalid/a/hidden"))
        self.assertTrue(allowed(rules, "https://test.invalid/a/ok"))
        self.assertFalse(allowed(robots_rules("User-agent: *\nContent-Signal: search=no"), "https://test.invalid/"))


class Collection(unittest.IsolatedAsyncioTestCase):
    async def test_refusal(self):
        requests = []
        def handler(req):
            requests.append(req.url.path)
            return httpx.Response(429)
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            site = Site(client, {"site": "test.invalid"}, time.monotonic() + 5)
            await asyncio.gather(*(site.get("https://test.invalid/list") for _ in range(5)))
            self.assertEqual(len(requests), 1)

    async def test_incremental(self):
        src = {"id": "example", "site": "test.invalid", "tier": "facts", "gap": 0, "include": "^/ad/"}
        base = "https://test.invalid"
        calls = []
        def handler(req):
            calls.append(str(req.url))
            if req.url.path == "/robots.txt":
                return httpx.Response(200, text="User-agent: *\nDisallow: /ad/private\nSitemap: " + base + "/sitemap.xml")
            if req.url.path == "/sitemap.xml":
                return httpx.Response(200, text="<urlset>" + "".join(f"<url><loc>{u}</loc></url>" for u in
                    (base+"/ad/current", base+"/ad/gone", base+"/ad/private", "https://else.invalid/ad/other")) + "</urlset>")
            return httpx.Response(410)
        old = {base+"/ad/current": {"src": "example", "mod": "", "v": PARSER, "at": time.time(), "rec": {"price": 1}}}
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            pages, info = await collect(client, src, old, time.monotonic()+5, None, SimpleNamespace())
        self.assertEqual((info["found"], info["fetched"], info["live"]), (2, 1, 1))
        self.assertEqual(calls, [base+"/robots.txt", base+"/sitemap.xml", base+"/ad/gone"])
        self.assertIsNone(pages[base+"/ad/gone"]["rec"])


if __name__ == "__main__":
    unittest.main()
