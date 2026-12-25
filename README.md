# Dira

[Explore the map](https://hmmansami.github.io/dira/) · [Properties only](https://hmmansami.github.io/dira/?units=1) · [With price, photo and advertiser coordinates](https://hmmansami.github.io/dira/?units=1&priced=1&photos=1&exact=1) · [Latest build counts](https://hmmansami.github.io/dira/data/status.json)

The bilingual map and card list share one local index. Search by city, district, property or project and combine filters. Click a group to see the properties at that point. Yellow markers denote a shared city or district center. A source pin is the location supplied in an ad, without independent surveying. Each detail view links to the original offer.

## What the numbers mean

The build reports individual offers separately from project pages. A development counts once as a project. Its potential inventory is never added to the property count. Source counts include alternate ad links. Summing source totals can double-count listings. Prices, photo URLs, ad coordinates and licence numbers describe populated fields. The software cannot certify that every property is available, unique or independently verified.

## Collection and publication

- The registry in `sources.json` controls collection. Only `index` and `facts` are collected. The latter omits photographs. `handoff` and `none` are disabled. Confirm access and permitted use before enabling a publisher. Remove a publisher from the public index by disabling it and rebuilding.
- `collector/collect.py` checks published sitemaps and permitted seed pages. New and changed URLs take priority. A bounded rotation revisits undated pages after 12–24 hours and dated pages after 4–10 days. Source-specific gaps and longer rest intervals take precedence. Failures and refusals are recorded. A failed fetch is distinct from a confirmed removal.
- `collector/extract.py` combines structured data and labelled fields. Bump the source's `rev` to recheck it in batches. `priceRequiresCurrent` suppresses prices from earlier parsers. `currentOnly` excludes records awaiting a new availability check.
- `collector/build_site.py` removes known expired and stale records, filters improbable prices and groups ads using licence, parcel, size, location, price and shared gallery URLs. The location flag distinguishes publisher coordinates, district centers and city centers.
- The scheduled GitHub Actions workflow merges the latest published snapshot, refreshes enabled sources, checks the build and deploys to GitHub Pages. The existing hourly timer supplements the cron schedule. Actual intervals depend on runner availability and source limits. A push ships the merged snapshot without waiting for another crawl.
- `collector/stage.py` produces the deployable directory with eight real, ranked cards inline. Filtered links load directly into their requested results. Only the generated JavaScript hash is added to the content security policy. The remainder of the index, map and gallery load separately.

## Run locally

Use Python 3.10 or later, uv and Chrome.

```sh
uv run --with httpx==0.28.1 --with playwright==1.55.0 python collector/collect.py --minutes 5
uv run --with httpx==0.28.1 python collector/test_pipeline.py
uv run python collector/build_site.py
uv run python collector/check.py
uv run python collector/stage.py
uv run --with playwright==1.55.0 python collector/smoke.py .publish
python3 -m http.server 4173 --directory .publish
```

For an offline data rebuild, skip collection and use the checked-in snapshot. Market context uses Ministry of Justice and Real Estate General Authority data under the KSA Open Data License. District names come from OpenStreetMap contributors under ODbL. The map uses MapLibre and OpenFreeMap. Listings and photos belong to the respective publishers.
