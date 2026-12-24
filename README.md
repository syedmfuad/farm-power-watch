# Farm Power Watch

Interactive maps and calculators on how data centers compete with farms for three shared
resources: **electricity, land and water**. The site is the public face of ongoing agricultural
economics research, the DC × Agriculture Observatory.

**Live site: https://www.syedmfuad.net/farm-power-watch/**

> Preliminary research for discussion and outreach, not official figures. Price estimates are
> statistical associations from ongoing work, and their ranges can include no change. Anything
> labeled "scenario" shows a possible future, not a forecast.

## The tools

| Page | What it answers |
|---|---|
| [Overview](https://www.syedmfuad.net/farm-power-watch/) | What each tool shows, how to use it, and how to read the numbers. |
| [Electricity](https://www.syedmfuad.net/farm-power-watch/electricity.html) | Look up an electric utility or county: how much data center load the utility carries, the estimated effect on the electricity prices farms pay, what that means for a farm's bill, and scenarios to 2030. A calculator models a proposed data center, and a national map shows utility territories and every tracked data center. |
| [Hotspots](https://www.syedmfuad.net/farm-power-watch/hotspots.html) | Which types of farms spend the largest share of their costs on utilities (mostly electricity), and which counties' farm economies are most exposed given what they produce. Pick a state to map its counties, see where electricity-intensive farming overlaps with heavy data center load on the local utility, and stress-test a price increase. |
| [Land](https://www.syedmfuad.net/farm-power-watch/land_map.html) | What 1,507 data centers with mapped building footprints were built on (former farmland, already developed land, or other land) and whether data centers favor cropland. |
| [Water](https://www.syedmfuad.net/farm-power-watch/water_map.html) | County water profiles: a new data center's cooling-water demand compared with local farm groundwater use, and an irrigation pumping-cost calculator that shows how electricity prices feed into pumping costs. |

## How the numbers are built

The Electricity and Hotspots pages end with a full methods section; the Land and Water pages carry
short notes. In brief:

- **Electricity.** The outcome is the realized agricultural electricity price: revenue divided by
  electricity sold on farm and irrigation rate schedules in utilities' FERC Form 1 filings, through
  2025, for 33 providers in 22 states. Its growth is related to the operating data center capacity
  each utility carries. Dollar figures apply the estimate to farm utilities spending from the 2022
  Census of Agriculture. Scenarios apply the same estimate to each utility's planned capacity, its
  state's trajectory, or national load-growth scenarios from Lawrence Berkeley National Laboratory.
- **Hotspots.** Utilities as a share of farm cash expenses, by type of farm, comes from USDA's
  Agricultural Resource Management Survey (ARMS), 2021 to 2024. Each county's *farm-mix index*
  applies those shares to the county's 2022 Census of Agriculture sales, scaled per dollar of
  Census sales so that contract poultry, which the Census values at full bird value, is not
  overweighted. The map can also show each county's measured utilities spending. The added cost is
  a stress test: the price increase you choose, applied to the electricity part of farm utilities
  spending. It does not use the study's estimate.
- **Land.** Direct accounting with no causal model: the land cover beneath each facility's building
  footprint before construction (NLCD 2008). Footprint acres understate the full campus.
- **Water.** USGS depth to groundwater and irrigation water use, combined with county electricity
  prices. The calculator converts pumping lift and system pressure into kilowatt-hours per
  acre-foot. This tool is a prototype.

## Data sources

- Cleanview data center census: operating and planned facilities, capacity and location
- FERC Form 1 utility filings, via the Public Utility Data Liberation project (PUDL)
- EIA Form 861 retail sales, and EIA and HIFLD electric retail service territories
- USDA NASS 2022 Census of Agriculture
- USDA ERS Agricultural Resource Management Survey (ARMS)
- Lawrence Berkeley National Laboratory, *2024 United States Data Center Energy Usage Report*
- USGS water use and groundwater data; NLCD land cover and the Cropland Data Layer; NREL; OpenStreetMap
- Basemap tiles: Esri

## Repository layout

A static site with no build step, served by GitHub Pages from the `main` branch.

```
index.html          Overview
electricity.html    Electricity page (logic in app.js)
hotspots.html       Farm Hotspots page (logic in hotspots_app.js)
land_map.html       Land page (self-contained)
water_map.html      Water page (self-contained; county data inline)
styles.css          Shared styles for Electricity and Hotspots
data/
  data.js                 Electricity bundle: utilities, counties, states, service territories, data centers
  hotspots.js             Hotspots bundle: county records, farm types, county shapes
  utilities.json, counties.json, states.json, territories.geojson, facilities.json
                          The Electricity data as separate files, used only if data.js is missing
  counties_crop.geojson   County shapes with cropland share (Land)
  land.json               Facility records, headline figures and top-state totals (Land)
  dc_footprints.geojson   Data center building footprints (Land)
```

## Running it locally

From the repository root:

```
python -m http.server 8000
```

Then open http://localhost:8000/. The Electricity and Hotspots pages also work when opened straight
from disk, because their data ship as JavaScript bundles. The Land page fetches its data files, so it
needs the local server. The map pages load their mapping libraries and base layers from the web, so
they need an internet connection either way.

## Updating the data

The files in `data/` are generated by the research pipeline, which lives outside this repository.
To update the site, regenerate the files there, copy them into `data/`, and push to `main`. For
example, `data/hotspots.js` is rebuilt by `build_hotspots.py` from the 2022 Census of Agriculture
bulk file, the ERS ARMS API and the Electricity bundle.

## Copy conventions

For anyone editing page text: write "data center" without a hyphen, and don't use em dashes.

## Source research

*Data Centers and Agricultural Electricity Prices* (working paper, 2026).
