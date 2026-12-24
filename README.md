# Dira

One search over property listings in Saudi Arabia, with a link to every original ad.

- `sources.json`: every source and how it may be used. `index` shows facts and a preview photo, `facts` shows facts only, `handoff` is never collected (its terms or servers refuse bots, or its pages can't be read accurately) and is only shown live in the visitor's own browser, `none` has no confirmed website.
- `embed: true` on a `handoff` source shows its own page inside Dira. Only for sites whose headers allow it: the collector asks them once a day, and the tab turns into a side window by itself if a site starts refusing. Its host must also be in `frame-src` in `site/index.html`.
- `collector/collect.py`: reads each permitted site's sitemap, fetches only new or changed pages, obeys robots.txt, stops when refused.
- `collector/build_site.py`: removes duplicates and bad prices, writes `site/data`.
- `collector/check.py`: blocks publishing when something looks wrong.
- `collector/smoke.py`: opens the built page in a real browser and blocks publishing if it crashes or shows nothing.
- `site/`: the whole website. No server and no database.
- `site/portals.html` and `site/portals.js`: listings on Aqar, Bayut, Wasalt, Haraj and others inside Dira's own list, through Google's official search element. Put the search engine's id in `GOOGLE` at the top of `site/app.js`; while it is empty this part stays off. The engine belongs to the owner's Google account (programmablesearchengine.google.com). Never test it with a script: Google answers bursts with a robot check, so the tests here block it.
- `.github/workflows/update.yml`: runs all of the above every hour and publishes.
- `.github/workflows/next.yml`: waits about an hour after each update and starts the next one, because GitHub skips many scheduled runs. Disable it to stop the updates.

Run it locally:

    uv run --with httpx --with playwright python collector/collect.py --minutes 5
    python3 collector/build_site.py && python3 collector/check.py
    python3 -m http.server 4173 --directory site

To remove a source, set its `tier` to `handoff`. Its listings disappear on the next run.

Data: Ministry of Justice and Real Estate General Authority (KSA Open Data License), district names from OpenStreetMap contributors (ODbL). Listings belong to the sites they link to.
