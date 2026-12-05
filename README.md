# Cedar Ridge · Site Planner Demo

An interactive, fictional subdivision and earthwork bid-leveling example for Brent Foley’s preconstruction portfolio. It adapts the terrain mesh, orbit controls, draped layers, and aerial-to-street presentation of a private 3D site planner. No real project data is included.

- **Read the site.** Orbit the 3D terrain, toggle the access road, drainage, and lot layers, and switch between aerial and street views, and select one of 14 concept parcels. Geometry is generated in a made-up local grid; it is not survey data.
- **Trace the scope.** Compare two mock proposals, check the quoted hauling exclusion in Bid A against Bid B's included scope, and identify which cost item changes.
- **Compare on equal terms.** Enter an estimated hauling allowance. The opening example takes Bid A from $92,000 to $107,000 and leaves Bid B at $104,000. At $12,000 both are equal. Validate the allowance before making any award decision.

## Run

Open `index.html` in a modern browser, or serve the folder:

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Visit `http://127.0.0.1:8765`. The checked-in web bundle runs offline without installing dependencies. A simplified canvas view is available when WebGL is unavailable. See [the 90-second walkthrough](WALKTHROUGH.md).

## Test

```sh
npm test
```

## How it's built

`scene3d.mjs` renders an indexed terrain mesh and projected overlays in Three.js. All grading, roads, vegetation, house massing, and lots come from local procedural inputs. The checked-in `scene3d.bundle.js` is reproducible with `npm ci && npm run build`; Three.js is distributed under the terms in [THIRD-PARTY-LICENSES.txt](THIRD-PARTY-LICENSES.txt). `planner.js` is the canvas fallback. `bids.js` holds the independently tested bid-leveling arithmetic.

The demo contains no actual lot boundaries, source plans, permits, contractor bids, or client financials. All mock bid statements and geometry are invented. This is a concept and estimating-workflow illustration, not a survey, grade design, takeoff, or award recommendation.
