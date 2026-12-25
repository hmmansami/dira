# Dira

One search over property listings in Saudi Arabia, with a link to every original ad.

- `sources.json`: every source and how it may be used. `index` shows facts and a preview photo, `facts` shows facts only, `handoff` is never collected (its terms or servers refuse bots, or its pages can't be read accurately): Dira only links to it, `none` has no confirmed website.
- `collector/collect.py`: reads each permitted site's sitemap, fetches only new or changed pages, obeys robots.txt, stops when refused.
- `collector/build_site.py`: removes duplicates and bad prices, writes `site/data`.
- Per-source switches in `sources.json`: `draw` (needs a real browser), `plans` (pictures are mostly floor plans), `signs` (pictures are "for sale" signs, not used), `big` (huge pictures, resized through wsrv.nl), `strict` (publish only pages read with the current rules), `rev` (raise to read one site again).
- `collector/check.py`: blocks publishing when something looks wrong.
- `collector/smoke.py`: opens the built page in a real browser and blocks publishing if it crashes or shows nothing.
- `site/`: the whole website. No server and no database.
- `site/portals.html` and `site/portals.js`: homes on Aqar, Bayut, Wasalt, Property Finder, Tuba and others through Google's official search element. Google's terms: show every result whole, in its order, with its ads, never mixed with Dira's own list, never stored. Which pages count as a home is set in the search engine's own list of page patterns (programmablesearchengine.google.com, the owner's account). Never test it with a script: Google answers with a robot check.
- `.github/workflows/update.yml`: runs all of the above every hour and publishes.
- `.github/workflows/next.yml`: waits about an hour after each update and starts the next one, because GitHub skips many scheduled runs. Disable it to stop the updates.

Run it locally:

    uv run --with httpx --with playwright python collector/collect.py --minutes 5
    python3 collector/build_site.py && python3 collector/check.py
    python3 -m http.server 4173 --directory site

To remove a source, set its `tier` to `handoff`. Its listings disappear on the next run.

Data: Ministry of Justice and Real Estate General Authority (KSA Open Data License), district names from OpenStreetMap contributors (ODbL). Listings belong to the sites they link to.
