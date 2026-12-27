# The Merritt Parkway from Norwalk to Westport

The script matches the northbound Census line to the [CTDOT milepoints](../README.md#northbound-route-15-reconstruction) at Main Avenue, West Rocks Road, East Rocks Road, Grumman Avenue, Chestnut Hill Road, Newtown Turnpike, Wilton Road and Clinton Avenue. Between them it interpolates the distance correction.

The deck rises about 32 m from Main Avenue to West Rocks Road. It reaches roughly 65 m near East Rocks Road and drops toward the Saugatuck River. The mesh follows the sampled banks out to 195 m on the left and 185 m on the right. The renderer leaves space for the two ramp systems, overhead arches and lower crossings.

The road surface, truck, traffic, lighting and cameras use the same grade. Vehicle matrices are transformed at render time, keeping physics, collision heights and replay coordinates local to the road. The existing arches, signed clearances and collision thresholds remain fictional.

## Source data

[USGS 3DEP](https://www.usgs.gov/3d-elevation-program) supplies the one-meter bare-earth lidar DEMs through The National Map. The Connecticut project is `CT_Statewide_C16`, published November 17, 2021. The tiles use NAD83 UTM zone 18N (EPSG 26918) with elevations in meters.

- [x63y456](https://www.sciencebase.gov/catalog/item/619c37d1d34eb622f6931f89)

The [2024 Census TIGER/Line all-roads file for Western Connecticut](https://www2.census.gov/geo/tiger/TIGER2024/ROADS/tl_2024_09190_roads.zip) supplies the alignment for sampling. The script pins the feature IDs and SHA-256 digests. These are public domain sources. The combined terrain is an approximation for play and is unsuitable for navigation or clearance decisions.

## How the game uses the samples

The generator projects road coordinates into the raster grid, estimates the right-facing normal and takes the median of five adjacent one-meter samples at each offset. It samples every 4 m, with 14 lateral offsets. It smooths road and banks at 45 m and 14 m respectively, and stores one section every 20 m. The smoothing lengths are Gaussian standard deviations.

A bare-earth DEM often records water or a lower street where a bridge carries traffic. The `SPANS` intervals in the generator are hand-selected gaps, in game meters. Across each gap the script interpolates the deck between the approaches and retains the side elevations. Those bridge heights are estimates.

`src/terrain-data.js` stores the deck in centimeters and the banks in decimeters relative to the road. `src/terrain.js` uses cubic Hermite interpolation for the deck and bilinear interpolation for the banks. The profile holds its end values outside the sampled range. No elevation server, API key or GIS library is needed to play or build the game.

## Rebuild the data

Use Python 3.9 or later with NumPy and GDAL 3 Python bindings, including OGR and OSR. From the project root, choose a cache outside the repository. The generator downloads missing tiles and the road ZIP, verifies them and rewrites only `src/terrain-data.js`. The cache can be shared with the other Connecticut games.

```sh
python3 scripts/build-terrain.py ../ct-terrain-cache
npm test
npm run build
```

After regeneration, check the crossings in both directions along the profile before changing the bridge gaps. Run the normal game build with the checked-in samples if you only need to change the scenery.
