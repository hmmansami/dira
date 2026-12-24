# Dira

One search over property listings in Saudi Arabia, with a link to every original ad.

- `sources.json`: every source and how it may be used. `index` shows facts and a preview photo, `facts` shows facts only, `handoff` is never read (its terms or its servers refuse bots) and only opens in the visitor's browser, `none` has no confirmed website.
- `collector/collect.py`: reads each permitted site's sitemap, fetches only new or changed pages, obeys robots.txt, stops when refused.
- `collector/build_site.py`: removes duplicates and bad prices, writes `site/data`.
- `collector/check.py`: blocks publishing when something looks wrong.
- `site/`: the whole website. No server and no database.
- `.github/workflows/update.yml`: runs all of the above every hour and publishes.

Run it locally:

    uv run --with httpx --with playwright python collector/collect.py --minutes 5
    python3 collector/build_site.py && python3 collector/check.py
    python3 -m http.server 4173 --directory site

To remove a source, set its `tier` to `handoff`. Its listings disappear on the next run.

Data: Ministry of Justice and Real Estate General Authority (KSA Open Data License), district names from OpenStreetMap contributors (ODbL). Listings belong to the sites they link to.
