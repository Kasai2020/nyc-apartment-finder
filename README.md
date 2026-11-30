# NYC 1BR Finder · Commute Heatmap

A static web app for our 1-bed apartment hunt (~$4.2–5.2k, doorman/modern buildings, Feb 1 move-in). It shows
real StreetEasy buildings with local photos, plus door-to-door **walking + subway** commutes (no buses) to:

- **My office:** 25 Flatbush Ave, Brooklyn, 5×/week
- **GF's office:** Grand Central, 3×/week

No API keys anywhere. The maps are Leaflet with Esri Light/Dark Gray Canvas and OpenStreetMap tiles. (CARTO's basemaps now require an API key, so Esri's keyless Canvas tiles stand in for them. Swap the URLs in `src/config.ts` if you have a CARTO key.)

## Quick start

```bash
npm install
npm run setup        # downloads listing photos to public/images/ + refreshes commute snapshots
npm run dev          # http://localhost:5173
```

## Deploy (one command)

Run `npm run setup` once first and **commit `public/images/` and `src/data/photos.json`** so the deployed site
serves the local photos.

**Vercel**
```bash
npx vercel           # first time: accept the defaults (Vite is auto-detected)
npx vercel --prod    # later deploys
```

**Netlify**
```bash
npx netlify-cli deploy --build --prod   # netlify.toml already sets build=npm run build, publish=dist
```

**GitHub Pages:** `npm run build`, then publish `dist/`. The build uses relative paths (`base: './'`), so it
works from a project subpath.

> The photos come from StreetEasy listings and belong to the brokers/landlords. Keep the deployed URL to
> yourselves and don't make it public or index it.

## Data pipeline

| Command | What it does |
| --- | --- |
| `npm run photos` | Downloads every `photoSources` URL in `src/data/listings.json` to `public/images/<id>/N.jpg`. It prefers JPG renditions and requires HTTP 200, an `image/*` content type, and valid JPEG/PNG/WebP bytes. A listing with no working photos is hidden. Add `-- --force` to re-download. |
| `npm run commutes` | Writes a commute snapshot (`commute.me` / `commute.gf`) into each listing using the app's router. |
| `npm run build:transit` | Downloads the official MTA subway GTFS feed and rebuilds `src/data/stations.json` (see below). |
| `npm run build` | Runs `verify-images` first, which fails the build if any manifest photo is missing or broken, then `tsc` + `vite build`. |

### Commute model

- **`scripts/build-transit-graph.ts`** reads the MTA subway GTFS (`rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip`). It
  builds a graph from weekday trips departing 7:45–9:15 AM:
  - Ride edges use the average scheduled run time between stops.
  - Boarding costs half the measured headway plus 1 minute to reach the platform, so a low-frequency line like the
    G pays a bigger wait.
  - Transfers use `transfers.txt` plus a 2-minute penalty.
  - A reverse Dijkstra from each office gives every station's door-to-door time, first line boarded, and number of
    transfers.
- **At runtime** (`src/lib/commute.ts`), the trip from any point adds the walk to each nearby station (straight-line
  distance × 1.28 to approximate the street grid, at 80 m/min). A walk whose path crosses the East River or Hudson is
  blocked, so you can't "walk across water." It also considers simply walking the whole way.
- **Combined score** = 50/50 average of my minutes and GF minutes. The "Commute for" toggle in the sidebar switches the heatmap, max-commute filter and sort to just my commute or just hers. **Weekly hours** = round trips for both of us (5 + 3 office days).

The `stations.json` in the repo is a hand-built seed covering the target neighborhoods. Run
`npm run build:transit && npm run commutes` to replace it with the full GTFS-computed network (~490 stations).

## Adding new listings (December/January)

**In the app:** click **+ Add listing**, or drop a pin on the map and click **+ Listing here**. Paste the StreetEasy
URL, price, and photo URLs (right-click a StreetEasy photo, then Copy image address). Added listings are saved in the
browser and travel inside the share link.

**Permanently with local photos:** in the modal, click **Copy JSON for listings.json** and paste the result into
`src/data/listings.json`. Then run `npm run setup` and commit.

Listing schema:

```jsonc
{
  "id": "the-huron-12c", "name": "The Huron", "address": "29 Huron St, Brooklyn, NY 11222",
  "neighborhood": "Greenpoint",            // one of the 8 area pills
  "lat": 40.733, "lng": -73.958,
  "priceMin": 4500, "priceMax": 4800, "beds": 1, "baths": 1,
  "streetEasyUrl": "https://streeteasy.com/building/…",
  "status": "available",                   // or "watch"
  "asOf": "2026-12-05", "note": "1 month free",
  "highlights": ["Doorman", "W/D in unit"],
  "photoSources": ["https://photos.zillowstatic.com/fp/…-full.webp"],
  "photos": []                             // filled in by the photo manifest
}
```

## Sharing

Shortlist, notes, filters, map settings, and added listings are saved to `localStorage`. They're also compressed
into the URL hash (`#state=…`) with lz-string. **Copy share link** puts the URL on the clipboard, or opens the share
sheet on a phone. Opening the link restores exactly that view.
